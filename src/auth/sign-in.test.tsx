import type { RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  apiError,
  loggedIn,
  signedIn,
  signedOut,
  startFakeApi,
} from '../../test/fake-api.ts';
import { openApp } from '../../test/open-app.tsx';

async function signIn(view: RenderResult) {
  await userEvent.type(
    await view.findByRole('textbox', { name: 'E-mail' }),
    'ana@exemplo.com',
  );
  await userEvent.type(view.getByLabelText('Senha'), 'uma-senha');
  await userEvent.click(view.getByRole('button', { name: 'Entrar' }));
}

test('a video link asks for the sign in and then opens the video', async () => {
  const api = await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/login': loggedIn,
  });
  const { view, href } = openApp('/videos/42');
  await view.findByRole('heading', { level: 1, name: 'Entrar' });
  expect(href()).toBe('/login?redirect=%2Fvideos%2F42');

  api.change({ 'GET /me': signedIn });
  await signIn(view);

  await view.findByRole('dialog', { name: 'Detalhes do vídeo' });
  expect(href()).toBe('/videos/42');
  expect(api.sent('POST /auth/login')).toEqual([
    {
      route: 'POST /auth/login',
      body: { email: 'ana@exemplo.com', password: 'uma-senha' },
    },
  ]);
});

test.each([
  '//site.com',
  '/\\site.com',
  '/\t/site.com',
  'https://site.com',
  'javascript:alert(1)',
])('ignores the external redirect %j', async (redirect) => {
  const api = await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/login': loggedIn,
  });
  const { view, href } = openApp(
    `/login?redirect=${encodeURIComponent(redirect)}`,
  );
  await view.findByRole('heading', { level: 1, name: 'Entrar' });

  api.change({ 'GET /me': signedIn });
  await signIn(view);

  await view.findByText('Seus vídeos');
  expect(href()).toBe('/');
});

test('opening the app with a session goes straight to the page', async () => {
  await startFakeApi({ 'GET /me': signedIn });

  const { view, href } = openApp('/videos/42');

  await view.findByRole('dialog', { name: 'Detalhes do vídeo' });
  expect(href()).toBe('/videos/42');
});

test.each(['/login', '/register'])(
  '%s with a session leads to the dashboard',
  async (path) => {
    await startFakeApi({ 'GET /me': signedIn });

    const { view, href } = openApp(path);

    await view.findByText('Seus vídeos');
    expect(href()).toBe('/');
  },
);

test('a wrong password says so and lets the person try again', async () => {
  const api = await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/login': apiError(
      401,
      'INVALID_CREDENTIALS',
      'Credenciais inválidas.',
    ),
  });
  const { view, href } = openApp('/login');

  await signIn(view);

  expect((await view.findByRole('alert')).textContent).toBe(
    'E-mail ou senha incorretos.',
  );
  expect(view.queryByText('Sua sessão expirou', { exact: false })).toBeNull();
  expect((view.getByLabelText('Senha') as HTMLInputElement).value).toBe('');
  expect(href()).toBe('/login');

  api.change({ 'GET /me': signedIn, 'POST /auth/login': loggedIn });
  await userEvent.type(view.getByLabelText('Senha'), 'uma-senha');
  await userEvent.click(view.getByRole('button', { name: 'Entrar' }));

  await view.findByText('Seus vídeos');
});

test('too many attempts block the button for the seconds the API asked', async () => {
  const api = await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/login': apiError(
      429,
      'TOO_MANY_ATTEMPTS',
      'Muitas tentativas de login. Tente de novo mais tarde.',
      { 'retry-after': '2' },
    ),
  });
  const { view } = openApp('/login');

  await signIn(view);

  const blocked = await view.findByRole('button', { name: 'Espere 0:02' });
  expect(blocked.hasAttribute('disabled')).toBe(true);
  expect(view.getByRole('alert').textContent).toBe(
    'Tentativas demais. Espere para tentar de novo.',
  );

  await userEvent.type(view.getByLabelText('Senha'), '{Enter}');
  expect(api.sent('POST /auth/login')).toHaveLength(1);

  await view.findByRole('button', { name: 'Espere 0:01' }, { timeout: 1500 });
  const released = await view.findByRole(
    'button',
    { name: 'Entrar' },
    { timeout: 1500 },
  );
  expect(released.hasAttribute('disabled')).toBe(false);
  expect(view.queryByRole('alert')).toBeNull();
});

test('a long block is counted in minutes and seconds', async () => {
  await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/login': apiError(
      429,
      'TOO_MANY_ATTEMPTS',
      'Muitas tentativas de login. Tente de novo mais tarde.',
      { 'retry-after': '899' },
    ),
  });
  const { view } = openApp('/login');

  await signIn(view);

  await view.findByRole('button', { name: 'Espere 14:59' });
});

test('a server that does not answer is not a wrong password', async () => {
  await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/login': { status: 502 },
  });
  const { view } = openApp('/login');

  await signIn(view);

  expect((await view.findByRole('alert')).textContent).toBe(
    'Não foi possível falar com o servidor. Tente de novo.',
  );
});

test('does not send a sign in without e-mail or password', async () => {
  const api = await startFakeApi({ 'GET /me': signedOut });
  const { view } = openApp('/login');

  await userEvent.click(await view.findByRole('button', { name: 'Entrar' }));

  expect(await view.findByText('Informe um e-mail válido.')).toBeDefined();
  expect(view.getByText('Informe a senha.')).toBeDefined();
  expect(document.activeElement).toBe(
    view.getByRole('textbox', { name: 'E-mail' }),
  );
  expect(api.sent('POST /auth/login')).toHaveLength(0);
});
