import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import { createAppRouter } from './router.tsx';

function open(path: string) {
  const router = createAppRouter(
    createMemoryHistory({ initialEntries: [path] }),
  );
  const view = render(<RouterProvider router={router} />);
  return { view, path: () => router.state.location.pathname };
}

test.each([
  ['/login', 'Entrar'],
  ['/register', 'Criar conta'],
  ['/', 'Solte o vídeo. O Scyther corta.'],
])('%s opens its screen', async (path, heading) => {
  const { view } = open(path);

  expect(
    await view.findByRole('heading', { level: 1, name: heading }),
  ).toBeDefined();
});

test('goes from sign in to sign up and back', async () => {
  const { view, path } = open('/login');

  await userEvent.click(await view.findByRole('link', { name: 'Criar conta' }));
  await view.findByRole('heading', { level: 1, name: 'Criar conta' });
  expect(path()).toBe('/register');

  await userEvent.click(view.getByRole('link', { name: 'Entrar' }));
  await view.findByRole('heading', { level: 1, name: 'Entrar' });
  expect(path()).toBe('/login');
});

test('/videos/:id opens the video over the dashboard, and closing goes back to it', async () => {
  const { view, path } = open('/videos/42');

  expect(
    await view.findByRole('dialog', { name: 'Detalhes do vídeo' }),
  ).toBeDefined();
  expect(view.getByText('Seus vídeos')).toBeDefined();

  await userEvent.click(view.getByRole('button', { name: 'Fechar' }));

  await waitFor(() => {
    expect(path()).toBe('/');
  });
  expect(view.queryByRole('dialog')).toBeNull();
});

test('an unknown address leads back to the dashboard', async () => {
  const { view, path } = open('/nao-existe');

  await view.findByRole('heading', { name: 'Página não encontrada' });
  expect(view.getByRole('button', { name: 'Usar modo escuro' })).toBeDefined();
  await userEvent.click(view.getByRole('link', { name: 'Ir para o painel' }));

  await view.findByText('Seus vídeos');
  expect(path()).toBe('/');
});
