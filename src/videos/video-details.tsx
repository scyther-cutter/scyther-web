import { useState } from 'react';
import { duration } from '../ui/duration.ts';
import { UploadActions } from '../uploads/upload-actions.tsx';
import type { Upload } from '../uploads/upload-manager.ts';
import { UploadProgress, UploadStatus } from '../uploads/upload-status.tsx';
import { decimal, fileSize, shortDate } from './format.ts';
import { ProcessingProgress } from './processing-progress.tsx';
import { StatusBadge } from './status-badge.tsx';
import { Thumbnail } from './thumbnail.tsx';
import { useAvailableActions } from './use-available-actions.ts';
import { useProcessingPercent } from './use-processing-percent.ts';
import {
  VideoActionDialog,
  type ActionDialog,
} from './video-action-dialog.tsx';
import { VideoActions } from './video-actions.tsx';
import { statusMessage, type VideoDetail } from './video.ts';

interface VideoDetailsProps {
  video: VideoDetail;
  upload?: Upload;
  preview?: string;
  onRemoved: () => void;
}

export function VideoDetails({
  video,
  upload,
  preview,
  onRemoved,
}: VideoDetailsProps) {
  const processingPercent = useProcessingPercent(video);
  const available = useAvailableActions(video);
  const [dialog, setDialog] = useState<ActionDialog>();

  return (
    <>
      <Thumbnail
        video={video}
        preview={preview}
        progress={upload?.percent ?? processingPercent}
      />
      <div
        role="status"
        className="mt-4 flex flex-wrap items-center gap-3 text-sm"
      >
        {upload ? (
          <UploadStatus upload={upload} />
        ) : (
          <VideoStatusLine video={video} />
        )}
      </div>
      {upload ? (
        <UploadProgress upload={upload} />
      ) : (
        <ProcessingProgress video={video} percent={processingPercent} />
      )}
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 text-sm sm:grid-cols-3">
        {factsOf(video).map(([term, value]) => (
          <div key={term}>
            <dt className="text-muted">{term}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 flex flex-wrap justify-end gap-1 empty:hidden">
        {upload ? (
          <UploadActions upload={upload} onCancelled={onRemoved} />
        ) : (
          <VideoActions
            video={video}
            available={available}
            onOpenDialog={setDialog}
          />
        )}
      </div>
      {dialog && (
        <VideoActionDialog
          dialog={dialog}
          onChange={setDialog}
          onDeleted={onRemoved}
        />
      )}
    </>
  );
}

function VideoStatusLine({ video }: { video: VideoDetail }) {
  const { status } = video;
  const message = statusMessage(video);

  return (
    <>
      <StatusBadge status={status} />
      {message && (
        <span className={status === 'FAILED' ? 'text-danger' : 'text-muted'}>
          {message}
        </span>
      )}
    </>
  );
}

function factsOf(video: VideoDetail) {
  const { status, durationSeconds, frameCount, zipSizeBytes, expiresAt } =
    video;
  const completed = status === 'COMPLETED';
  const available = completed || status === 'FAILED';

  const facts: [string, string | undefined | false][] = [
    ['Enviado em', shortDate(video.createdAt)],
    ['Tamanho', fileSize(video.sizeBytes)],
    ['Extração', `${decimal(video.fps)} FPS em ${video.frameFormat}`],
    [
      'Duração',
      completed && durationSeconds !== undefined && duration(durationSeconds),
    ],
    ['Frames', completed && frameCount !== undefined && decimal(frameCount)],
    ['Zip', completed && zipSizeBytes !== undefined && fileSize(zipSizeBytes)],
    ['Disponível até', available && expiresAt && shortDate(expiresAt)],
  ];
  return facts.filter(([, value]) => value);
}
