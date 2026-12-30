import { createMemoryHistory } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import { onTestFinished } from 'bun:test';
import { App } from '../src/app.tsx';
import { createAppRouter, type AppEnvironment } from '../src/router.tsx';
import { fakeEnvironment } from './uploads.ts';

export function openApp(
  path: string,
  environment: AppEnvironment = fakeEnvironment().environment,
) {
  const router = createAppRouter(
    createMemoryHistory({ initialEntries: [path] }),
    environment,
  );
  onTestFinished(() => {
    router.options.context.uploads.discard();
  });
  const view = render(<App router={router} />);
  return { view, href: () => router.state.location.href };
}

export async function loadedApp(path = '/') {
  const { environment, ...fakes } = fakeEnvironment();
  const { view, href } = openApp(path, environment);
  await view.findAllByRole('heading', { name: 'cachoeira.mp4' });
  return { ...fakes, view, href };
}
