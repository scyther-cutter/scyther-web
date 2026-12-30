import { ApiError } from '../api/api-error.ts';
import type { Extraction, Video } from '../videos/video.ts';
import { Gate } from './gate.ts';
import { Multipart } from './multipart.ts';
import { TransferError, type PutPart } from './put-part.ts';
import { Slots } from './slots.ts';
import {
  failureOf,
  interrupted,
  isPermanent,
  isUnauthorized,
  type UploadFailure,
} from './upload-failure.ts';
import type { UploadGateway } from './upload-gateway.ts';
import type { VideoFile } from './video-file.ts';

export interface Clock {
  now: () => number;
  sleep: (milliseconds: number, signal: AbortSignal) => Promise<void>;
}

export interface UploadEnvironment {
  putPart: PutPart;
  clock: Clock;
  preview: (file: File) => Promise<string | undefined>;
}

type Stage = 'waiting' | 'sending' | 'cancelling' | 'failed';

export type UploadState = Stage | 'paused';

export interface Upload {
  key: number;
  video: Video;
  created: boolean;
  state: UploadState;
  percent: number;
  failure?: UploadFailure;
  preview?: string;
}

export interface UploadsSnapshot {
  uploads: Upload[];
  previews: ReadonlyMap<string, string>;
}

interface Item {
  key: number;
  file: File;
  video: Video;
  stage: Stage;
  controller: AbortController;
  creation?: Promise<void>;
  multipart?: Multipart;
  renewal?: Promise<void>;
  failure?: UploadFailure;
  preview?: string;
}

const simultaneousUploads = 2;
const simultaneousParts = 3;
const retryWaits = [1_000, 5_000, 15_000];
const noRetries: number[] = [];
const renewalMargin = 60_000;

export class UploadManager {
  private items: Item[] = [];
  private previews = new Map<string, string>();
  private snapshot: UploadsSnapshot = { uploads: [], previews: this.previews };
  private nextKey = 1;
  private owner?: string;
  private readonly listeners = new Set<() => void>();
  private readonly session = new Gate(false);
  private readonly network = new Gate(true);
  private readonly creations = new Slots(1);
  private readonly transmissions = new Slots(simultaneousUploads);
  private readonly previewing = new Slots(1);

  constructor(
    private readonly gateway: UploadGateway,
    private readonly environment: UploadEnvironment,
  ) {}

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getSnapshot = () => this.snapshot;

  get inProgress() {
    return this.items.some(({ failure }) => failure?.retryable !== false);
  }

  sessionStarted(userId: string) {
    if (userId !== this.owner) this.discard();
    this.owner = userId;
    this.session.open();
  }

  sessionEnded() {
    this.session.close();
  }

  networkChanged(online: boolean) {
    if (online) this.network.open();
    else this.network.close();
    this.emit();
  }

  add(files: VideoFile[], extraction: Extraction) {
    const added = files.map((file) => this.itemOf(file, extraction));
    this.items = [...added.toReversed(), ...this.items];
    this.emit();
    for (const item of added) {
      void this.run(item);
      void this.showPreview(item);
    }
  }

  retry(key: number) {
    const item = this.items.find((candidate) => candidate.key === key);
    if (!item?.failure?.retryable) return;
    item.controller = new AbortController();
    void this.run(item);
  }

  async cancel(key: number) {
    const item = this.items.find((candidate) => candidate.key === key);
    if (!item) return;

    const earlierFailure = item.failure;
    item.controller.abort();
    item.controller = new AbortController();
    const { signal } = item.controller;
    this.enter(item, 'cancelling');
    try {
      await item.creation;
      if (item.multipart) {
        await this.asOwner(
          signal,
          (scope) => this.gateway.remove(item.video.id, scope),
          noRetries,
        );
      }
    } catch (error) {
      if (signal.aborted) return;
      this.fail(item, earlierFailure ?? interrupted);
      throw error;
    }
    this.drop(item);
  }

  discard() {
    for (const { controller } of this.items) controller.abort();
    this.items = [];
    this.previews = new Map();
    this.emit();
  }

  private itemOf({ file, contentType }: VideoFile, extraction: Extraction) {
    const key = this.nextKey++;
    const item: Item = {
      key,
      file,
      video: {
        id: `upload-${key}`,
        filename: file.name,
        sizeBytes: file.size,
        contentType,
        ...extraction,
        status: 'PENDING_UPLOAD',
        createdAt: new Date(this.environment.clock.now()).toISOString(),
      },
      stage: 'waiting',
      controller: new AbortController(),
    };
    return item;
  }

  private async run(item: Item) {
    const { signal } = item.controller;
    this.enter(item, 'waiting');
    try {
      const multipart =
        item.multipart ??
        (await this.creations.run(signal, () => this.create(item, signal)));
      await this.transmissions.run(signal, () => {
        this.enter(item, 'sending');
        return this.transmit(item, multipart, signal);
      });
      await this.asOwner(signal, (scope) =>
        this.gateway.complete(item.video.id, multipart.sentParts, scope),
      );
      signal.throwIfAborted();
      this.drop(item);
    } catch (error) {
      if (!signal.aborted) this.fail(item, failureOf(error));
    }
  }

