import { duration } from '../ui/duration.ts';
import { Progress } from '../ui/progress.tsx';
import { UploadActions } from '../uploads/upload-actions.tsx';
import type { Upload } from '../uploads/upload-manager.ts';
import { UploadProgress, UploadStatus } from '../uploads/upload-status.tsx';
import { decimal, fileSize, shortDate } from './format.ts';
import { StatusBadge } from './status-badge.tsx';
import { Thumbnail } from './thumbnail.tsx';
import { statusLabels, statusMessage, type VideoDetail } from './video.ts';

interface VideoDetailsProps {
  video: VideoDetail;
  upload?: Upload;
  preview?: string;
  onCancelled: () => void;
}

export function VideoDetails({
  video,
  upload,
  preview,
  onCancelled,
}: VideoDetailsProps) {
  return (
    <>
      <Thumbnail video={video} preview={preview} progress={upload?.percent} />
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        {upload ? (
          <UploadStatus upload={upload} />
        ) : (
          <VideoStatusLine video={video} />
        )}
      </div>
      {upload ? (
        <UploadProgress upload={upload} />
      ) : (
        <ProcessingProgress video={video} />
      )}
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 text-sm sm:grid-cols-3">
        {factsOf(video).map(([term, value]) => (
          <div key={term}>
            <dt className="text-muted">{term}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {upload && (
        <div className="mt-6 flex flex-wrap justify-end gap-1 empty:hidden">
          <UploadActions upload={upload} onCancelled={onCancelled} />
        </div>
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

function ProcessingProgress({ video }: { video: VideoDetail }) {
  const { filename, status, progress } = video;
  if (status !== 'PROCESSING' || !progress) return null;

  return (
    <div className="mt-3">
      <Progress
        label={`${statusLabels[status]} ${filename}`}
        value={Number(progress.percent)}
      />
    </div>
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
