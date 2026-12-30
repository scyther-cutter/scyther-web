import { waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  firstPage,
  pageOfVideos,
  signedIn,
  startFakeApi,
} from '../test/fake-api.ts';
import { openApp } from '../test/open-app.tsx';
import { fakeEnvironment, startUploadApi, videoFile } from '../test/uploads.ts';
import { completed } from '../test/videos.ts';

const focused = () => document.activeElement;

async function completedApp() {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([completed]),
    'GET /videos/v1': { status: 200, body: completed },
    'DELETE /videos/v1': { status: 204 },
  });
  const { view, href } = openApp('/');
  await view.findByRole('heading', { name: 'cachoeira.mp4' });
  return { api, view, href };
}

test('giving up on a dialog returns the focus to what opened it', async () => {
  const { view } = await completedApp();
  const opener = view.getByRole('button', { name: 'Excluir' });
  opener.focus();
  await userEvent.keyboard('{Enter}');
  const dialog = within(await view.findByRole('dialog'));

  await userEvent.click(dialog.getByRole('button', { name: 'Voltar' }));

  await waitFor(() => {
    expect(focused()).toBe(opener);
  });
});

test('leaving the details returns the focus to the video in the list', async () => {
  const { view } = await completedApp();
  const opener = view.getByRole('link', {
    name: 'Ver detalhes de cachoeira.mp4',
  });
  opener.focus();
  await userEvent.keyboard('{Enter}');
  const dialog = within(await view.findByRole('dialog'));

  await userEvent.click(dialog.getByRole('button', { name: 'Fechar' }));

  await waitFor(() => {
    expect(focused()).toBe(opener);
  });
});

test('deleting a video moves the focus to the list, because its button is gone', async () => {
  const { api, view } = await completedApp();
  await userEvent.click(view.getByRole('button', { name: 'Excluir' }));
  const dialog = within(await view.findByRole('dialog'));
  api.change({ [firstPage]: pageOfVideos([]) });

  await userEvent.click(dialog.getByRole('button', { name: 'Excluir' }));

  await waitFor(() => {
    expect(focused()).toBe(view.getByRole('main'));
  });
});

test('reprocessing from the details keeps the focus inside them', async () => {
  const queued = { ...completed, status: 'QUEUED' };
  const { api, view } = await completedApp();
  await userEvent.click(
    view.getByRole('link', { name: 'Ver detalhes de cachoeira.mp4' }),
  );
  const details = within(await view.findByRole('dialog'));
  await userEvent.click(
    await details.findByRole('button', { name: 'Reprocessar' }),
  );
  const question = within(
    await view.findByRole('dialog', { name: 'Reprocessar vídeo' }),
  );
  api.change({
    [firstPage]: pageOfVideos([queued]),
    'GET /videos/v1': { status: 200, body: queued },
    'POST /videos/v1/reprocess': { status: 200, body: queued },
  });

  await userEvent.click(question.getByRole('button', { name: 'Reprocessar' }));

  await details.findByText('Na fila');
  await waitFor(() => {
    expect(focused()).toBe(details.getByRole('button', { name: 'Fechar' }));
  });
});

test('Escape closes the account menu and returns the focus to its button', async () => {
  const { view } = await completedApp();
  const account = view.getByRole('button', { name: 'Conta de Ana Souza' });
  account.focus();
  await userEvent.keyboard('{Enter}');
  await userEvent.tab();
  expect(focused()).toBe(view.getByRole('button', { name: 'Sair' }));

  await userEvent.keyboard('{Escape}');

  expect(view.queryByRole('button', { name: 'Sair' })).toBeNull();
  expect(focused()).toBe(account);
});

test('leaving the account menu with Tab closes it', async () => {
  const { view } = await completedApp();
  await userEvent.click(
    view.getByRole('button', { name: 'Conta de Ana Souza' }),
  );
  await userEvent.tab();

  await userEvent.tab();

  expect(view.queryByRole('button', { name: 'Sair' })).toBeNull();
});

test('Escape on the sign out question keeps the account menu open', async () => {
  await startUploadApi();
  const { view } = openApp('/', fakeEnvironment().environment);
  await view.findByRole('heading', { name: 'Nada para cortar ainda' });
  await userEvent.upload(
    view.getByLabelText('Arquivos de vídeo'),
    videoFile('aula.mp4'),
  );
  await userEvent.click(
    view.getByRole('button', { name: 'Conta de Ana Souza' }),
  );
  await userEvent.click(view.getByRole('button', { name: 'Sair' }));
  await view.findByRole('dialog', { name: 'Sair' });

  await userEvent.keyboard('{Escape}');

  expect(view.getByText('ana@exemplo.com')).toBeDefined();
});
