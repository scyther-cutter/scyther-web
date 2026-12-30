import { useRouter } from '@tanstack/react-router';
import { useCallback, useEffect, useRef } from 'react';
import { useAnnounce } from '../ui/announcements.tsx';
import type { Upload } from '../uploads/upload-manager.ts';
import { uploadLabels } from '../uploads/upload-status.tsx';
import { statusLabels, type Video } from './video.ts';

export function useStatusAnnouncements(videos: Video[], uploads: Upload[]) {
  const { live, uploads: manager } = useRouter().options.context;
  const announce = useAnnounce();
  const labels = useRef(new Map<string, string>());

  const recordLabel = useCallback(
    ({ id, filename }: Video, label: string, initialLabel?: string) => {
      const previous = labels.current.get(id) ?? initialLabel;
      labels.current.set(id, label);
      if (previous !== label) announce(`${filename}: ${label}`);
    },
    [announce],
  );

  useEffect(() => {
    for (const { video, state } of uploads) {
      recordLabel(video, uploadLabels[state], uploadLabels.waiting);
    }
    for (const video of videos) {
      if (isUploading(video, uploads)) continue;
      const label = statusLabels[video.status];
      recordLabel(video, label, label);
    }
  }, [videos, uploads, recordLabel]);

  useEffect(
    () =>
      live.onStatus((video) => {
        if (isUploading(video, manager.getSnapshot().uploads)) return;
        recordLabel(video, statusLabels[video.status]);
      }),
    [live, manager, recordLabel],
  );
}

const isUploading = ({ id }: Video, uploads: Upload[]) =>
  uploads.some(({ video }) => video.id === id);