  private async create(item: Item, signal: AbortSignal) {
    const { filename, sizeBytes, contentType, fps, frameFormat } = item.video;

    const creation = this.asOwner(
      signal,
      async () => {
        const askedAt = this.environment.clock.now();
        const { video, signed } = await this.gateway.create(
          {
            filename,
            sizeBytes: Number(sizeBytes),
            contentType,
            fps,
            frameFormat,
          },
          signal,
        );
        item.video = video;
        item.multipart = new Multipart(item.file, signed, askedAt);
        return item.multipart;
      },
      noRetries,
    );
    item.creation = creation.then(
      () => undefined,
      () => undefined,
    );
    const multipart = await creation;
    this.keepPreview(item);
    this.emit();
    return multipart;
  }

  private async transmit(
    item: Item,
    multipart: Multipart,
    signal: AbortSignal,
  ) {
    const failed = new AbortController();
    const scope = AbortSignal.any([signal, failed.signal]);
    const pending = multipart.missing;

    const sendNext = async () => {
      let partNumber = pending.shift();
      while (partNumber !== undefined) {
        await this.sendPart(item, multipart, partNumber, scope);
        partNumber = pending.shift();
      }
    };
    const senders = Array.from({ length: simultaneousParts }, sendNext);
    try {
      await Promise.all(senders);
    } catch (error) {
      failed.abort();
      await Promise.allSettled(senders);
      throw error;
    }
  }

  private sendPart(
    item: Item,
    multipart: Multipart,
    partNumber: number,
    signal: AbortSignal,
  ) {
    const report = (loaded: number) => {
      const before = multipart.percent;
      multipart.progress(partNumber, loaded);
      if (multipart.percent !== before) this.emit();
    };

    return this.persist(signal, async (scope) => {
      const deadline = this.environment.clock.now() + renewalMargin;
      if (multipart.expiresBy(deadline)) {
        await this.renew(item, multipart, signal);
      }
      const url = multipart.urlOf(partNumber);
      try {
        const etag = await this.environment.putPart({
          url,
          body: multipart.bodyOf(partNumber),
          onProgress: report,
          signal: scope,
        });
        multipart.sent(partNumber, etag);
        this.emit();
      } catch (error) {
        report(0);
        if (error instanceof TransferError && error.status === 403) {
          multipart.refused(partNumber, url);
        }
        throw error;
      }
    });
  }

  private renew(item: Item, multipart: Multipart, signal: AbortSignal) {
    item.renewal ??= this.asOwner(
      signal,
      async (scope) => {
        const askedAt = this.environment.clock.now();
        const signed = await this.gateway.renew(
          item.video.id,
          multipart.missing,
          scope,
        );
        multipart.sign(signed, askedAt);
      },
      noRetries,
    ).finally(() => {
      item.renewal = undefined;
    });
    return item.renewal;
  }

  private async asOwner<T>(
    signal: AbortSignal,
    call: (scope: AbortSignal) => Promise<T>,
    waits?: number[],
  ): Promise<T> {
    for (;;) {
      const session = await this.session.pass(signal);
      try {
        return await this.persist(
          signal,
          async (scope) => {
            await this.confirmOwner();
            signal.throwIfAborted();
            return call(scope);
          },
          waits,
        );
      } catch (error) {
        signal.throwIfAborted();
        if (!isUnauthorized(error)) throw error;
        if (!session.aborted) this.sessionEnded();
      }
    }
  }

  private async confirmOwner() {
    const userId = await this.gateway.currentUserId();
    if (!userId) throw new ApiError(401, 'UNAUTHORIZED', 'Sessão encerrada.');
    if (userId !== this.owner) this.sessionStarted(userId);
  }

  private async persist<T>(
    signal: AbortSignal,
    task: (scope: AbortSignal) => Promise<T>,
    waits = retryWaits,
  ): Promise<T> {
    let failures = 0;
    for (;;) {
      const connection = await this.network.pass(signal);
      const scope = AbortSignal.any([signal, connection]);
      try {
        return await task(scope);
      } catch (error) {
        signal.throwIfAborted();
        if (connection.aborted) continue;
        const wait = waits[failures];
        if (isPermanent(error) || wait === undefined) throw error;
        await this.environment.clock.sleep(wait, scope);
        if (!connection.aborted) failures += 1;
      }
    }
  }

  private async showPreview(item: Item) {
    const { signal } = item.controller;
    const preview = await this.previewing
      .run(signal, () => this.environment.preview(item.file))
      .catch(() => undefined);
    if (signal.aborted) return;
    item.preview = preview;
    this.keepPreview(item);
    this.emit();
  }

  private keepPreview({ multipart, video, preview }: Item) {
    if (multipart && preview) {
      this.previews = new Map(this.previews).set(video.id, preview);
    }
  }

  private enter(item: Item, stage: Stage) {
    item.stage = stage;
    item.failure = undefined;
    this.emit();
  }

  private fail(item: Item, failure: UploadFailure) {
    item.stage = 'failed';
    item.failure = failure;
    this.emit();
  }

  private drop(item: Item) {
    this.items = this.items.filter((other) => other !== item);
    this.emit();
  }

  private stateOf({ stage }: Item): UploadState {
    const active = stage === 'waiting' || stage === 'sending';
    return active && !this.network.isOpen ? 'paused' : stage;
  }

  private emit() {
    this.snapshot = {
      uploads: this.items.map((item) => ({
        key: item.key,
        video: item.video,
        created: item.multipart !== undefined,
        state: this.stateOf(item),
        percent: item.multipart?.percent ?? 0,
        failure: item.failure,
        preview: item.preview,
      })),
      previews: this.previews,
    };
    for (const listener of this.listeners) listener();
  }
}
