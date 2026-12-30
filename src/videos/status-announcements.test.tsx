import {
  act,
  waitFor,
  within,
  type RenderResult,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  firstPage,
  pageOfVideos,
  signedIn,
  startFakeApi,
} from '../../test/fake-api.ts';
import { loadedApp, openApp } from '../../test/open-app.tsx';
import {
  fakeEnvironment,
  queued,
  startUploadApi,
  videoFile,
} from '../../test/uploads.ts';
import { completed, failed, processing } from '../../test/videos.ts';

const announced = (view: Pick<RenderResult, 'getByRole'>) =>
  [...view.getByRole('status', { name: 'Avisos' }).children].map(
    (message) => message.textContent,
  );

const named = ({ id, filename }: typeof processing) => ({ id, filename });

const listOf = (video: typeof processing) => ({
  'GET /me': signedIn,
  [firstPage]: pageOfVideos([video]),
});

test('a video that changes status is announced by name', async () => {
  const api = await startFakeApi(listOf(processing));
  const { events, view } = await loadedApp();
  expect(announced(view)).toEqual([]);
  api.change(listOf(completed));

  events.current().send('status', completed);

  await waitFor(() => {
    expect(announced(view).at(-1)).toBe('cachoeira.mp4: Concluído');
  });
});

test('a change missed without a connection is announced when it is back', async () => {
  const api = await startFakeApi(listOf(processing));
  const { events, view } = await loadedApp();
  events.current().drop();
  api.change(listOf(completed));

  events.current().ready();

  await waitFor(() => {
    expect(announced(view).at(-1)).toBe('cachoeira.mp4: Concluído');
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
    expect(announced(view).at(-1)).toBe('cachoeira.mp4: Concluído');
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
    expect(announced(view).at(-1)).toBe('aula.mp4: Enviando');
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
  expect(announced(view).at(-1)).toBe('aula.mp4: Enviando');
  confirmation.resolve();
  await waitFor(() => {
    expect(announced(view).at(-1)).toBe('aula.mp4: Na fila');
  });
});

test('changes that arrive together are all announced', async () => {
  const other = { ...processing, id: 'v2', filename: 'aula.mp4' };
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing, other]),
  });
  const { events, view } = await loadedApp();
  api.change({ [firstPage]: { status: 502 } });

  act(() => {
    events.current().send('status', completed);
    events.current().send('status', { ...completed, ...named(other) });
  });

  await waitFor(() => {
    expect(announced(view)).toEqual([
      'cachoeira.mp4: Concluído',
      'aula.mp4: Concluído',
    ]);
  });
});

test('an open dialog announces what happens behind it, and only what is new', async () => {
  const other = { ...processing, id: 'v2', filename: 'aula.mp4' };
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing, other]),
    'GET /videos/v1': { status: 200, body: processing },
  });
  const { events, view } = await loadedApp();
  const broken = { ...failed, ...named(other) };
  api.change({ [firstPage]: pageOfVideos([processing, broken]) });
  events.current().send('status', broken);
  await waitFor(() => {
    expect(announced(view)).toEqual(['aula.mp4: Falhou']);
  });
  await userEvent.click(
    view.getByRole('link', { name: 'Ver detalhes de cachoeira.mp4' }),
  );
  const dialog = within(await view.findByRole('dialog'));
  await dialog.findByText('Processando');
  expect(announced(dialog)).toEqual([]);

  api.change({ [firstPage]: pageOfVideos([processing, other]) });
  events.current().send('status', other);
  events.current().drop();

  await waitFor(() => {
    expect(announced(dialog)).toEqual([
      'Sem conexão. Os vídeos voltam a se atualizar quando ela voltar.',
      'aula.mp4: Processando',
    ]);
  });
  events.current().open();
  expect(announced(dialog).at(-1)).toBe('A conexão voltou.');
});
