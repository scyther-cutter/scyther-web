import { useMutation } from '@tanstack/react-query';
import { RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../ui/button.tsx';
import { ConfirmDialog } from '../ui/confirm-dialog.tsx';
import type { Upload } from './upload-manager.ts';
import { useUploadManager } from './use-uploads.ts';

interface UploadActionsProps {
  upload: Upload;
  onCancelled?: () => void;
}

export function UploadActions({ upload, onCancelled }: UploadActionsProps) {
  const uploads = useUploadManager();
  const [confirming, setConfirming] = useState(false);
  const cancel = useMutation({
    mutationFn: () => uploads.cancel(upload.key).then(onCancelled),
  });

  return (
    <>
      {upload.failure?.retryable && (
        <Button
          onClick={() => {
            uploads.retry(upload.key);
          }}
        >
          <RotateCcw size={16} />
          Tentar de novo
        </Button>
      )}
      <Button
        variant="ghost"
        busy={upload.state === 'cancelling'}
        onClick={() => {
          cancel.reset();
          setConfirming(true);
        }}
      >
        {upload.state !== 'cancelling' && <X size={16} />}
        Cancelar
      </Button>
      {confirming && (
        <ConfirmDialog
          title="Cancelar envio"
          text={`O que já foi enviado de ${upload.video.filename} será descartado.`}
          action="Cancelar envio"
          busy={cancel.isPending}
          error={cancel.error ? 'Não deu para cancelar o envio.' : undefined}
          onConfirm={() => {
            cancel.mutate();
          }}
          onClose={() => {
            setConfirming(false);
          }}
        />
      )}
    </>
  );
}
