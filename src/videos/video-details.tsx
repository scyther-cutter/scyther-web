import { duration } from '../ui/duration.ts';
import { Progress } from '../ui/progress.tsx';
import { decimal, fileSize, shortDate } from './format.ts';
import { StatusBadge } from './status-badge.tsx';
import { Thumbnail } from './thumbnail.tsx';
import { statusLabels, statusMessage, type VideoDetail } from './video.ts';

export function VideoDetails({ video }: { video: VideoDetail }) {
  const { filename, status, progress } = video;
  const message = statusMessage(video);

  return (
    <>
      <Thumbnail video={video} />
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <StatusBadge status={status} />
        {message && (
          <span className={status === 'FAILED' ? 'text-danger' : 'text-muted'}>
            {message}
          </span>
        )}
      </div>
      {status === 'PROCESSING' && progress && (
        <div className="mt-3">
          <Progress
            label={`${statusLabels[status]} ${filename}`}
            value={Number(progress.percent)}
          />
        </div>
      )}
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 text-sm sm:grid-cols-3">
        {factsOf(video).map(([term, value]) => (
          <div key={term}>
            <dt className="text-muted">{term}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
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
