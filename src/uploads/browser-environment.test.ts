import { afterEach, expect, mock, spyOn, test } from 'bun:test';
import { serve } from '../../test/serve.ts';
import { browserEnvironment } from './browser-environment.ts';
import { TransferError } from './put-part.ts';

const { putPart, clock, preview } = browserEnvironment;

afterEach(() => {
  mock.restore();
});

const transfer = (signal = new AbortController().signal) => ({
  url: '/bucket/part',
  body: new Blob(['1234']),
  onProgress: () => undefined,
  signal,
});

const rejection = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (error: unknown) => error,
  );

test('puts the bytes of the part and gives back its etag', async () => {
  let received = '';
  await serve((request, response) => {
    received = `${request.method} ${request.url} `;
    request.on('data', (chunk) => {
      received += String(chunk);
    });
    request.on('end', () => {
      response.writeHead(200, { etag: '"abc"' }).end();
    });
  });

  expect(await putPart(transfer())).toBe('"abc"');
  expect(received).toBe('PUT /bucket/part 1234');
});

test.each([403, 404, 503, 200])(
  'an answer %i without an etag is a failure',
  async (status) => {
    await serve((_, response) => {
      response.writeHead(status).end();
    });

    const error = await rejection(putPart(transfer()));

    expect(error).toBeInstanceOf(TransferError);
    expect((error as TransferError).status).toBe(status);
  },
);

test('a part whose upload was aborted does not wait for the storage', async () => {
  await serve(() => undefined);
  const controller = new AbortController();
  const running = rejection(putPart(transfer(controller.signal)));

  controller.abort();

  expect(await running).toBeInstanceOf(TransferError);
  expect(await rejection(putPart(transfer(controller.signal)))).toBeInstanceOf(
    TransferError,
  );
});

test('the clock sleeps until the time comes or the wait is aborted', async () => {
  const controller = new AbortController();
  const startedAt = clock.now();
  await clock.sleep(20, controller.signal);
  expect(clock.now() - startedAt).toBeGreaterThanOrEqual(19);

  const long = clock.sleep(60_000, controller.signal);
  controller.abort();
  await long;
  await clock.sleep(60_000, controller.signal);
  expect(clock.now() - startedAt).toBeLessThan(5_000);
});

function decodeAs(properties: Partial<HTMLVideoElement>) {
  const video = document.createElement('video');
  for (const [name, value] of Object.entries(properties)) {
    Object.defineProperty(video, name, { value });
  }
  const canvas = document.createElement('canvas');
  spyOn(canvas, 'toDataURL').mockReturnValue('data:image/jpeg;base64,frame');
  spyOn(document, 'createElement').mockImplementation((tag: string) =>
    tag === 'video' ? video : canvas,
  );
  return { video, canvas };
}

const file = new File(['1234'], 'aula.mp4', { type: 'video/mp4' });

test.each([
  [100, 10],
  [Infinity, 0],
])(
  'the preview of %d s of video is the frame at %d s',
  async (duration, at) => {
    const { video, canvas } = decodeAs({
      duration,
      videoWidth: 1920,
      videoHeight: 1080,
    });
    const image = preview(file);

    video.dispatchEvent(new Event('loadedmetadata'));
    expect(video.currentTime).toBe(at);
    video.dispatchEvent(new Event('seeked'));

    expect(await image).toBe('data:image/jpeg;base64,frame');
    expect([canvas.width, canvas.height]).toEqual([480, 270]);
  },
);

test.each(['error', 'seeked'])(
  'a video the browser cannot draw has no preview (%s)',
  async (event) => {
    const { video } = decodeAs({ videoWidth: 0 });
    const image = preview(file);

    video.dispatchEvent(new Event(event));

    expect(await image).toBeUndefined();
  },
);
