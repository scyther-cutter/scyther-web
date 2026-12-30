import { Film, TriangleAlert, Upload } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../ui/button.tsx';
import { panel, videoRow } from './list-styles.ts';
import { statusLabels, type VideoStatus } from './video.ts';

export function LoadingVideos() {
  return (
    <div
      role="status"
      aria-label="Carregando vídeos"
      className={`divide-y divide-line overflow-hidden ${panel}`}
    >
      {['w-3/5', 'w-2/5', 'w-1/2', 'w-1/3'].map((width) => (
        <div key={width} className={videoRow}>
          <span className="skeleton aspect-video rounded-lg" />
          <span className="space-y-2.5">
            <span className={`skeleton block h-4 rounded ${width}`} />
            <span className="skeleton block h-3.5 w-1/4 rounded" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function VideosUnavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <Message
      role="alert"
      icon={<TriangleAlert className="text-danger" size={32} />}
      title="Não deu para carregar seus vídeos"
      text="Eles continuam salvos. Tente de novo em instantes."
      action={<Button onClick={onRetry}>Tentar de novo</Button>}
    />
  );
}

interface NoVideosProps {
  status: VideoStatus | undefined;
  onShowAll: () => void;
  onPickFiles: () => void;
}

export function NoVideos({ status, onShowAll, onPickFiles }: NoVideosProps) {
  if (status) {
    return (
      <Message
        title={`Nenhum vídeo com o status “${statusLabels[status]}”`}
        action={
          <Button variant="ghost" onClick={onShowAll}>
            Mostrar todos
          </Button>
        }
      />
    );
  }
  return (
    <Message
      icon={<Film className="text-muted" size={32} />}
      title="Nada para cortar ainda"
      text="Seu primeiro vídeo aparece aqui assim que o envio começar."
      action={
        <Button variant="ghost" onClick={onPickFiles}>
          <Upload size={16} />
          Enviar o primeiro vídeo
        </Button>
      }
    />
  );
}

interface MessageProps {
  title: string;
  text?: string;
  icon?: ReactNode;
  action?: ReactNode;
  role?: 'alert';
}

function Message({ title, text, icon, action, role }: MessageProps) {
  return (
    <div
      role={role}
      className={`flex flex-col items-center gap-1 px-6 py-14 text-center ${panel}`}
    >
      {icon}
      <h3 className="mt-3 text-lg font-bold">{title}</h3>
      {text && <p className="text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
