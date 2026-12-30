import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import { ApiError } from '../api/api-error.ts';
import { Button } from '../ui/button.tsx';
import { Dialog } from '../ui/dialog.tsx';
import { Notice } from '../ui/notice.tsx';
import { useUploads } from '../uploads/use-uploads.ts';
import { VideoDetails } from './video-details.tsx';
import { videoQuery } from './video-queries.ts';

export function VideoPage() {
  const { id } = useParams({ from: '/dashboard/videos/$id' });
  const navigate = useNavigate();
  const video = useQuery(videoQuery(id));
  const { uploads, previews } = useUploads();
  const upload = uploads.find((candidate) => candidate.video.id === id);
  const notFound = isNotFound(video.error);
  const close = () => void navigate({ to: '/', resetScroll: false });

  return (
    <Dialog
      title={
        notFound
          ? 'Vídeo não encontrado'
          : (video.data?.filename ?? 'Detalhes do vídeo')
      }
      wide
      onClose={close}
    >
      {video.isPending && <LoadingVideo />}
      {notFound && <VideoNotFound onBack={close} />}
      {video.isLoadingError && !notFound && (
        <VideoUnavailable
          message={video.error.message}
          onRetry={() => void video.refetch()}
        />
      )}
      {video.data && !notFound && (
        <VideoDetails
          video={video.data}
          upload={upload}
          preview={previews.get(id)}
          onCancelled={close}
        />
      )}
    </Dialog>
  );
}

const isNotFound = (error: Error | null) =>
  error instanceof ApiError &&
  ['VIDEO_NOT_FOUND', 'VALIDATION_ERROR'].includes(error.code);

function LoadingVideo() {
  return (
    <div
      role="status"
      aria-label="Carregando vídeo"
      className="skeleton aspect-video rounded-lg"
    />
  );
}

function VideoNotFound({ onBack }: { onBack: () => void }) {
  return (
    <>
      <p className="text-sm text-muted">
        Ele pode ter sido excluído ou ser de outra conta.
      </p>
      <Button className="mt-6" onClick={onBack}>
        Voltar ao painel
      </Button>
    </>
  );
}

interface VideoUnavailableProps {
  message: string;
  onRetry: () => void;
}

function VideoUnavailable({ message, onRetry }: VideoUnavailableProps) {
  return (
    <>
      <Notice tone="danger">{message}</Notice>
      <Button className="mt-6" onClick={onRetry}>
        Tentar de novo
      </Button>
    </>
  );
}
