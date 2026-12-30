import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, LoaderCircle, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { startDownload } from './start-download.ts';
import type { ActionDialog } from './video-action-dialog.tsx';
import { confirmDownload } from './video-commands.ts';
import type { AvailableActions, Video } from './video.ts';

interface VideoActionsProps {
  video: Video;
  available: AvailableActions;
  onOpenDialog: (dialog: ActionDialog) => void;
}

export function VideoActions({
  video,
  available,
  onOpenDialog,
}: VideoActionsProps) {
  return (
    <>
      {available.download && (
        <DownloadLink
          id={video.id}
          onRefused={(reason) => {
            onOpenDialog({
              kind: 'refusal',
              title: 'Não deu para baixar',
              reason,
            });
          }}
        />
      )}
      {available.reprocess && (
        <Button
          variant="ghost"
          onClick={() => {
            onOpenDialog({ kind: 'reprocess', video });
          }}
        >
          <RotateCcw size={16} />
          Reprocessar
        </Button>
      )}
      {available.delete && (
        <Button
          variant="icon"
          aria-label="Excluir"
          title="Excluir"
          onClick={() => {
            onOpenDialog({ kind: 'delete', video });
          }}
        >
          <Trash2 size={18} />
        </Button>
      )}
    </>
  );
}

interface DownloadLinkProps {
  id: string;
  onRefused: (reason: string) => void;
}

function DownloadLink({ id, onRefused }: DownloadLinkProps) {
  const queryClient = useQueryClient();
  const url = `/api/videos/${id}/download`;
  const { mutate, isPending } = useMutation({
    mutationFn: () => confirmDownload(queryClient, id),
    onSuccess: () => {
      startDownload(url);
    },
    onError: ({ message }) => {
      onRefused(message);
    },
  });
  const Icon = isPending ? LoaderCircle : Download;

  return (
    <a
      href={url}
      className="btn btn-primary"
      onClick={(event) => {
        event.preventDefault();
        if (!isPending) mutate();
      }}
    >
      <Icon size={16} className={isPending ? 'animate-spin' : ''} />
      Baixar
    </a>
  );
}
