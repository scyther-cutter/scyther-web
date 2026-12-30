import type { operations } from '../api/schema.d.ts';
import { counted, decimal, expiresIn, fileSize } from './format.ts';

export type Video =
  operations['getVideos']['responses'][200]['content']['application/json']['items'][number];

export type VideoDetail =
  operations['getVideosById']['responses'][200]['content']['application/json'];

export type Progress = NonNullable<VideoDetail['progress']>;

export interface ProgressEvent extends Progress {
  videoId: string;
}

export type VideoStatus = Video['status'];

export type FrameFormat = Video['frameFormat'];

export interface Extraction {
  fps: number;
  frameFormat: FrameFormat;
}

export const statusLabels: Record<VideoStatus, string> = {
  PENDING_UPLOAD: 'Envio interrompido',
  QUEUED: 'Na fila',
  PROCESSING: 'Processando',
  COMPLETED: 'Concluído',
  FAILED: 'Falhou',
  EXPIRED: 'Expirado',
  ABANDONED: 'Envio não concluído',
};

export function statusMessage({ status, error }: Video) {
  switch (status) {
    case 'PENDING_UPLOAD':
      return 'Envio não está nesta aba. Se você fechou a página, mande o arquivo de novo.';
    case 'QUEUED':
      return 'Começa assim que chegar a vez';
    case 'FAILED':
      return error?.message;
    case 'EXPIRED':
      return 'Os arquivos foram apagados depois de 7 dias.';
    case 'ABANDONED':
      return 'O envio parou no meio. Mande o arquivo de novo.';
    case 'PROCESSING':
    case 'COMPLETED':
      return undefined;
  }
}

export function availableActions({ status, error, expiresAt }: Video) {
  const expired = !!expiresAt && Date.parse(expiresAt) <= Date.now();
  const finished = status === 'COMPLETED' || status === 'FAILED';
  const sourceKept = error?.code !== 'SIZE_MISMATCH';
  return {
    download: status === 'COMPLETED' && !expired,
    reprocess: finished && sourceKept && !expired,
    delete: status !== 'QUEUED' && status !== 'PROCESSING',
  };
}

export type AvailableActions = ReturnType<typeof availableActions>;

export function videoSummary(video: Video) {
  return (
    statusMessage(video) ??
    (video.status === 'COMPLETED' ? resultSummary(video) : sourceSummary(video))
  );
}

export const sourceSummary = ({ sizeBytes, fps, frameFormat }: Video) =>
  `${fileSize(sizeBytes)} · ${decimal(fps)} FPS · ${frameFormat}`;

function resultSummary({ frameCount, zipSizeBytes, expiresAt }: Video) {
  return [
    frameCount !== undefined && counted(frameCount, 'frame'),
    zipSizeBytes !== undefined && `zip de ${fileSize(zipSizeBytes)}`,
    expiresAt && expiresIn(expiresAt),
  ]
    .filter(Boolean)
    .join(' · ');
}
