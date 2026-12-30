import {
  act,
  fireEvent,
  waitFor,
  within,
  type RenderResult,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  firstPage,
  loggedIn,
  pageOfVideos,
  signedIn,
  signedOut,
  startFakeApi,
} from '../../test/fake-api.ts';
import { openApp } from '../../test/open-app.tsx';
import {
  fakeEnvironment,
  queued,
  startUploadApi,
  videoFile,
} from '../../test/uploads.ts';
import { completed, processing } from '../../test/videos.ts';

const progressOf = (videoId: string, percent: number) => ({
  videoId,
  percent,
  updatedAt: '2026-12-30T12:00:00.000Z',
});

const processingBar = { name: 'Processando cachoeira.mp4' };

const percentOf = (view: Pick<RenderResult, 'queryByRole'>) =>
  view.queryByRole('progressbar', processingBar)?.getAttribute('aria-valuenow');

const loadedApp = async (path = '/') => {
  const { events, time, environment } = fakeEnvironment();
  const { view, href } = openApp(path, environment);
  await view.findAllByRole('heading', { name: 'cachoeira.mp4' });
  return { events, time, view, href };
};

async function signOut(view: RenderResult) {
  await userEvent.click(
    view.getByRole('button', { name: 'Conta de Ana Souza' }),
  );
  await userEvent.click(view.getByRole('button', { name: 'Sair' }));
  await view.findByRole('heading', { level: 1, name: 'Entrar' });
}

test('the progress moves the bar without asking the API again', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
  });
  const { events, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  const row = within(await view.findByRole('listitem'));
  expect(row.queryByRole('progressbar')).toBeNull();
  const requests = api.routes().length;

  events.current().open();
  events.current().send('progress', progressOf('v1', 42));

  expect(events.current().url).toBe('/api/videos/events');
  await waitFor(() => {
    expect(percentOf(view)).toBe('42');
  });
  events.current().send('progress', progressOf('v1', 43));
  await waitFor(() => {
    expect(percentOf(view)).toBe('43');
  });
  expect(api.routes()).toHaveLength(requests);
});

test('a new status changes the video right away and then reloads the list', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
  });
  const { events, view } = await loadedApp();
  const reload = Promise.withResolvers<void>();
  api.change({
    [firstPage]: {
      ...pageOfVideos([{ ...completed, frameCount: 1313 }]),
      after: reload.promise,
    },
  });

  events.current().send('status', completed);

  await view.findByText(/^1\.312 frames/);
  expect(view.getByText('Concluído', { selector: 'span' })).toBeDefined();
  reload.resolve();
  await view.findByText(/^1\.313 frames/);
});

test('a video that no longer matches the filter leaves the list', async () => {
  const processingPage = 'GET /videos?limit=20&status=PROCESSING';
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
    [processingPage]: pageOfVideos([processing]),
  });
  const { events, view } = await loadedApp();
  await userEvent.selectOptions(view.getByRole('combobox'), 'Processando');
  await waitFor(() => {
    expect(api.sent(processingPage)).toHaveLength(1);
  });
  await view.findByRole('heading', { name: 'cachoeira.mp4' });
  api.change({
    [processingPage]: {
      ...pageOfVideos([]),
      after: new Promise(() => undefined),
    },
  });

  events.current().send('status', completed);

  await view.findByRole('heading', {
    name: 'Nenhum vídeo com o status “Processando”',
  });
});

test('the open details follow the status', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
    'GET /videos/v1': { status: 200, body: processing },
  });
  const { events, view } = await loadedApp('/videos/v1');
  const dialog = within(await view.findByRole('dialog'));
  await dialog.findByText('Processando');
  api.change({ 'GET /videos/v1': { status: 502 } });

  events.current().send('status', completed);

  await dialog.findByText('Concluído');
});

test('a burst of status changes reloads the list once a second', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
  });
  const { events, time } = await loadedApp();
  const listed = api.sent(firstPage).length;

  events.current().send('status', { ...processing, id: 'v2' });
  events.current().send('status', { ...processing, id: 'v3' });
  events.current().send('status', { ...processing, id: 'v4' });

  await waitFor(() => {
    expect(api.sent(firstPage)).toHaveLength(listed + 1);
  });
  await time.advance(999);
  expect(api.sent(firstPage)).toHaveLength(listed + 1);
  await time.advance(1);
  await waitFor(() => {
    expect(api.sent(firstPage)).toHaveLength(listed + 2);
  });
  await time.advance(1_000);
  expect(time.sleeping()).toEqual([]);
  expect(api.sent(firstPage)).toHaveLength(listed + 2);
});

