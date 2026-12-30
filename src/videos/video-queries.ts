import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { api } from '../api/client.ts';
import type { VideoStatus } from './video.ts';

const pageSize = 20;

export const videosQuery = (status?: VideoStatus) =>
  infiniteQueryOptions({
    queryKey: ['videos', 'list', status],
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await api.GET('/videos', {
        params: { query: { limit: pageSize, cursor: pageParam, status } },
        signal,
      });
      return data!;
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
