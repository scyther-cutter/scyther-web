import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../ui/button.tsx';
import { ConfirmDialog } from '../ui/confirm-dialog.tsx';
import { Dialog } from '../ui/dialog.tsx';
import { ExtractionOptions } from './extraction-options.tsx';
import { deleteVideo, isRefusal, reprocessVideo } from './video-commands.ts';
import type { Extraction, Video } from './video.ts';

interface Failure {
  kind: 'failure';
  title: string;
  reason: string;
}

export type ActionDialog =
  { kind: 'reprocess' | 'delete'; video: Video } | Failure;

interface VideoActionDialogProps {
  dialog: ActionDialog;
  onChange: (dialog: ActionDialog | undefined) => void;
  onDeleted?: () => void;
}

export function VideoActionDialog({
  dialog,
  onChange,
  onDeleted,
}: VideoActionDialogProps) {
  const close = () => {
    onChange(undefined);
  };
  const explain = (title: string) => (error: Error) => {
    if (!isRefusal(error)) return;
    onChange({ kind: 'failure', title, reason: error.message });
  };

  switch (dialog.kind) {
    case 'reprocess':
      return (
        <ReprocessDialog
          video={dialog.video}
          onFailed={explain('Não deu para reprocessar')}
          onClose={close}
        />
      );
    case 'delete':
      return (
        <DeleteDialog
          video={dialog.video}
          onFailed={explain('Não deu para excluir')}
          onDeleted={onDeleted}
          onClose={close}
        />
      );
    case 'failure':
      return <FailureDialog failure={dialog} onClose={close} />;
  }
}

interface FailureDialogProps {
  failure: Failure;
  onClose: () => void;
}

function FailureDialog({ failure, onClose }: FailureDialogProps) {
  return (
    <Dialog title={failure.title} onClose={onClose}>
      <p className="text-sm text-muted">{failure.reason}</p>
      <div className="mt-6 flex justify-end">
        <Button onClick={onClose}>Entendi</Button>
      </div>
    </Dialog>
  );
}

interface ReprocessDialogProps {
  video: Video;
  onFailed: (error: Error) => void;
  onClose: () => void;
}

function ReprocessDialog({ video, onFailed, onClose }: ReprocessDialogProps) {
  const queryClient = useQueryClient();
  const [extraction, setExtraction] = useState<Extraction>({
    fps: video.fps,
    frameFormat: video.frameFormat,
  });
  const reprocess = useMutation({
    mutationFn: () => reprocessVideo(queryClient, video.id, extraction),
  });

  return (
    <ConfirmDialog
      title="Reprocessar vídeo"
      text={`O resultado anterior será descartado, e ${video.filename} volta para a fila.`}
      action="Reprocessar"
      variant="primary"
      busy={reprocess.isPending}
      locked={reprocess.isPending}
      error={reprocess.error?.message}
      onConfirm={() => {
        reprocess.mutate(undefined, {
          onSuccess: onClose,
          onError: onFailed,
        });
      }}
      onClose={onClose}
    >
      <div className="mt-5">
        <ExtractionOptions value={extraction} onChange={setExtraction} />
      </div>
    </ConfirmDialog>
  );
}

interface DeleteDialogProps {
  video: Video;
  onFailed: (error: Error) => void;
  onDeleted?: () => void;
  onClose: () => void;
}

function DeleteDialog({
  video,
  onFailed,
  onDeleted,
  onClose,
}: DeleteDialogProps) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => deleteVideo(queryClient, video.id),
  });

  return (
    <ConfirmDialog
      title="Excluir vídeo"
      text={`${video.filename} e os arquivos dele serão apagados. Não dá para desfazer.`}
      action="Excluir"
      busy={remove.isPending}
      locked={remove.isPending}
      error={remove.error?.message}
      onConfirm={() => {
        remove.mutate(undefined, {
          onSuccess: () => {
            onClose();
            onDeleted?.();
          },
          onError: onFailed,
        });
      }}
      onClose={onClose}
    />
  );
}
