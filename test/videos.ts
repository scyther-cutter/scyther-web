import type { Video } from '../src/videos/video.ts';

export const processing: Video = {
  id: 'v1',
  filename: 'cachoeira.mp4',
  contentType: 'video/mp4',
  sizeBytes: 412 * 1024 * 1024,
  fps: 0.5,
  frameFormat: 'JPEG',
  status: 'PROCESSING',
  createdAt: '2026-12-12T12:00:00.000Z',
};

const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

export const completed: Video = {
  ...processing,
  status: 'COMPLETED',
  expiresAt: daysFromNow(6),
  frameCount: 1312,
  durationSeconds: 312.4,
  zipSizeBytes: 1.5 * 1024 * 1024 * 1024,
};

export const failed: Video = {
  ...processing,
  status: 'FAILED',
  expiresAt: daysFromNow(6),
  error: {
    code: 'INVALID_MEDIA',
    message: 'O arquivo enviado não é um vídeo válido.',
  },
};

export const sizeMismatch: Video = {
  ...failed,
  error: {
    code: 'SIZE_MISMATCH',
    message: 'O arquivo recebido não tem o tamanho informado.',
  },
};