test('an answer older than the last status does not undo it', async () => {
  const older = Promise.withResolvers<void>();
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([{ ...processing, status: 'QUEUED' }]),
  });
  const { events, view } = await loadedApp();
  const listed = api.sent(firstPage).length;
  api.change({
    [firstPage]: {
      ...pageOfVideos([{ ...processing, status: 'QUEUED' }]),
      after: older.promise,
    },
  });
  events.current().send('status', { ...processing, status: 'QUEUED' });
  await waitFor(() => {
    expect(api.sent(firstPage)).toHaveLength(listed + 1);
  });

  events.current().send('status', processing);
  older.resolve();
  await act(() => Bun.sleep(50));

  expect(view.getByText('Processando', { selector: 'span' })).toBeDefined();
});

test('a status change does not lose the next page that was asked for', async () => {
  const answer = Promise.withResolvers<void>();
  const secondPage = 'GET /videos?limit=20&cursor=abc';
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing], 'abc'),
    [secondPage]: {
      ...pageOfVideos([{ ...completed, id: 'v2', filename: 'neve.mov' }]),
      after: answer.promise,
    },
  });
  const { events, view } = await loadedApp();
  await userEvent.click(view.getByRole('button', { name: 'Carregar mais' }));
  await waitFor(() => {
    expect(api.sent(secondPage)).toHaveLength(1);
  });

  events.current().send('status', processing);
  answer.resolve();

  await view.findByRole('heading', { name: 'neve.mov' });
});

test('every ready asks for the list again', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
  });
  const { events, view } = await loadedApp();

  api.change({ [firstPage]: pageOfVideos([completed]) });
  events.current().ready();
  await view.findByText(/^1\.312 frames/);

  api.change({ [firstPage]: pageOfVideos([processing]) });
  events.current().ready();
  await view.findByText('412 MB · 0,5 FPS · JPEG');
});

test('a ready during the first load does not settle for its answer', async () => {
  const slow = Promise.withResolvers<void>();
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: { ...pageOfVideos([processing]), after: slow.promise },
  });
  const { events, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await waitFor(() => {
    expect(api.sent(firstPage)).toHaveLength(1);
  });

  api.change({ [firstPage]: pageOfVideos([completed]) });
  events.current().ready();
  slow.resolve();

  await view.findByText(/^1\.312 frames/);
});

test('the progress of a video that is not being processed is ignored', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([{ ...processing, status: 'QUEUED' }]),
  });
  const { events, view } = await loadedApp();
  api.change({ [firstPage]: { status: 502 } });

  events.current().send('progress', progressOf('v1', 80));
  events.current().send('status', processing);

  await view.findByText('Processando', { selector: 'span' });
  await act(() => Bun.sleep(20));
  expect(percentOf(view)).toBeUndefined();
});

test('the progress sent right after ready shows even while the list reloads', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([{ ...processing, status: 'QUEUED' }]),
  });
  const { events, view } = await loadedApp();
  api.change({ [firstPage]: pageOfVideos([processing]) });

  events.current().ready();
  await act(() => Bun.sleep(0));
  events.current().send('progress', progressOf('v1', 35));

  await waitFor(() => {
    expect(percentOf(view)).toBe('35');
  });
});

test.each([
  ['/', 'listitem'],
  ['/videos/v1', 'dialog'],
])(
  'on %s, a reprocessed video starts without the previous progress',
  async (path, place) => {
    const answer = (video: unknown) => ({
      [firstPage]: pageOfVideos([video]),
      'GET /videos/v1': { status: 200, body: video },
    });
    const api = await startFakeApi({
      'GET /me': signedIn,
      ...answer({
        ...processing,
        progress: { percent: 70, updatedAt: '2026-12-30T11:59:00.000Z' },
      }),
    });
    const { events, view } = await loadedApp(path);
    const shown = within(await view.findByRole(place));
    await shown.findByText('Processando');
    events.current().send('progress', progressOf('v1', 80));
    await waitFor(() => {
      expect(percentOf(shown)).toBe('80');
    });

    api.change({
      [firstPage]: { status: 502 },
      'GET /videos/v1': { status: 502 },
    });
    events.current().send('status', completed);
    events.current().send('status', { ...processing, status: 'QUEUED' });
    events.current().send('status', processing);

    await waitFor(() => {
      expect(percentOf(shown)).toBeUndefined();
    });
    events.current().send('progress', progressOf('v1', 5));
    await waitFor(() => {
      expect(percentOf(shown)).toBe('5');
    });
  },
);

test('a video reprocessed while disconnected starts without the previous progress', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
  });
  const { events, view } = await loadedApp();
  events.current().ready();
  events.current().send('progress', progressOf('v1', 80));
  await waitFor(() => {
    expect(percentOf(view)).toBe('80');
  });

  events.current().drop();
  expect(percentOf(view)).toBe('80');
  events.current().ready();

  await waitFor(() => {
    expect(percentOf(view)).toBeUndefined();
  });
});

