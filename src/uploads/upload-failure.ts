import { ApiError } from '../api/api-error.ts';
import { TransferError } from './put-part.ts';

export interface UploadFailure {
  retryable: boolean;
  message: string;
}

export const interrupted: UploadFailure = {
  retryable: true,
  message: 'O envio parou no meio. Tente de novo para continuar.',
};

export const isUnauthorized = (error: unknown) =>
  error instanceof ApiError && error.status === 401;

export const isPermanent = (error: unknown) =>
  error instanceof ApiError
    ? error.status >= 400 && error.status < 500 && error.status !== 429
    : isUploadGone(error);

const isUploadGone = (error: unknown) =>
  error instanceof TransferError && error.status === 404;

export function failureOf(error: unknown): UploadFailure {
  if (!isPermanent(error)) return interrupted;
  return {
    retryable: false,
    message:
      error instanceof ApiError
        ? error.message
        : 'O prazo deste envio acabou. Envie o vídeo de novo.',
  };
}
