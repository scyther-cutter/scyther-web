import { useQuery } from '@tanstack/react-query';
import { progressQuery } from './video-queries.ts';
import type { Video, VideoDetail } from './video.ts';

export function useProcessingPercent(video: Video | VideoDetail) {
  const live = useQuery(progressQuery(video.id)).data;
  if (video.status !== 'PROCESSING') return undefined;

  const progress = live ?? ('progress' in video ? video.progress : undefined);
  return progress && Number(progress.percent);
}