test('the cut of the thumbnail follows the progress', async () => {
  const video = {
    ...processing,
    id: 'cachoeira-mp4',
    filename: 'cachoeira.mp4',
  };
  const api = await startUploadApi({
    'POST /videos/cachoeira-mp4/complete': queued('cachoeira.mp4'),
  });
  const { events, transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  fireEvent.drop(await view.findByRole('region', { name: 'Enviar vídeos' }), {
    dataTransfer: { files: [videoFile('cachoeira.mp4', '1234')] },
  });
  await waitFor(() => {
    expect(transport.running()).toHaveLength(1);
  });
  api.change({ [firstPage]: pageOfVideos([video]) });
  transport.put('cachoeira.mp4/1').finish();
  await view.findByText('Processando', { selector: 'span' });
  const cut = () =>
    view
      .getByRole('link', { name: 'Ver detalhes de cachoeira.mp4' })
      .querySelectorAll('img')[1]?.style.clipPath;
  expect(cut()).toBeUndefined();

  events.current().send('progress', progressOf('cachoeira-mp4', 50));

  await waitFor(() => {
    expect(cut()).toBe('polygon(0% 0%, 60% 0%, 40% 100%, 0% 100%)');
  });
});

test('a refused connection is opened again, waiting longer each time', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
  });
  const { events, time } = await loadedApp();
  api.change({ 'GET /me': { status: 502 } });

  for (const wait of [1, 2, 4, 8, 16, 30, 30]) {
    const opened = events.connections.length;
    events.current().refuse();
    await waitFor(() => {
      expect(time.sleeping()).toEqual([wait * 1_000]);
    });
    await time.advance(wait * 1_000 - 1);
    expect(events.connections).toHaveLength(opened);
    await time.advance(1);
    expect(events.connections).toHaveLength(opened + 1);
  }

  events.current().open();
  events.current().refuse();
  await waitFor(() => {
    expect(time.sleeping()).toEqual([1_000]);
  });
});

test('a connection that comes back brings the changes missed meanwhile', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
  });
  const { events, time, view } = await loadedApp();
  events.current().refuse();
  await waitFor(() => {
    expect(time.sleeping()).toEqual([1_000]);
  });
  await time.advance(1_000);
  api.change({ [firstPage]: pageOfVideos([completed]) });

  events.current().ready();

  await view.findByText(/^1\.312 frames/);
});

test('a network drop is left to the browser, which reconnects by itself', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
  });
  const { events, time } = await loadedApp();
  events.current().ready();

  events.current().drop();
  await act(() => Bun.sleep(20));

  expect(time.sleeping()).toEqual([]);
  expect(events.connections).toHaveLength(1);
  expect(api.sent('GET /me')).toHaveLength(1);
});

test('a connection refused because the session expired shows the login', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
    'POST /auth/login': loggedIn,
  });
  const { events, time, view } = await loadedApp();
  api.change({ 'GET /me': signedOut });

  events.current().refuse();

  await view.findByText('Sua sessão expirou. Entre de novo.');
  expect(time.sleeping()).toEqual([]);
  expect(events.connections).toHaveLength(1);

  api.change({ 'GET /me': signedIn });
  await userEvent.type(
    view.getByRole('textbox', { name: 'E-mail' }),
    'ana@exemplo.com',
  );
  await userEvent.type(view.getByLabelText('Senha'), 'uma-senha');
  await userEvent.click(view.getByRole('button', { name: 'Entrar' }));

  await view.findByRole('heading', { name: 'cachoeira.mp4' });
  expect(events.connections).toHaveLength(2);
});

test('signing out closes the connection', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
    'POST /auth/logout': { status: 204 },
  });
  const { events, view } = await loadedApp();
  const connection = events.current();
  connection.ready();

  await signOut(view);

  expect(connection.readyState).toBe(connection.CLOSED);
  expect(events.connections).toHaveLength(1);
});

test('signing out while waiting to reconnect gives up on it', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing]),
    'POST /auth/logout': { status: 204 },
  });
  const { events, time, view } = await loadedApp();
  events.current().refuse();
  await waitFor(() => {
    expect(time.sleeping()).toEqual([1_000]);
  });
  await signOut(view);

  await time.advance(1_000);

  expect(events.connections).toHaveLength(1);
});

test('without a session there is no connection', async () => {
  await startFakeApi({ 'GET /me': signedOut });
  const { events, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);

  await view.findByRole('heading', { level: 1, name: 'Entrar' });

  expect(events.connections).toEqual([]);
});
