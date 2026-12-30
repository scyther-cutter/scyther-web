import { afterEach, expect, test } from 'bun:test';
import type { RequestListener } from 'node:http';
import { startHttpServer } from '../../test/http-server.ts';
import { ApiError } from './api-error.ts';
import { api } from './client.ts';

let stop: (() => void) | undefined;

afterEach(() => {
  stop?.();
  stop = undefined;
  window.happyDOM.setURL('http://localhost:5173');
});

async function serve(listener: RequestListener) {
  const server = await startHttpServer(listener);
  stop = server.stop;
  window.happyDOM.setURL(`http://localhost:${server.port}`);
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected the request to fail');
}

test('calls the API under the /api prefix', async () => {
  await serve((request, response) => {
    response.setHeader('content-type', 'application/json');
    response.end(
      JSON.stringify({ id: '1', name: request.url, email: 'ana@exemplo.com' }),
    );
  });

  const { data } = await api.GET('/me');

  expect(data?.name).toBe('/api/me');
});

test('exposes the code and the message of an API error', async () => {
  await serve((_, response) => {
    response.writeHead(409, { 'content-type': 'application/json' });
    response.end(
      JSON.stringify({
        error: { code: 'EMAIL_TAKEN', message: 'Este e-mail já está em uso.' },
      }),
    );
  });

  const error = await rejection(
    api.POST('/auth/register', {
      body: { name: 'Ana', email: 'ana@exemplo.com', password: 'uma-senha' },
    }),
  );

  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status: 409,
    code: 'EMAIL_TAKEN',
    message: 'Este e-mail já está em uso.',
  });
});

test('gives a readable error when the answer does not come from the API', async () => {
  await serve((_, response) => {
    response.writeHead(502, { 'content-type': 'text/html' });
    response.end('<h1>502 Bad Gateway</h1>');
  });

  expect(await rejection(api.GET('/me'))).toMatchObject({
    status: 502,
    code: 'UNAVAILABLE',
    message: 'Não foi possível falar com o servidor. Tente de novo.',
  });
});

test('gives a readable error when there is no connection', async () => {
  await serve(() => {});
  stop?.();

  expect(await rejection(api.GET('/me'))).toMatchObject({
    status: 0,
    code: 'UNAVAILABLE',
    message: 'Não foi possível falar com o servidor. Tente de novo.',
  });
});

test('lets a cancelled request be recognized as cancelled', async () => {
  const controller = new AbortController();
  await serve(() => controller.abort());

  const error = await rejection(api.GET('/me', { signal: controller.signal }));

  expect(error).toMatchObject({ name: 'AbortError' });
});
