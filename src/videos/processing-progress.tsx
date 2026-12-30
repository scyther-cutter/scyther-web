import { Progress } from '../ui/progress.tsx';
import { statusLabels, type Video } from './video.ts';

interface ProcessingProgressProps {
  video: Video;
  percent: number | undefined;
}

export function ProcessingProgress({
  video,
  percent,
}: ProcessingProgressProps) {
  if (percent === undefined) return null;

  return (
    <div className="mt-2.5">
      <Progress
        label={`${statusLabels[video.status]} ${video.filename}`}
        value={percent}
      />
    </div>
  );
}
