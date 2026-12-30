import { waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  apiError,
  signedIn,
  startFakeApi,
  pageOfVideos,
  firstPage,
} from '../../test/fake-api.ts';
import { openApp } from '../../test/open-app.tsx';
import { completed, failed, processing } from '../../test/videos.ts';

const detail = (video: unknown) => ({ status: 200, body: video });

const facts = (dialog: HTMLElement) =>
  Object.fromEntries(
    within(dialog)
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  );

test('opens a video that is not on the loaded pages', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    'GET /videos/v9': detail({
      ...completed,
      id: 'v9',
      filename: 'neve.mov',
      expiresAt: '2026-12-19T15:30:00.000Z',
    }),
  });
  const { view } = openApp('/videos/v9');

  const dialog = await view.findByRole('dialog', { name: 'neve.mov' });

  expect(view.getByText('Seus vídeos')).toBeDefined();
  expect(within(dialog).getByText('Concluído')).toBeDefined();
  expect(dialog.querySelector('img')?.getAttribute('src')).toBe(
    '/api/videos/v9/thumbnail',
  );
  expect(facts(dialog)).toEqual({
    'Enviado em': '12 de dez., 12:00',
    Tamanho: '412 MB',
    Extração: '0,5 FPS em JPEG',
    Duração: '5:12',
    Frames: '1.312',
    Zip: '1,5 GB',
    'Disponível até': '19 de dez., 15:30',
  });
});

test('opens from the list, and closing goes back to it', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([failed]),
    'GET /videos/v1': detail(failed),
  });
  const { view, href } = openApp('/');

  await userEvent.click(
    await view.findByRole('link', { name: 'Ver detalhes de cachoeira.mp4' }),
  );
  const dialog = await view.findByRole('dialog', { name: 'cachoeira.mp4' });
  expect(href()).toBe('/videos/v1');
  expect(within(dialog).getByText('Falhou')).toBeDefined();
  expect(
    within(dialog).getByText('O arquivo enviado não é um vídeo válido.'),
  ).toBeDefined();

  await userEvent.click(view.getByRole('button', { name: 'Fechar' }));

  await waitFor(() => {
    expect(href()).toBe('/');
  });
  expect(view.getByRole('heading', { name: 'cachoeira.mp4' })).toBeDefined();
});

test('opening and closing a video keeps the place in the list', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([failed]),
    'GET /videos/v1': detail(failed),
  });
  const { view, href } = openApp('/');
  const link = await view.findByRole('link', {
    name: 'Ver detalhes de cachoeira.mp4',
  });
  window.scrollTo(0, 500);

  await userEvent.click(link);
  await view.findByRole('dialog', { name: 'cachoeira.mp4' });
  expect(window.scrollY).toBe(500);

  await userEvent.click(view.getByRole('button', { name: 'Fechar' }));
  await waitFor(() => {
    expect(href()).toBe('/');
  });
  expect(window.scrollY).toBe(500);
});

test('shows how far the processing went', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    'GET /videos/v1': detail({
      ...processing,
      progress: { percent: 68, updatedAt: '2026-12-12T12:01:00.000Z' },
    }),
  });
  const { view } = openApp('/videos/v1');

  const bar = await view.findByRole('progressbar', {
    name: 'Processando cachoeira.mp4',
  });

  expect(bar.getAttribute('aria-valuenow')).toBe('68');
});

test.each([
  ['unknown', apiError(404, 'VIDEO_NOT_FOUND', 'Vídeo não encontrado.')],
  [
    'malformed',
    apiError(422, 'VALIDATION_ERROR', 'Os dados enviados são inválidos.'),
  ],
])('an %s address says the video was not found', async (_, response) => {
  await startFakeApi({ 'GET /me': signedIn, 'GET /videos/v1': response });
  const { view, href } = openApp('/videos/v1');

  await view.findByRole('dialog', { name: 'Vídeo não encontrado' });
  await userEvent.click(view.getByRole('button', { name: 'Voltar ao painel' }));

  await waitFor(() => {
    expect(href()).toBe('/');
  });
  expect(view.queryByRole('dialog')).toBeNull();
});

test('offers to try again when the video does not load', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    'GET /videos/v1': { status: 502 },
  });
  const { view } = openApp('/videos/v1');

  const dialog = await view.findByRole('dialog', { name: 'Detalhes do vídeo' });
  expect((await within(dialog).findByRole('alert')).textContent).toBe(
    'Não foi possível falar com o servidor. Tente de novo.',
  );

  api.change({ 'GET /videos/v1': detail(processing) });
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Tentar de novo' }),
  );

  await view.findByRole('dialog', { name: 'cachoeira.mp4' });
});
