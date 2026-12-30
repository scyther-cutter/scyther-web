import { afterEach } from 'bun:test';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { startHttpServer } from './http-server.ts';

interface FakeResponse {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export type Routes = Record<string, FakeResponse>;

export const ana = { id: 'u1', name: 'Ana Souza', email: 'ana@exemplo.com' };

export const apiError = (
  status: number,
  code: string,
  message: string,
  headers?: Record<string, string>,
): FakeResponse => ({ status, body: { error: { code, message } }, headers });

export const signedIn: FakeResponse = { status: 200, body: ana };
export const signedOut = apiError(
  401,
  'UNAUTHORIZED',
  'Sessão inválida ou expirada.',
);

let stop: (() => void) | undefined;

afterEach(() => {
  stop?.();
  stop = undefined;
  window.happyDOM.setURL('http://localhost:5173');
});

export async function startFakeApi(initial: Routes) {
  const routes = { ...initial };
  const requests: { route: string; body: unknown }[] = [];

  const respond = async (
    request: IncomingMessage,
    response: ServerResponse,
  ) => {
    let text = '';
    for await (const chunk of request) text += String(chunk);

    const route = `${request.method} ${request.url?.replace(/^\/api/, '')}`;
    requests.push({ route, body: text ? JSON.parse(text) : undefined });

    const { status, body, headers } = routes[route] ?? { status: 404 };
    response.writeHead(status, {
      'content-type': 'application/json',
      ...headers,
    });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  };

  const server = await startHttpServer((request, response) => {
    void respond(request, response);
  });
  stop = server.stop;
  window.happyDOM.setURL(`http://localhost:${server.port}`);

  return {
    change: (next: Routes) => Object.assign(routes, next),
    stop: server.stop,
    sent: (route: string) =>
      requests.filter((request) => request.route === route),
  };
}
