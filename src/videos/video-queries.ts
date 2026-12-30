import {
  infiniteQueryOptions,
  queryOptions,
  type QueryClient,
} from '@tanstack/react-query';
import { api } from '../api/client.ts';
import type { Video, VideoStatus } from './video.ts';

const pageSize = 20;

export interface VideoPage {
  items: Video[];
  nextCursor: string | null;
}

const listKey = ['videos', 'list'] as const;

export const cachedStatuses = (queryClient: QueryClient) =>
  queryClient
    .getQueryCache()
    .findAll({ queryKey: listKey })
    .map(({ queryKey }) => queryKey[listKey.length] as VideoStatus | undefined);

export const videosQuery = (status?: VideoStatus) =>
  infiniteQueryOptions({
    queryKey: [...listKey, status],
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await api.GET('/videos', {
        params: { query: { limit: pageSize, cursor: pageParam, status } },
        signal,
      });
      return data! satisfies VideoPage;
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ nextCursor }) => nextCursor ?? undefined,
  });

export const videoQuery = (id: string) =>
  queryOptions({
    queryKey: ['videos', 'detail', id],
    queryFn: async ({ signal }) => {
      const { data } = await api.GET('/videos/{id}', {
        params: { path: { id } },
        signal,
      });
      return data!;
    },
  });
