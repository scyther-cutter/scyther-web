import { waitFor, within, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  firstPage,
  pageOfVideos,
  signedIn,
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

const announced = (view: RenderResult) =>
  view.getByRole('status', { name: 'Mudanças de status' }).textContent;

const listOf = (video: typeof processing) => ({
  'GET /me': signedIn,
  [firstPage]: pageOfVideos([video]),
});

async function loadedApp(path = '/') {
  const { events, transport, environment } = fakeEnvironment();
  const { view } = openApp(path, environment);
  await view.findAllByRole('heading', { name: 'cachoeira.mp4' });
  return { events, transport, view };
}

test('a video that changes status is announced by name', async () => {
  const api = await startFakeApi(listOf(processing));
  const { events, view } = await loadedApp();
  expect(announced(view)).toBe('');
  api.change(listOf(completed));

  events.current().send('status', completed);

  await waitFor(() => {
    expect(announced(view)).toBe('cachoeira.mp4: Concluído');
  });
});

test('a change missed without a connection is announced when it is back', async () => {
  const api = await startFakeApi(listOf(processing));
  const { events, view } = await loadedApp();
  events.current().drop();
  api.change(listOf(completed));

  events.current().ready();

  await waitFor(() => {
    expect(announced(view)).toBe('cachoeira.mp4: Concluído');
  });
});

test('a video that leaves the filtered list is still announced', async () => {
  const processingPage = 'GET /videos?limit=20&status=PROCESSING';
  const api = await startFakeApi({
    ...listOf(processing),
    [processingPage]: pageOfVideos([processing]),
  });
  const { events, view } = await loadedApp();
  await userEvent.selectOptions(view.getByRole('combobox'), 'Processando');
  await waitFor(() => {
    expect(api.sent(processingPage)).toHaveLength(1);
  });
  await view.findByRole('heading', { name: 'cachoeira.mp4' });
  api.change({ [processingPage]: pageOfVideos([]) });

  events.current().send('status', completed);

  await waitFor(() => {
    expect(announced(view)).toBe('cachoeira.mp4: Concluído');
  });
});

test('an upload is announced from start to queue', async () => {
  const confirmation = Promise.withResolvers<void>();
  const api = await startUploadApi({
    'POST /videos/aula-mp4/complete': {
      ...queued('aula.mp4'),
      after: confirmation.promise,
    },
  });
  const { events, transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await view.findByRole('heading', { name: 'Nada para cortar ainda' });

  await userEvent.upload(
    view.getByLabelText('Arquivos de vídeo'),
    videoFile('aula.mp4'),
  );

  await waitFor(() => {
    expect(announced(view)).toBe('aula.mp4: Enviando');
  });
  await waitFor(() => {
    expect(transport.running()).toHaveLength(2);
  });
  transport.put('aula.mp4/1').finish();
  transport.put('aula.mp4/2').finish();
  await waitFor(() => {
    expect(api.sent('POST /videos/aula-mp4/complete')).toHaveLength(1);
  });
  events.current().send('status', queued('aula.mp4').body);
  expect(announced(view)).toBe('aula.mp4: Enviando');
  confirmation.resolve();
  await waitFor(() => {
    expect(announced(view)).toBe('aula.mp4: Na fila');
  });
});

test('the open details announce their own status', async () => {
  const api = await startFakeApi({
    ...listOf(processing),
    'GET /videos/v1': { status: 200, body: processing },
  });
  const { events, view } = await loadedApp('/videos/v1');
  const dialog = within(await view.findByRole('dialog'));
  await dialog.findByText('Processando');
  api.change({ 'GET /videos/v1': { status: 200, body: completed } });

  events.current().send('status', completed);

  await waitFor(() => {
    expect(dialog.getByRole('status').textContent).toBe('Concluído');
  });
});
