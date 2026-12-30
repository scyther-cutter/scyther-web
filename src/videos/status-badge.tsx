import type { ComponentProps } from 'react';
import { Badge } from '../ui/badge.tsx';
import { statusLabels, type VideoStatus } from './video.ts';

const tones: Record<VideoStatus, ComponentProps<typeof Badge>['tone']> = {
  PENDING_UPLOAD: 'neutral',
  QUEUED: 'neutral',
  PROCESSING: 'warn',
  COMPLETED: 'ok',
  FAILED: 'danger',
  EXPIRED: 'muted',
  ABANDONED: 'muted',
};

export function StatusBadge({ status }: { status: VideoStatus }) {
  return <Badge tone={tones[status]}>{statusLabels[status]}</Badge>;
}
