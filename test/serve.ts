import { afterEach } from 'bun:test';
import type { RequestListener } from 'node:http';
import { startHttpServer } from './http-server.ts';

let stop: (() => void) | undefined;

afterEach(() => {
  stop?.();
  stop = undefined;
  window.happyDOM.setURL('http://localhost:5173');
});

export async function serve(listener: RequestListener) {
  const server = await startHttpServer(listener);
  window.happyDOM.setURL(`http://localhost:${server.port}`);
  stop = server.stop;
  return server.stop;
}
