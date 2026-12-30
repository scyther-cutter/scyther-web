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
  const cutting = progress !== undefined;

  return (
    <span className="relative block aspect-video w-full overflow-hidden rounded-lg bg-band">
      <img
        src={image}
        alt=""
        className={`size-full object-cover ${cutting ? 'opacity-50 grayscale' : ''}`}
      />
      {cutting && <Cut image={image} progress={progress} />}
    </span>
  );
}

const slant = 20;
const bladeWidth = 2.5;
const layer =
  'absolute inset-0 size-full transition-[clip-path] duration-700 ease-linear';

function Cut({ image, progress }: Required<PreviewProps>) {
  const top = (progress / 100) * (100 + slant);
  const bottom = top - slant;

  return (
    <>
      <img
        src={image}
        alt=""
        className={`object-cover ${layer}`}
        style={{
          clipPath: `polygon(0% 0%, ${top}% 0%, ${bottom}% 100%, 0% 100%)`,
        }}
      />
      <span
        className={`bg-blade ${layer}`}
        style={{
          clipPath: `polygon(${top}% 0%, ${top + bladeWidth}% 0%, ${bottom + 1}% 100%, ${bottom}% 100%)`,
        }}
      />
    </>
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
