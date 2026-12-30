import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import {
  cachedStatuses,
  detailKey,
  listKey,
  progressKey,
  progressQuery,
  videoQuery,
  videosQuery,
  type VideoPage,
} from './video-queries.ts';
import type {
  ProgressEvent,
  Video,
  VideoDetail,
  VideoStatus,
} from './video.ts';

type VideoPages = InfiniteData<VideoPage, string | undefined>;

const videosKey = { queryKey: ['videos'] };

export function rememberVideo(queryClient: QueryClient, video: Video) {
  updateVideo(queryClient, video);
  changeLists(queryClient, (list, status) => withVideo(list, video, status));
}

export function updateVideo(queryClient: QueryClient, video: Video) {
  queryClient.setQueryData(
    videoQuery(video.id).queryKey,
    (known) => known && { ...known, ...video },
  );
  changeLists(queryClient, (list, status) => {
    const kept = matches(video, status) ? [video] : [];
    return mapItems(list, (items) =>
      items.flatMap((item) => (item.id === video.id ? kept : [item])),
    );
  });
  if (video.status !== 'PROCESSING') forgetProgress(queryClient, video.id);
}

export async function forgetVideo(queryClient: QueryClient, id: string) {
  await queryClient.cancelQueries({ queryKey: listKey });
  changeLists(queryClient, (list) =>
    mapItems(list, (items) => items.filter((item) => item.id !== id)),
  );
  void queryClient.invalidateQueries({ queryKey: listKey });
}

export function rememberProgress(
  queryClient: QueryClient,
  { videoId, percent, updatedAt }: ProgressEvent,
) {
  const status = freshStatus(queryClient, videoId);
  if (status && status !== 'PROCESSING') return;
  queryClient.setQueryData(progressQuery(videoId).queryKey, {
    percent,
    updatedAt,
  });
}

export function forgetProgress(queryClient: QueryClient, videoId?: string) {
  const scope = videoId ? [videoId] : [];
  void queryClient.resetQueries({ queryKey: [...progressKey, ...scope] });
  queryClient.setQueriesData<VideoDetail>(
    { queryKey: [...detailKey, ...scope] },
    (known) => known && { ...known, progress: undefined },
  );
}

export const discardPendingAnswers = (queryClient: QueryClient) =>
  queryClient.cancelQueries(videosKey);

export async function refreshVideos(queryClient: QueryClient) {
  await discardPendingAnswers(queryClient);
  await queryClient.invalidateQueries(videosKey);
}

function changeLists(
  queryClient: QueryClient,
  change: (list: VideoPages, status: VideoStatus | undefined) => VideoPages,
) {
  for (const status of cachedStatuses(queryClient)) {
    queryClient.setQueryData(
      videosQuery(status).queryKey,
      (list) => list && change(list, status),
    );
  }
}

function freshStatus(queryClient: QueryClient, id: string) {
  const detail = queryClient.getQueryState(videoQuery(id).queryKey);
  if (detail?.data && !detail.isInvalidated) return detail.data.status;

  return cachedStatuses(queryClient)
    .map((status) => queryClient.getQueryState(videosQuery(status).queryKey))
    .filter((list) => !list?.isInvalidated)
    .flatMap((list) => list?.data?.pages ?? [])
    .flatMap(({ items }) => items)
    .find((video) => video.id === id)?.status;
}

function withVideo(
  list: VideoPages,
  video: Video,
  status: VideoStatus | undefined,
): VideoPages {
  const listed = list.pages.some(({ items }) =>
    items.some(({ id }) => id === video.id),
  );
  const [first, ...rest] = list.pages;
  if (listed || !matches(video, status) || !first) return list;
  return {
    ...list,
    pages: [{ ...first, items: [video, ...first.items] }, ...rest],
  };
}

const matches = (video: Video, status: VideoStatus | undefined) =>
  !status || status === video.status;

const mapItems = (
  list: VideoPages,
  change: (items: Video[]) => Video[],
): VideoPages => ({
  ...list,
  pages: list.pages.map((page) => ({ ...page, items: change(page.items) })),
});
