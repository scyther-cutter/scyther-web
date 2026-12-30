import { onTestFinished } from 'bun:test';
import type { RequestListener } from 'node:http';
import { startHttpServer } from './http-server.ts';

export async function serve(listener: RequestListener) {
  const server = await startHttpServer(listener);
  window.happyDOM.setURL(`http://localhost:${server.port}`);
  onTestFinished(() => {
    server.stop();
    window.happyDOM.setURL('http://localhost:5173');
  });
  return server.stop;
}
