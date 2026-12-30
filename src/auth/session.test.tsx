import { act, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  apiError,
  signedIn,
  signedOut,
  startFakeApi,
} from '../../test/fake-api.ts';
import { openApp } from '../../test/open-app.tsx';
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
    'POST /auth/login': {
      status: 200,
      body: { token: 'jwt', expiresAt: '2026-12-29T13:00:00.000Z' },
    },
  });
  const { view, href } = openApp('/videos/42');
  await view.findByRole('dialog', { name: 'Detalhes do vídeo' });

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

  await view.findByRole('dialog', { name: 'Detalhes do vídeo' });
  expect(href()).toBe('/videos/42');
  expect(api.sent('GET /me')).toHaveLength(2);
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
