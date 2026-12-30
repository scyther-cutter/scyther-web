import { useNavigate, useParams } from '@tanstack/react-router';
import { Dialog } from '../ui/dialog.tsx';

export function VideoPage() {
  const { id } = useParams({ from: '/dashboard/videos/$id' });
  const navigate = useNavigate();

  return (
    <Dialog
      title="Detalhes do vídeo"
      wide
      onClose={() => void navigate({ to: '/' })}
    >
      <p className="text-sm text-muted">Vídeo {id}</p>
    </Dialog>
  );
}
