import { fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  signedIn,
  startFakeApi,
  pageOfVideos,
  firstPage,
} from '../../test/fake-api.ts';
import { openApp } from '../../test/open-app.tsx';
import { completed, failed, processing } from '../../test/videos.ts';

test.each([
  [
    'Envio interrompido',
    'Envio não está nesta aba. Se você fechou a página, mande o arquivo de novo.',
    { ...processing, status: 'PENDING_UPLOAD' },
  ],
  [
    'Na fila',
    'Começa assim que chegar a vez',
    { ...processing, status: 'QUEUED' },
  ],
  ['Processando', '412 MB · 0,5 FPS · JPEG', processing],
  ['Concluído', '1.312 frames · zip de 1,5 GB · expira em 6 dias', completed],
  [
    'Concluído',
    '1 frame · zip de 300 KB · prazo encerrado',
    {
      ...completed,
      frameCount: 1,
      zipSizeBytes: 300 * 1024,
      expiresAt: '2026-12-12T12:00:00.000Z',
    },
  ],
  ['Falhou', 'O arquivo enviado não é um vídeo válido.', failed],
  [
    'Expirado',
    'Os arquivos foram apagados depois de 7 dias.',
    { ...completed, status: 'EXPIRED' },
  ],
  [
    'Envio não concluído',
    'O envio parou no meio. Mande o arquivo de novo.',
    { ...processing, status: 'ABANDONED' },
  ],
])('a video shows as "%s", with "%s"', async (label, summary, video) => {
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([video]),
  });
  const { view } = openApp('/');

  const item = within(await view.findByRole('listitem'));

  expect(item.getByRole('heading', { name: 'cachoeira.mp4' })).toBeDefined();
  expect(item.getByText(label)).toBeDefined();
  expect(item.getByText(summary)).toBeDefined();
  expect(view.queryByText('Enviando')).toBeNull();
});

test('says it is loading and then that there is nothing yet', async () => {
  const answer = Promise.withResolvers<void>();
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: { ...pageOfVideos([]), after: answer.promise },
  });
  const { view } = openApp('/');

  await view.findByRole('status', { name: 'Carregando vídeos' });
  expect(view.queryByText('Nada para cortar ainda')).toBeNull();
  answer.resolve();

  await view.findByRole('heading', { name: 'Nada para cortar ainda' });
  expect(view.queryByRole('status', { name: 'Carregando vídeos' })).toBeNull();
  expect(view.queryByRole('combobox')).toBeNull();
});

test('offers to try again when the list does not load', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: { status: 502 },
  });
  const { view } = openApp('/');

  const alert = await view.findByRole('alert');
  expect(alert.textContent).toContain('Não deu para carregar seus vídeos');

  api.change({ [firstPage]: pageOfVideos([processing]) });
  await userEvent.click(view.getByRole('button', { name: 'Tentar de novo' }));

  await view.findByRole('heading', { name: 'cachoeira.mp4' });
  expect(view.queryByRole('alert')).toBeNull();
});

test('loads the next page of 20 when asked, until the last one', async () => {
  const answer = Promise.withResolvers<void>();
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing], 'next page'),
    'GET /videos?limit=20&cursor=next%20page': {
      ...pageOfVideos([{ ...failed, id: 'v2', filename: 'neve.mov' }]),
      after: answer.promise,
    },
  });
  const { view } = openApp('/');

  await userEvent.click(
    await view.findByRole('button', { name: 'Carregar mais' }),
  );
  const busy = await view.findByRole('button', { name: 'Carregando' });
  expect((busy as HTMLButtonElement).disabled).toBe(true);
  answer.resolve();

  await view.findByRole('heading', { name: 'neve.mov' });
  expect(view.getByRole('heading', { name: 'cachoeira.mp4' })).toBeDefined();
  expect(view.queryByRole('button', { name: 'Carregar mais' })).toBeNull();
});

