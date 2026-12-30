import { createMemoryHistory } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import { App } from '../src/app.tsx';
import { createAppRouter } from '../src/router.tsx';

export function openApp(path: string) {
  const router = createAppRouter(
    createMemoryHistory({ initialEntries: [path] }),
  );
  const view = render(<App router={router} />);
  return { view, href: () => router.state.location.href };
}
