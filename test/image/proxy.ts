import { afterAll, beforeAll, expect, test } from 'bun:test';
import {
  request,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type OutgoingHttpHeaders,
} from 'node:http';
import { startHttpServer } from '../http-server.ts';

const image = process.env.WEB_IMAGE ?? 'scyther-web:local';
const longName = `${'🎬'.repeat(251)}.mp4`;
const signedUrl = `http://s3.local/frames.zip?X-Amz-Security-Token=${'t'.repeat(1500)}&response-content-disposition=${encodeURIComponent(encodeURIComponent(longName))}`;

let api: Awaited<ReturnType<typeof startHttpServer>>;
let container = '';
let port = 0;

beforeAll(async () => {
  api = await startHttpServer((incoming, response) => {
    if (incoming.url === '/videos/1/download') {
      response.writeHead(302, { location: signedUrl });
      response.end();
      return;
    }
    if (incoming.url === '/videos/events') {
      response.writeHead(200, {
        'content-type': 'text/event-stream',
        'x-accel-buffering': 'no',
      });
      response.write('event: ready\ndata: {}\n\n');
      return;
    }
    response.writeHead(200, {
      'content-type': 'application/json',
      'set-cookie': 'scyther_session=abc; HttpOnly; SameSite=Strict; Path=/',
    });
    response.end(
      JSON.stringify({ url: incoming.url, headers: incoming.headers }),
    );
  });

  container = docker(
    'run --rm --detach --read-only --cap-drop ALL --user 101:101',
    '--tmpfs /tmp:mode=1777 --tmpfs /var/cache/nginx:mode=1777',
    '--tmpfs /etc/nginx/conf.d:mode=1777',
    '--add-host api.test:host-gateway --publish 127.0.0.1::8080',
    `--env API_URL=http://api.test:${api.port} ${image}`,
  );
  port = Number(docker(`port ${container} 8080`).split(':').at(-1));
  await untilReady();
});

afterAll(() => {
  if (container) docker(`stop --time 1 ${container}`);
  api.stop();
});

test.each([
  ['/api/auth/login', '/auth/login'],
  ['/api/me', '/me'],
  ['/api/videos', '/videos'],
  [
    '/api/videos?cursor=a%2Fb%3D&status=FAILED',
    '/videos?cursor=a%2Fb%3D&status=FAILED',
  ],
  ['/api/videos/42', '/videos/42'],
])('%s reaches the API as %s', async (path, expected) => {
  const { status, body } = await get(path);

  expect(status).toBe(200);
  expect(received(body).url).toBe(expected);
});

test.each([
  '/api',
  '/api/metrics',
  '/api/ready',
  '/api/docs',
  '/api/meow',
  '/api/videos/../metrics',
  '/api/videos/%2e%2e/metrics',
  '/api/videos/..%2Fmetrics',
])('%s is not public', async (path) => {
  const { status } = await get(path);

  expect(status).toBe(404);
});

test('the session cookie goes both ways', async () => {
  const { headers, body } = await get('/api/me', {
    cookie: 'scyther_session=abc',
  });

  expect(received(body).headers.cookie).toBe('scyther_session=abc');
  expect(headers['set-cookie']).toEqual([
    'scyther_session=abc; HttpOnly; SameSite=Strict; Path=/',
  ]);
});

test('the download redirect survives the longest signed URL', async () => {
  const { status, headers } = await get('/api/videos/1/download');

  expect(status).toBe(302);
  expect(headers.location).toBe(signedUrl);
});

test('events arrive while the connection is still open', async () => {
  const response = await open('/api/videos/events');

  const firstChunk = await new Promise<string>((resolve) => {
    response.once('data', (chunk: Buffer) => {
      resolve(chunk.toString());
    });
  });
  response.destroy();

  expect(firstChunk).toContain('event: ready');
});

test('behind the ingress, the API gets the addresses the ingress sent', async () => {
  const { body } = await get('/api/auth/login', {
    'x-forwarded-for': '203.0.113.7, 198.51.100.4',
  });

  expect(received(body).headers['x-forwarded-for']).toBe(
    '203.0.113.7, 198.51.100.4',
  );
});

test('without an ingress, the API gets the address of the connection', async () => {
  const { body } = await get('/api/auth/login');

  expect(received(body).headers['x-forwarded-for']).toMatch(
    /^\d+\.\d+\.\d+\.\d+$/,
  );
});

test.each(['/', '/login', '/videos/42'])(
  '%s opens the web app',
  async (path) => {
    const { status, body } = await get(path);

    expect(status).toBe(200);
    expect(body).toContain('<div id="root">');
  },
);

function docker(...args: string[]) {
  const command = ['docker', ...args.join(' ').split(' ')];
  const { exitCode, stdout, stderr } = Bun.spawnSync(command);
  if (exitCode !== 0) throw new Error(stderr.toString());
  return stdout.toString().trim();
}

async function untilReady() {
  for (let attempt = 0; attempt < 50; attempt++) {
    const ready = await get('/').catch(() => null);
    if (ready) return;
    await Bun.sleep(100);
  }
  throw new Error(`the image did not start:\n${docker(`logs ${container}`)}`);
}

function open(path: string, headers: OutgoingHttpHeaders = {}) {
  return new Promise<IncomingMessage>((resolve, reject) => {
    request({ host: '127.0.0.1', port, path, headers }, resolve)
      .on('error', reject)
      .end();
  });
}

async function get(path: string, headers?: OutgoingHttpHeaders) {
  const response = await open(path, headers);
  let body = '';
  for await (const chunk of response) body += String(chunk);
  return { status: response.statusCode, headers: response.headers, body };
}

function received(body: string) {
  return JSON.parse(body) as { url: string; headers: IncomingHttpHeaders };
}
