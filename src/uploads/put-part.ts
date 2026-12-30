export interface PartTransfer {
  url: string;
  body: Blob;
  onProgress: (loaded: number) => void;
  signal: AbortSignal;
}

export type PutPart = (transfer: PartTransfer) => Promise<string>;

export class TransferError extends Error {
  override readonly name = 'TransferError';

  constructor(readonly status = 0) {
    super(`The storage answered ${status}`);
  }
}

export const putPart: PutPart = ({ url, body, onProgress, signal }) =>
  new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new TransferError());
      return;
    }

    const request = new XMLHttpRequest();
    const abort = () => {
      request.abort();
    };
    signal.addEventListener('abort', abort);

    request.upload.addEventListener('progress', (event) => {
      onProgress(event.loaded);
    });
    request.addEventListener('loadend', () => {
      signal.removeEventListener('abort', abort);
      const etag = request.getResponseHeader('ETag');
      if (request.status === 200 && etag) resolve(etag);
      else reject(new TransferError(request.status));
    });
    request.open('PUT', url);
    request.send(body);
  });