test('keeps the loaded videos when the next page fails', async () => {
  const secondPage = 'GET /videos?limit=20&cursor=abc';
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing], 'abc'),
    [secondPage]: { status: 502 },
  });
  const { view } = openApp('/');

  await userEvent.click(
    await view.findByRole('button', { name: 'Carregar mais' }),
  );

  expect((await view.findByRole('alert')).textContent).toBe(
    'Não deu para carregar mais vídeos.',
  );
  expect(view.getByRole('heading', { name: 'cachoeira.mp4' })).toBeDefined();

  api.change({
    [secondPage]: pageOfVideos([{ ...failed, id: 'v2', filename: 'neve.mov' }]),
  });
  await userEvent.click(view.getByRole('button', { name: 'Tentar de novo' }));

  await view.findByRole('heading', { name: 'neve.mov' });
  expect(view.queryByRole('alert')).toBeNull();
});

test('filters by status and shows everything again', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing, { ...failed, id: 'v2' }]),
    'GET /videos?limit=20&status=FAILED': pageOfVideos(
      [{ ...failed, filename: 'neve.mov' }],
      'abc',
    ),
    'GET /videos?limit=20&cursor=abc&status=FAILED': pageOfVideos([
      { ...failed, id: 'v3', filename: 'praia.mov' },
    ]),
    'GET /videos?limit=20&status=EXPIRED': pageOfVideos([]),
  });
  const { view } = openApp('/');
  const filter = await view.findByRole('combobox', { name: 'Mostrar' });

  await userEvent.selectOptions(filter, 'Falhou');
  await view.findByRole('heading', { name: 'neve.mov' });
  expect(view.queryByRole('heading', { name: 'cachoeira.mp4' })).toBeNull();
  await userEvent.click(view.getByRole('button', { name: 'Carregar mais' }));
  await view.findByRole('heading', { name: 'praia.mov' });

  await userEvent.selectOptions(filter, 'Expirado');
  await view.findByRole('heading', {
    name: 'Nenhum vídeo com o status “Expirado”',
  });
  expect(view.queryByText('Nada para cortar ainda')).toBeNull();

  await userEvent.click(view.getByRole('button', { name: 'Mostrar todos' }));
  expect(await view.findAllByRole('listitem')).toHaveLength(2);
  expect((filter as HTMLSelectElement).value).toBe('');
});

test('a finished video shows the thumbnail of the server and its duration', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([completed]),
  });
  const { view } = openApp('/');

  const link = await view.findByRole('link', {
    name: 'Ver detalhes de cachoeira.mp4',
  });

  expect(link.querySelector('img')?.getAttribute('src')).toBe(
    '/api/videos/v1/thumbnail',
  );
  expect(within(link).getByText('5:12')).toBeDefined();
});

test('a thumbnail that does not load gives way to the icon', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([completed]),
  });
  const { view } = openApp('/');
  const link = await view.findByRole('link', {
    name: 'Ver detalhes de cachoeira.mp4',
  });

  fireEvent.error(link.querySelector('img')!);

  expect(link.querySelector('img')).toBeNull();
  expect(link.querySelector('svg')).not.toBeNull();
});

test.each(['PENDING_UPLOAD', 'QUEUED', 'PROCESSING', 'FAILED', 'EXPIRED'])(
  'a video in %s shows an icon and asks for no thumbnail',
  async (status) => {
    await startFakeApi({
      'GET /me': signedIn,
      [firstPage]: pageOfVideos([{ ...completed, status }]),
    });
    const { view } = openApp('/');

    const link = await view.findByRole('link', {
      name: 'Ver detalhes de cachoeira.mp4',
    });

    expect(link.querySelector('img')).toBeNull();
    expect(link.querySelector('svg')).not.toBeNull();
  },
);

test('without a network it says so, and loads by itself when it is back', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([processing], 'abc'),
    'GET /videos?limit=20&status=FAILED': { status: 502 },
  });
  const { view } = openApp('/');
  const filter = await view.findByRole('combobox', { name: 'Mostrar' });

  fireEvent(window, new Event('offline'));
  await userEvent.selectOptions(filter, 'Falhou');
  await view.findByRole('button', { name: 'Tentar de novo' });

  api.change({ 'GET /videos?limit=20&status=FAILED': pageOfVideos([failed]) });
  fireEvent(window, new Event('online'));

  await view.findByText('O arquivo enviado não é um vídeo válido.');
});
