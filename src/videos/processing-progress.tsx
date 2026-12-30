import { Progress } from '../ui/progress.tsx';
import { useDisconnected } from './use-disconnected.ts';
import { statusLabels, type Video } from './video.ts';

interface ProcessingProgressProps {
  video: Video;
  percent: number | undefined;
}

export function ProcessingProgress({
  video,
  percent,
}: ProcessingProgressProps) {
  const disconnected = useDisconnected();
  if (percent === undefined) return null;

  return (
    <div className="mt-2.5">
      <Progress
        label={`${statusLabels[video.status]} ${video.filename}`}
        value={percent}
        disconnected={disconnected}
      />
    </div>
  );
}
