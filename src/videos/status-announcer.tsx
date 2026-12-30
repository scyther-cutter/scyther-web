import { useRouter } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import type { Upload } from '../uploads/upload-manager.ts';
import { uploadLabels } from '../uploads/upload-status.tsx';
import { statusLabels, type Video } from './video.ts';

interface StatusAnnouncerProps {
  videos: Video[];
  uploads: Upload[];
}

export function StatusAnnouncer({ videos, uploads }: StatusAnnouncerProps) {
  const { live, uploads: manager } = useRouter().options.context;
  const labels = useRef(new Map<string, string>());
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const known = labels.current;
    const changes: string[] = [];
    const follow = (
      { id, filename }: Video,
      label: string,
      before = known.get(id),
    ) => {
      known.set(id, label);
      if (before && before !== label) changes.push(`${filename}: ${label}`);
    };

    for (const { video, state } of uploads) {
      follow(
        video,
        uploadLabels[state],
        known.get(video.id) ?? uploadLabels.waiting,
      );
    }
    const uploading = new Set(uploads.map(({ video }) => video.id));
    for (const video of videos) {
      if (!uploading.has(video.id)) follow(video, statusLabels[video.status]);
    }
    if (changes.length > 0) setAnnouncement(changes.join('. '));
  }, [videos, uploads]);

  useEffect(
    () =>
      live.onStatus(({ id, filename, status }) => {
        const { uploads: running } = manager.getSnapshot();
        const label = statusLabels[status];
        if (running.some(({ video }) => video.id === id)) return;
        if (labels.current.get(id) === label) return;
        labels.current.set(id, label);
        setAnnouncement(`${filename}: ${label}`);
      }),
    [live, manager],
  );

  return (
    <p role="status" aria-label="Mudanças de status" className="sr-only">
      {announcement}
    </p>
  );
}
