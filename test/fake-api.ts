import type { IncomingMessage, ServerResponse } from 'node:http';
import { serve } from './serve.ts';

interface FakeResponse {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
  after?: Promise<void>;
}

type Route = FakeResponse | ((body: unknown) => FakeResponse);

type Routes = Record<string, Route>;

export const ana = { id: 'u1', name: 'Ana Souza', email: 'ana@exemplo.com' };

export const apiError = (
  status: number,
  code: string,
  message: string,
  headers?: Record<string, string>,
): FakeResponse => ({ status, body: { error: { code, message } }, headers });

export const loggedIn: FakeResponse = {
  status: 200,
  body: { token: 'jwt', expiresAt: '2026-12-29T13:00:00.000Z' },
};
export const signedIn: FakeResponse = { status: 200, body: ana };
export const signedOut = apiError(
  401,
  'UNAUTHORIZED',
  'Sessão inválida ou expirada.',
);

export const firstPage = 'GET /videos?limit=20';

export const pageOfVideos = (
  items: unknown[],
  nextCursor: string | null = null,
): FakeResponse => ({ status: 200, body: { items, nextCursor } });

export async function startFakeApi(initial: Routes) {
  const routes: Routes = { [firstPage]: pageOfVideos([]), ...initial };
  const requests: { route: string; body: unknown }[] = [];

  const respond = async (
    request: IncomingMessage,
    response: ServerResponse,
  ) => {
    let text = '';
    for await (const chunk of request) text += String(chunk);

    const route = `${request.method} ${request.url?.replace(/^\/api/, '')}`;
    const sentBody: unknown = text ? JSON.parse(text) : undefined;
    requests.push({ route, body: sentBody });

    const answer = routes[route] ?? { status: 404 };
    const { status, body, headers, after } =
      typeof answer === 'function' ? answer(sentBody) : answer;
    await after;
    response.writeHead(status, {
      'content-type': 'application/json',
      ...headers,
    });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  };

  await serve((request, response) => {
    void respond(request, response);
  });

  return {
    change: (next: Routes) => Object.assign(routes, next),
    sent: (route: string) =>
      requests.filter((request) => request.route === route),
    routes: () => requests.map((request) => request.route),
  };
}
