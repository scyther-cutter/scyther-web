import { preview } from './preview.ts';
import { putPart } from './put-part.ts';
import type { UploadEnvironment } from './upload-manager.ts';

export const browserEnvironment: UploadEnvironment = {
  putPart,
  clock: {
    now: Date.now,
    sleep: (milliseconds, signal) =>
      new Promise((resolve) => {
        if (signal.aborted) {
          resolve();
          return;
        }
        const timer = setTimeout(resolve, milliseconds);
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          resolve();
        });
      }),
  },
  preview,
};
