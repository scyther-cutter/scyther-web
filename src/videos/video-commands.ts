import type { QueryClient } from '@tanstack/react-query';
import { ApiError, hasCode } from '../api/api-error.ts';
import { api } from '../api/client.ts';
import {
  discardPendingAnswers,
  forgetVideo,
  refreshVideos,
  updateVideo,
} from './video-cache.ts';
import type { Extraction } from './video.ts';

const refusals = [404, 409, 410];

export const isRefusal = (error: unknown) =>
  error instanceof ApiError && refusals.includes(error.status);

export const confirmDownload = (queryClient: QueryClient, id: string) =>
  refreshingWhenRefused(queryClient, () =>
    api.GET('/videos/{id}/download', {
      params: { path: { id } },
      redirect: 'manual',
    }),
  );

export async function reprocessVideo(
  queryClient: QueryClient,
  id: string,
  extraction: Extraction,
) {
  const { data } = await refreshingWhenRefused(queryClient, () =>
    api.POST('/videos/{id}/reprocess', {
      params: { path: { id } },
      body: extraction,
    }),
  );
  await discardPendingAnswers(queryClient);
  updateVideo(queryClient, data!);
  void refreshVideos(queryClient);
}

export async function deleteVideo(
  queryClient: QueryClient,
  id: string,
  signal?: AbortSignal,
) {
  await refreshingWhenRefused(queryClient, async () => {
    try {
      await api.DELETE('/videos/{id}', { params: { path: { id } }, signal });
    } catch (error) {
      if (!hasCode(error, 'VIDEO_NOT_FOUND')) throw error;
    }
  });
  await forgetVideo(queryClient, id);
}

async function refreshingWhenRefused<Answer>(
  queryClient: QueryClient,
  ask: () => Promise<Answer>,
) {
  try {
    return await ask();
  } catch (error) {
    if (isRefusal(error)) await refreshVideos(queryClient);
    throw error;
  }
}
