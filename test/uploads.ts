import { act } from '@testing-library/react';
import { TransferError, type PutPart } from '../src/uploads/put-part.ts';
import type { Clock } from '../src/uploads/upload-manager.ts';
import type { Video } from '../src/videos/video.ts';
import { signedIn, startFakeApi } from './fake-api.ts';
import { fakeEvents } from './live.ts';
import { processing } from './videos.ts';

export const partSize = 4;

export const videoFile = (name: string, content = '12345678') =>
  new File([content], name, { type: 'video/mp4' });

export const idOf = (filename: string) => filename.replace(/\W/g, '-');

const urlOf = (filename: string, partNumber: number) =>
  `https://s3/${filename}/${partNumber}`;

interface CreateBody {
  filename: string;
  sizeBytes: number;
}

export const createdVideo = (body: unknown) => {
  const { filename, sizeBytes } = body as CreateBody;
  const video: Video = {
    ...processing,
    ...(body as Partial<Video>),
    id: idOf(filename),
    status: 'PENDING_UPLOAD',
  };
  const parts = Array.from(
    { length: Math.ceil(sizeBytes / partSize) },
    (_, index) => ({
      partNumber: index + 1,
      url: urlOf(filename, index + 1),
    }),
  );
  return { status: 201, body: { video, upload: { partSize, parts } } };
};

export const renewedParts = (filename: string) => (body: unknown) => ({
  status: 200,
  body: {
    partSize,
    parts: (body as { partNumbers: number[] }).partNumbers.map(
      (partNumber) => ({
        partNumber,
        url: `${urlOf(filename, partNumber)}?renewed`,
      }),
    ),
  },
});

export const queued = (filename: string) => ({
  status: 200,
  body: { ...processing, id: idOf(filename), filename, status: 'QUEUED' },
});

type Routes = Parameters<typeof startFakeApi>[0];

export const startUploadApi = (routes: Routes = {}) =>
  startFakeApi({
    'GET /me': signedIn,
    'POST /videos': createdVideo,
    ...routes,
  });

class FakePut {
  readonly path: string;
  settled = false;

  constructor(
    url: string,
    readonly size: number,
    private readonly onProgress: (loaded: number) => void,
    private readonly outcome: PromiseWithResolvers<string>,
  ) {
    this.path = url.replace('https://s3/', '');
  }

  progress(loaded: number) {
    act(() => {
      this.onProgress(loaded);
    });
  }

  finish(etag = `"${this.path}"`) {
    this.settled = true;
    this.outcome.resolve(etag);
  }

  fail(status = 0) {
    this.settled = true;
    this.outcome.reject(new TransferError(status));
  }
}

export function fakeTransport() {
  const puts: FakePut[] = [];

  const putPart: PutPart = ({ url, body, onProgress, signal }) => {
    const outcome = Promise.withResolvers<string>();
    const put = new FakePut(url, body.size, onProgress, outcome);
    puts.push(put);
    signal.addEventListener('abort', () => {
      put.fail();
    });
    return outcome.promise;
  };

  const running = () => puts.filter((put) => !put.settled);

  return {
    putPart,
    all: () => puts.map((put) => put.path),
    running: () => running().map((put) => put.path),
    put: (path: string) => {
      const put = running().find((candidate) => candidate.path === path);
      if (!put) throw new Error(`no transfer running to ${path}`);
      return put;
    },
  };
}

export function fakeClock() {
  let now = Date.parse('2026-12-30T12:00:00.000Z');
  let sleepers: { until: number; wake: () => void }[] = [];

  const clock: Clock = {
    now: () => now,
    sleep: (milliseconds, signal) =>
      new Promise((resolve) => {
        if (signal.aborted) {
          resolve();
          return;
        }
        sleepers.push({ until: now + milliseconds, wake: resolve });
        signal.addEventListener('abort', () => {
          resolve();
        });
      }),
  };

  return {
    clock,
    sleeping: () => sleepers.map(({ until }) => until - now),
    advance: async (milliseconds: number) => {
      now += milliseconds;
      const due = sleepers.filter(({ until }) => until <= now);
      sleepers = sleepers.filter(({ until }) => until > now);
      await act(async () => {
        for (const { wake } of due) wake();
        await Promise.resolve();
      });
    },
  };
}

export function fakeEnvironment() {
  const transport = fakeTransport();
  const time = fakeClock();
  const events = fakeEvents();
  return {
    transport,
    time,
    events,
    environment: {
      openEvents: events.openEvents,
      putPart: transport.putPart,
      clock: time.clock,
      preview: (file: File) =>
        Promise.resolve<string | undefined>(
          `data:image/jpeg;base64,${btoa(file.name)}`,
        ),
    },
  };
}
