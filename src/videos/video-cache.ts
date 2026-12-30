import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { videoQuery, videosQuery, type VideoPage } from './video-queries.ts';
import type { Video, VideoStatus } from './video.ts';

type VideoPages = InfiniteData<VideoPage, string | undefined>;

export function rememberVideo(queryClient: QueryClient, video: Video) {
  queryClient.setQueryData(
    videoQuery(video.id).queryKey,
    (known) => known && { ...known, ...video },
  );
  for (const { queryKey } of queryClient
    .getQueryCache()
    .findAll({ queryKey: ['videos', 'list'] })) {
    const status = queryKey[2] as VideoStatus | undefined;
    queryClient.setQueryData(
      videosQuery(status).queryKey,
      (list) => list && withVideo(list, video, status),
    );
  }
}

export function forgetVideo(queryClient: QueryClient, id: string) {
  queryClient.setQueriesData<VideoPages>(
    { queryKey: ['videos', 'list'] },
    (list) =>
      list && mapItems(list, (items) => items.filter((item) => item.id !== id)),
  );
}

export const refreshVideos = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: ['videos'] });

function withVideo(
  list: VideoPages,
  video: Video,
  status: VideoStatus | undefined,
): VideoPages {
  const matches = !status || status === video.status;
  const known = list.pages.some(({ items }) =>
    items.some(({ id }) => id === video.id),
  );
  if (known) {
    return mapItems(list, (items) =>
      items.flatMap((item) => {
        if (item.id !== video.id) return [item];
        return matches ? [video] : [];
      }),
    );
  }

  const [first, ...rest] = list.pages;
  if (!matches || !first) return list;
  return {
    ...list,
    pages: [{ ...first, items: [video, ...first.items] }, ...rest],
  };
}

const mapItems = (
  list: VideoPages,
  change: (items: Video[]) => Video[],
): VideoPages => ({
  ...list,
  pages: list.pages.map((page) => ({ ...page, items: change(page.items) })),
});
