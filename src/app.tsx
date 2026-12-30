import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { useEffect } from 'react';
import { watchSessionExpiry } from './auth/session.ts';
import type { AppRouter } from './router.tsx';
import { watchUploads } from './uploads/watch-uploads.ts';
import { watchVideos } from './videos/watch-videos.ts';

export function App({ router }: { router: AppRouter }) {
  useEffect(() => watchSessionExpiry(router), [router]);
  useEffect(() => watchUploads(router), [router]);
  useEffect(() => watchVideos(router), [router]);

  return (
    <QueryClientProvider client={router.options.context.queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
