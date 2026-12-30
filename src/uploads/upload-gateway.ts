import type { QueryClient } from '@tanstack/react-query';
import { hasCode } from '../api/api-error.ts';
import { api } from '../api/client.ts';
import { confirmSession } from '../auth/session.ts';
import { refreshVideos, rememberVideo } from '../videos/video-cache.ts';
import { deleteVideo } from '../videos/video-commands.ts';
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
      await deleteVideo(this.queryClient, id, signal);
    } catch (error) {
      if (!hasCode(error, 'VIDEO_ACTIVE')) throw error;
    }
  }
}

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
