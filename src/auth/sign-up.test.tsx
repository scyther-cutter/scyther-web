import { waitFor, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  ana,
  apiError,
  loggedIn,
  signedIn,
  signedOut,
  startFakeApi,
} from '../../test/fake-api.ts';
import { openApp } from '../../test/open-app.tsx';

const valid = {
  name: 'Ana Souza',
  email: 'ana@exemplo.com',
  password: 'uma-senha',
};

async function signUp(view: RenderResult, account = valid) {
  await userEvent.type(
    await view.findByRole('textbox', { name: 'Nome' }),
    account.name,
  );
  await userEvent.type(
    view.getByRole('textbox', { name: 'E-mail' }),
    account.email,
  );
  await userEvent.type(view.getByLabelText('Senha'), account.password);
  await userEvent.click(view.getByRole('button', { name: 'Criar conta' }));
}

test('a new account leads to the sign in, which still goes back to the video', async () => {
  const api = await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/register': { status: 201, body: ana },
    'POST /auth/login': loggedIn,
  });
  const { view, href } = openApp('/videos/42');
  await userEvent.click(await view.findByRole('link', { name: 'Criar conta' }));

  await signUp(view);

  await view.findByRole('heading', { level: 1, name: 'Entrar' });
  expect(view.getByRole('status').textContent).toBe(
    'Conta criada. Agora entre com a sua senha.',
  );
  expect(
    (view.getByRole('textbox', { name: 'E-mail' }) as HTMLInputElement).value,
  ).toBe('ana@exemplo.com');
  expect(api.sent('POST /auth/register')).toEqual([
    { route: 'POST /auth/register', body: valid },
  ]);

  api.change({ 'GET /me': signedIn });
  await userEvent.type(view.getByLabelText('Senha'), 'uma-senha');
  await userEvent.click(view.getByRole('button', { name: 'Entrar' }));

  await view.findByRole('dialog', { name: 'Detalhes do vídeo' });
  expect(href()).toBe('/videos/42');
});

test('an e-mail in use is said in the field, with a shortcut to sign in', async () => {
  await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/register': apiError(
      409,
      'EMAIL_TAKEN',
      'Este e-mail já está em uso.',
    ),
  });
  const { view } = openApp('/register');

  await signUp(view);

  const shortcut = await view.findByRole('link', { name: 'Entrar com ele' });
  const email = view.getByRole('textbox', { name: 'E-mail' });
  expect(email.getAttribute('aria-invalid')).toBe('true');
  expect(view.queryByRole('alert')).toBeNull();

  await userEvent.click(shortcut);

  await view.findByRole('heading', { level: 1, name: 'Entrar' });
  expect(
    (view.getByRole('textbox', { name: 'E-mail' }) as HTMLInputElement).value,
  ).toBe('ana@exemplo.com');
  expect(view.queryByRole('status')).toBeNull();
});

test('changing an e-mail in use clears its error', async () => {
  await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/register': apiError(
      409,
      'EMAIL_TAKEN',
      'Este e-mail já está em uso.',
    ),
  });
  const { view } = openApp('/register');
  await signUp(view);
  await view.findByRole('link', { name: 'Entrar com ele' });

  await userEvent.type(view.getByRole('textbox', { name: 'E-mail' }), '.br');

  expect(view.queryByRole('link', { name: 'Entrar com ele' })).toBeNull();
});

const nameMessage = 'Informe um nome de até 100 caracteres.';
const passwordMessage = 'A senha precisa ter de 8 a 72 caracteres.';

test.each([
  ['a blank name', { name: '   ' }, nameMessage],
  ['a name with 101 characters', { name: 'a'.repeat(101) }, nameMessage],
  ['a password with 7 characters', { password: '1234567' }, passwordMessage],
  [
    'a password with 73 characters',
    { password: 'a'.repeat(73) },
    passwordMessage,
  ],
  ['an invalid e-mail', { email: 'ana@exemplo' }, 'Informe um e-mail válido.'],
  [
    'an e-mail with two dots in a row',
    { email: 'ana..souza@exemplo.com' },
    'Informe um e-mail válido.',
  ],
])('does not send %s', async (_, change, message) => {
  const api = await startFakeApi({ 'GET /me': signedOut });
  const { view } = openApp('/register');

  await signUp(view, { ...valid, ...change });

  expect(await view.findByText(message)).toBeDefined();
  expect(view.container.querySelectorAll('[aria-invalid=true]')).toHaveLength(
    1,
  );
  expect(api.sent('POST /auth/register')).toHaveLength(0);
});

test.each([
  ['the shortest', { name: 'A', password: '12345678' }],
  ['the longest', { name: '🦗'.repeat(100), password: '🦗'.repeat(72) }],
])('sends %s name and password allowed', async (_, change) => {
  const api = await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/register': { status: 201, body: ana },
  });
  const { view } = openApp('/register');

  await signUp(view, { ...valid, ...change });

  await view.findByRole('heading', { level: 1, name: 'Entrar' });
  expect(api.sent('POST /auth/register')).toHaveLength(1);
});

test('an invalid form focuses the first field to fix, whose error leaves once fixed', async () => {
  await startFakeApi({ 'GET /me': signedOut });
  const { view } = openApp('/register');

  await signUp(view, { ...valid, email: 'ana', password: '1234567' });

  const email = view.getByRole('textbox', { name: 'E-mail' });
  expect(document.activeElement).toBe(email);

  await userEvent.type(email, '@exemplo.com');

  await waitFor(() => {
    expect(view.queryByText('Informe um e-mail válido.')).toBeNull();
  });
  expect(view.getByText(passwordMessage)).toBeDefined();
});

test('another failure is said above the form', async () => {
  await startFakeApi({
    'GET /me': signedOut,
    'POST /auth/register': { status: 502 },
  });
  const { view } = openApp('/register');

  await signUp(view);

  expect((await view.findByRole('alert')).textContent).toBe(
    'Não foi possível falar com o servidor. Tente de novo.',
  );
});
