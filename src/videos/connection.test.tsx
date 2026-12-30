import { fireEvent, waitFor } from '@testing-library/react';
import { expect, test } from 'bun:test';
import {
  firstPage,
  pageOfVideos,
  signedIn,
  signedOut,
  startFakeApi,
} from '../../test/fake-api.ts';
import { openApp } from '../../test/open-app.tsx';
import { fakeEnvironment } from '../../test/uploads.ts';
import { completed, processing } from '../../test/videos.ts';

const strip = 'Sem conexão. Os vídeos voltam a se atualizar quando ela voltar.';

async function liveApp() {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
  });
  const { events, time, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await view.findByRole('heading', { name: 'cachoeira.mp4' });
  events.current().ready();
  events.current().send('progress', {
    videoId: 'v1',
    percent: 42,
    updatedAt: '2026-12-30T12:00:00.000Z',
  });
  const bar = await view.findByRole('progressbar', {
    name: 'Processando cachoeira.mp4',
  });
  return { api, events, time, view, bar };
}

test('a lost connection shows the strip and stops the bar until it is back', async () => {
  const { events, view, bar } = await liveApp();
  expect(view.queryByText(strip)).toBeNull();
  expect(bar.getAttribute('aria-valuetext')).toBe('42%');

  events.current().drop();

  expect(view.getByText(strip)).toBeDefined();
  expect(bar.getAttribute('aria-valuetext')).toBe('42%, sem conexão');

  events.current().open();

  expect(view.queryByText(strip)).toBeNull();
  expect(bar.getAttribute('aria-valuetext')).toBe('42%');
});

test('the network coming back reconnects at once and brings what was missed', async () => {
  const { api, events, view } = await liveApp();

  fireEvent(window, new Event('offline'));

  expect(view.getByText(strip)).toBeDefined();
  api.change({ [firstPage]: pageOfVideos([completed]) });

  fireEvent(window, new Event('online'));

  expect(events.connections).toHaveLength(2);
  expect(view.getByText(strip)).toBeDefined();
  events.current().ready();
  expect(view.queryByText(strip)).toBeNull();
  await view.findByText(/^1\.312 frames/);
});

test('the network coming back does not wait for the next attempt', async () => {
  const { api, events, time } = await liveApp();
  api.change({ 'GET /me': { status: 502 } });
  events.current().refuse();
  await waitFor(() => {
    expect(time.sleeping()).toEqual([1_000]);
  });

  fireEvent(window, new Event('online'));

  expect(events.connections).toHaveLength(2);
  await time.advance(1_000);
  expect(events.connections).toHaveLength(2);
});

test('an expired session takes the strip away, and the network does not reconnect', async () => {
  const { api, events, view } = await liveApp();
  api.change({ 'GET /me': signedOut });

  events.current().refuse();

  await view.findByText('Sua sessão expirou. Entre de novo.');
  expect(view.queryByText(strip)).toBeNull();
  fireEvent(window, new Event('offline'));
  fireEvent(window, new Event('online'));
  expect(events.connections).toHaveLength(1);
});
