import { watchUser } from '../auth/session.ts';
import type { AppRouter } from '../router.tsx';

export function watchVideos(router: AppRouter) {
  const { queryClient, live } = router.options.context;

  const stopWatchingUser = watchUser(queryClient, (id) => {
    if (id) live.start();
    else live.stop();
  });

  return () => {
    stopWatchingUser();
    live.stop();
  };
}
