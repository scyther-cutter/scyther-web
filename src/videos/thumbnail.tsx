import { Clock, Film, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { duration } from '../ui/duration.ts';
import type { Video, VideoStatus } from './video.ts';

const icons: Partial<Record<VideoStatus, LucideIcon>> = {
  QUEUED: Clock,
  FAILED: TriangleAlert,
};

interface ThumbnailProps {
  video: Video;
  preview?: string;
  progress?: number;
}

export function Thumbnail({ video, preview, progress }: ThumbnailProps) {
  if (video.status === 'COMPLETED') return <ServerThumbnail video={video} />;
  if (preview) return <Preview image={preview} progress={progress} />;
  return <ThumbnailIcon icon={icons[video.status]} />;
}

interface PreviewProps {
  image: string;
  progress?: number;
}

function Preview({ image, progress }: PreviewProps) {
  const cut = progress !== undefined && progress * 1.2 - 10;

  return (
    <span className="relative block aspect-video w-full overflow-hidden rounded-lg bg-band">
      <img
        src={image}
        alt=""
        className={`size-full object-cover ${cut === false ? '' : 'opacity-50 grayscale'}`}
      />
      {cut !== false && (
        <>
          <img
            src={image}
            alt=""
            className="absolute inset-0 size-full object-cover transition-[clip-path] duration-700 ease-linear"
            style={{
              clipPath: `polygon(0% 0%, ${cut + 10}% 0%, ${cut - 10}% 100%, 0% 100%)`,
            }}
          />
          <span
            className="absolute inset-0 bg-blade transition-[clip-path] duration-700 ease-linear"
            style={{
              clipPath: `polygon(${cut + 10}% 0%, ${cut + 12.5}% 0%, ${cut - 9}% 100%, ${cut - 10}% 100%)`,
            }}
          />
        </>
      )}
    </span>
  );
}

function ServerThumbnail({ video }: { video: Video }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <ThumbnailIcon />;

  return (
    <span className="relative block aspect-video w-full overflow-hidden rounded-lg bg-band">
      <img
        src={`/api/videos/${video.id}/thumbnail`}
        alt=""
        className="size-full object-cover"
        onError={() => {
          setFailed(true);
        }}
      />
      {video.durationSeconds !== undefined && (
        <span className="absolute right-1 bottom-1 rounded bg-black/75 px-1.5 py-0.5 text-xs font-medium text-white tabular-nums">
          {duration(video.durationSeconds)}
        </span>
      )}
    </span>
  );
}

function ThumbnailIcon({ icon: Icon = Film }: { icon?: LucideIcon }) {
  return (
    <span className="grid aspect-video w-full place-items-center rounded-lg bg-soft text-muted">
      <Icon size={20} />
    </span>
  );
}
