import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { useEffect } from 'react';
import { watchSessionExpiry } from './auth/session.ts';
import type { AppRouter } from './router.tsx';

export function App({ router }: { router: AppRouter }) {
  useEffect(() => watchSessionExpiry(router), [router]);

  return (
    <QueryClientProvider client={router.options.context.queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
