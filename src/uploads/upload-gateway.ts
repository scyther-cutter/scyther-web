import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/api-error.ts';
import { api } from '../api/client.ts';
import { confirmSession } from '../auth/session.ts';
import {
  forgetVideo,
  refreshVideos,
  rememberVideo,
} from '../videos/video-cache.ts';
import type { Extraction } from '../videos/video.ts';

export interface NewVideo extends Extraction {
  filename: string;
  sizeBytes: number;
  contentType: string;
}

export interface SignedParts {
  partSize: number;
  parts: { partNumber: number; url: string }[];
}

export interface SentPart {
  partNumber: number;
  etag: string;
}

export class UploadGateway {
  constructor(private readonly queryClient: QueryClient) {}

  currentUserId() {
    return confirmSession(this.queryClient);
  }

  async create(video: NewVideo, signal: AbortSignal) {
    const { data } = await api.POST('/videos', { body: video });
    if (!signal.aborted) rememberVideo(this.queryClient, data!.video);
    return { video: data!.video, signed: signedParts(data!.upload) };
  }

  async renew(id: string, partNumbers: number[], signal: AbortSignal) {
    const { data } = await api.POST('/videos/{id}/parts', {
      params: { path: { id } },
      body: { partNumbers },
      signal,
    });
    return signedParts(data!);
  }

  async complete(id: string, parts: SentPart[], signal: AbortSignal) {
    try {
      const { data } = await api.POST('/videos/{id}/complete', {
        params: { path: { id } },
        body: { parts },
        signal,
      });
      rememberVideo(this.queryClient, data!);
      void refreshVideos(this.queryClient);
    } catch (error) {
      if (!hasCode(error, 'SIZE_MISMATCH')) throw error;
      await refreshVideos(this.queryClient);
    }
  }

  async remove(id: string, signal: AbortSignal) {
    try {
      await api.DELETE('/videos/{id}', { params: { path: { id } }, signal });
    } catch (error) {
      if (hasCode(error, 'VIDEO_ACTIVE')) {
        await refreshVideos(this.queryClient);
        return;
      }
      if (!hasCode(error, 'VIDEO_NOT_FOUND')) throw error;
    }
    forgetVideo(this.queryClient, id);
  }
}

const hasCode = (error: unknown, code: string) =>
  error instanceof ApiError && error.code === code;

interface UploadResponse {
  partSize: number | string;
  parts: { partNumber: number | string; url: string }[];
}

const signedParts = ({ partSize, parts }: UploadResponse): SignedParts => ({
  partSize: Number(partSize),
  parts: parts.map(({ partNumber, url }) => ({
    partNumber: Number(partNumber),
    url,
  })),
});
