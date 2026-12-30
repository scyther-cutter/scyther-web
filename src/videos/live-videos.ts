import type { QueryClient } from '@tanstack/react-query';
import { confirmSession } from '../auth/session.ts';
import type { Clock } from '../uploads/upload-manager.ts';
import {
  discardPendingAnswers,
  forgetProgress,
  refreshVideos,
  rememberProgress,
  updateVideo,
} from './video-cache.ts';
import type { ProgressEvent, Video } from './video.ts';

export interface LiveEnvironment {
  openEvents: (url: string) => EventSource;
  clock: Clock;
}

const refreshInterval = 1_000;
const firstWait = 1_000;
const longestWait = 30_000;

export class LiveVideos {
  private session?: AbortController;
  private online = true;
  private disconnected = false;
  private readonly connectionListeners = new Set<() => void>();
  private readonly statusListeners = new Set<(video: Video) => void>();
  private refreshWanted = false;
  private refreshing = false;

  constructor(
    private readonly queryClient: QueryClient,
    private readonly environment: LiveEnvironment,
  ) {}

  readonly subscribe = (listener: () => void) => {
    this.connectionListeners.add(listener);
    return () => {
      this.connectionListeners.delete(listener);
    };
  };

  onStatus(listener: (video: Video) => void) {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  readonly isDisconnected = () => this.disconnected;

  start() {
    this.session?.abort();
    this.session = new AbortController();
    if (this.online) void this.follow(this.session.signal);
    else this.setDisconnected(true);
  }

  stop() {
    this.session?.abort();
    this.session = undefined;
    this.setDisconnected(false);
  }

  networkChanged(online: boolean) {
    this.online = online;
    if (this.session) this.start();
  }

  private setDisconnected(disconnected: boolean) {
    if (disconnected === this.disconnected) return;
    this.disconnected = disconnected;
    for (const listener of this.connectionListeners) listener();
  }

  private async follow(signal: AbortSignal) {
    let wait = firstWait;
    while (!signal.aborted) {
      await this.connect(signal, () => {
        wait = firstWait;
      });
      if (signal.aborted) return;
      await confirmSession(this.queryClient).catch(() => undefined);
      await this.environment.clock.sleep(wait, signal);
      wait = Math.min(wait * 2, longestWait);
    }
  }

  private connect(signal: AbortSignal, onOpen: () => void) {
    return new Promise<void>((resolve) => {
      const events = this.environment.openEvents('/api/videos/events');
      const finish = () => {
        events.close();
        signal.removeEventListener('abort', finish);
        resolve();
      };
      signal.addEventListener('abort', finish);

      events.addEventListener('open', () => {
        this.setDisconnected(false);
        onOpen();
      });
      events.addEventListener('error', () => {
        this.setDisconnected(true);
        if (events.readyState === events.CLOSED) finish();
      });
      events.addEventListener('ready', () => {
        forgetProgress(this.queryClient);
        void refreshVideos(this.queryClient);
      });
      events.addEventListener('status', ({ data }: MessageEvent<string>) => {
        void this.changeStatus(JSON.parse(data) as Video, signal);
      });
      events.addEventListener('progress', ({ data }: MessageEvent<string>) => {
        rememberProgress(this.queryClient, JSON.parse(data) as ProgressEvent);
      });
    });
  }

  private async changeStatus(video: Video, signal: AbortSignal) {
    await discardPendingAnswers(this.queryClient);
    updateVideo(this.queryClient, video);
    for (const listener of this.statusListeners) listener(video);
    await this.refreshSoon(signal);
  }

  private async refreshSoon(signal: AbortSignal) {
    this.refreshWanted = true;
    if (this.refreshing) return;

    this.refreshing = true;
    while (this.refreshWanted && !signal.aborted) {
      this.refreshWanted = false;
      void refreshVideos(this.queryClient);
      await this.environment.clock.sleep(refreshInterval, signal);
    }
    this.refreshing = false;
  }
}
