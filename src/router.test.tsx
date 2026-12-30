import { waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import { signedIn, signedOut, startFakeApi } from '../test/fake-api.ts';
import { openApp } from '../test/open-app.tsx';

test.each([
  ['/login', 'Entrar', signedOut],
  ['/register', 'Criar conta', signedOut],
  ['/', 'Solte o vídeo. O Scyther corta.', signedIn],
])('%s opens its screen', async (path, heading, session) => {
  await startFakeApi({ 'GET /me': session });
  const { view } = openApp(path);

  expect(
    await view.findByRole('heading', { level: 1, name: heading }),
  ).toBeDefined();
});

test('goes from sign in to sign up and back', async () => {
  await startFakeApi({ 'GET /me': signedOut });
  const { view, href } = openApp('/login');

  await userEvent.click(await view.findByRole('link', { name: 'Criar conta' }));
  await view.findByRole('heading', { level: 1, name: 'Criar conta' });
  expect(href()).toBe('/register');

  await userEvent.click(view.getByRole('link', { name: 'Entrar' }));
  await view.findByRole('heading', { level: 1, name: 'Entrar' });
  expect(href()).toBe('/login');
});

test('/videos/:id opens the video over the dashboard, and closing goes back to it', async () => {
  await startFakeApi({ 'GET /me': signedIn });
  const { view, href } = openApp('/videos/42');

  expect(
    await view.findByRole('dialog', { name: 'Detalhes do vídeo' }),
  ).toBeDefined();
  expect(view.getByText('Seus vídeos')).toBeDefined();

  await userEvent.click(view.getByRole('button', { name: 'Fechar' }));

  await waitFor(() => {
    expect(href()).toBe('/');
  });
  expect(view.queryByRole('dialog')).toBeNull();
});

test('an unknown address leads back to the dashboard', async () => {
  await startFakeApi({ 'GET /me': signedIn });
  const { view, href } = openApp('/nao-existe');

  await view.findByRole('heading', { name: 'Página não encontrada' });
  expect(view.getByRole('button', { name: 'Usar modo escuro' })).toBeDefined();
  await userEvent.click(view.getByRole('link', { name: 'Ir para o painel' }));

  await view.findByText('Seus vídeos');
  expect(href()).toBe('/');
});
