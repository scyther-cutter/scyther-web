import type { ComponentProps } from 'react';
import { Badge } from '../ui/badge.tsx';
import { Progress } from '../ui/progress.tsx';
import { sourceSummary } from '../videos/video.ts';
import type { Upload, UploadState } from './upload-manager.ts';

export const uploadLabels: Record<UploadState, string> = {
  waiting: 'Aguardando envio',
  sending: 'Enviando',
  paused: 'Pausado até a conexão voltar',
  failed: 'Falha no envio',
  cancelling: 'Cancelando',
};

const tones: Record<UploadState, ComponentProps<typeof Badge>['tone']> = {
  waiting: 'neutral',
  sending: 'neutral',
  paused: 'warn',
  failed: 'danger',
  cancelling: 'muted',
};

export function UploadStatus({ upload }: { upload: Upload }) {
  const { state, failure, video } = upload;

  return (
    <>
      <Badge tone={tones[state]}>{uploadLabels[state]}</Badge>
      <span
        className={`tabular-nums ${failure ? 'text-danger' : 'text-muted'}`}
      >
        {failure?.message ?? sourceSummary(video)}
      </span>
    </>
  );
}

export function UploadProgress({ upload }: { upload: Upload }) {
  const { state, percent, video } = upload;
  if (state !== 'sending' && state !== 'paused') return null;

  return (
    <div className="mt-2.5">
      <Progress
        label={`Enviando ${video.filename}`}
        value={percent}
        disconnected={state === 'paused'}
      />
    </div>
  );
}
