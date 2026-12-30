import { act, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  apiError,
  loggedIn,
  signedIn,
  signedOut,
  startFakeApi,
  videoPage,
} from '../../test/fake-api.ts';
import { openApp } from '../../test/open-app.tsx';
import { uploaded } from '../../test/videos.ts';
import { api as client } from '../api/client.ts';

async function openAccountMenu(view: RenderResult) {
  const button = await view.findByRole('button', {
    name: 'Conta de Ana Souza',
  });
  await userEvent.click(button);
  return button;
}

test('a 401 on a protected page says the session expired and keeps the way back', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    'GET /videos': signedOut,
    'GET /videos/42': { status: 200, body: uploaded },
    'POST /auth/login': loggedIn,
  });
  const { view, href } = openApp('/videos/42');
  await view.findByRole('dialog', { name: 'cachoeira.mp4' });

  await act(() =>
    Promise.allSettled([client.GET('/videos'), client.GET('/videos')]),
  );

  await view.findByRole('heading', { level: 1, name: 'Entrar' });
  expect(view.getByRole('alert').textContent).toBe(
    'Sua sessão expirou. Entre de novo.',
  );
  expect(href()).toBe('/login?redirect=%2Fvideos%2F42');

  await userEvent.type(
    view.getByRole('textbox', { name: 'E-mail' }),
    'ana@exemplo.com',
  );
  await userEvent.type(view.getByLabelText('Senha'), 'uma-senha');
  await userEvent.click(view.getByRole('button', { name: 'Entrar' }));

  await view.findByRole('dialog', { name: 'cachoeira.mp4' });
  expect(href()).toBe('/videos/42');
  expect(api.sent('GET /me')).toHaveLength(2);
});

test('a list that answers 401 ends the session, and signing in loads it', async () => {
  const list = 'GET /videos?limit=20';
  const api = await startFakeApi({
    'GET /me': signedIn,
    [list]: signedOut,
    'POST /auth/login': loggedIn,
  });
  const { view } = openApp('/');

  await view.findByText('Sua sessão expirou. Entre de novo.');
  api.change({ [list]: videoPage([uploaded]) });
  await userEvent.type(
    view.getByRole('textbox', { name: 'E-mail' }),
    'ana@exemplo.com',
  );
  await userEvent.type(view.getByLabelText('Senha'), 'uma-senha');
  await userEvent.click(view.getByRole('button', { name: 'Entrar' }));

  await view.findByRole('heading', { name: 'cachoeira.mp4' });
});

test('a late 401 of the previous session does not end the new one', async () => {
  const late = Promise.withResolvers<void>();
  const api = await startFakeApi({
    'GET /me': signedIn,
    'GET /videos': signedOut,
    'GET /videos/42': { ...signedOut, after: late.promise },
    'POST /auth/login': loggedIn,
  });
  const { view } = openApp('/');
  await view.findByText('Seus vídeos');
  const slow = client.GET('/videos/{id}', { params: { path: { id: '42' } } });
  await act(() => Promise.allSettled([client.GET('/videos')]));
  await userEvent.type(
    await view.findByRole('textbox', { name: 'E-mail' }),
    'ana@exemplo.com',
  );
  await userEvent.type(view.getByLabelText('Senha'), 'uma-senha');
  await userEvent.click(view.getByRole('button', { name: 'Entrar' }));
  await view.findByText('Seus vídeos');

  late.resolve();
  await act(() => Promise.allSettled([slow]));

  expect(view.queryByText('Sua sessão expirou. Entre de novo.')).toBeNull();
  expect(view.getByText('Seus vídeos')).toBeDefined();
  expect(api.sent('GET /videos/42')).toHaveLength(1);
});

test('arriving without a session is not an expired session', async () => {
  await startFakeApi({ 'GET /me': signedOut });

  const { view } = openApp('/');

  await view.findByRole('heading', { level: 1, name: 'Entrar' });
  expect(view.queryByRole('alert')).toBeNull();
});

test('the account menu shows who is signed in', async () => {
  await startFakeApi({ 'GET /me': signedIn });
  const { view } = openApp('/');

  const button = await openAccountMenu(view);

  expect(button.getAttribute('aria-expanded')).toBe('true');
  expect(view.getByText('ana@exemplo.com')).toBeDefined();
  expect(view.getAllByText('Ana Souza')).toHaveLength(2);

  await userEvent.keyboard('{Escape}');
  expect(view.queryByText('ana@exemplo.com')).toBeNull();

  await userEvent.click(button);
  await userEvent.click(view.getByText('Seus vídeos'));
  expect(view.queryByText('ana@exemplo.com')).toBeNull();
});

test('signing out ends the session', async () => {
  const api = await startFakeApi({
    'GET /me': signedIn,
    'POST /auth/logout': { status: 204 },
  });
  const { view, href } = openApp('/videos/42');
  await userEvent.click(await view.findByRole('button', { name: 'Fechar' }));
  await openAccountMenu(view);

  await userEvent.click(view.getByRole('button', { name: 'Sair' }));

  await view.findByRole('heading', { level: 1, name: 'Entrar' });
  expect(href()).toBe('/login');
  expect(view.queryByRole('alert')).toBeNull();
  expect(api.sent('POST /auth/logout')).toHaveLength(1);
});

test('a failed sign out keeps the session and says so', async () => {
  await startFakeApi({
    'GET /me': signedIn,
    'POST /auth/logout': apiError(
      500,
      'INTERNAL_ERROR',
      'Erro interno do servidor.',
    ),
  });
  const { view, href } = openApp('/');
  await openAccountMenu(view);

  await userEvent.click(view.getByRole('button', { name: 'Sair' }));

  expect((await view.findByRole('alert')).textContent).toBe(
    'Não foi possível sair. Tente de novo.',
  );
  expect(href()).toBe('/');
});

test.each(['/', '/login'])(
  '%s offers to try again when the server does not answer',
  async (path) => {
    const api = await startFakeApi({ 'GET /me': { status: 502 } });
    const { view } = openApp(path);

    await view.findByText(
      'Não foi possível falar com o servidor. Tente de novo.',
    );

    api.change({ 'GET /me': signedIn });
    await userEvent.click(view.getByRole('button', { name: 'Tentar de novo' }));

    await view.findByText('Seus vídeos');
  },
);
