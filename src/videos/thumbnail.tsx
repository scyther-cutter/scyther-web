import { Clock, Film, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { duration } from '../ui/duration.ts';
import type { Video, VideoStatus } from './video.ts';

const icons: Partial<Record<VideoStatus, LucideIcon>> = {
  QUEUED: Clock,
  FAILED: TriangleAlert,
};

export function Thumbnail({ video }: { video: Video }) {
  return video.status === 'COMPLETED' ? (
    <ServerThumbnail video={video} />
  ) : (
    <ThumbnailIcon icon={icons[video.status]} />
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
