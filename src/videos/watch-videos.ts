import { watchUser } from '../auth/session.ts';
import type { AppRouter } from '../router.tsx';
import { watchNetwork } from '../watch-network.ts';

export function watchVideos(router: AppRouter) {
  const { queryClient, live } = router.options.context;

  const stopWatchingUser = watchUser(queryClient, (id) => {
    if (id) live.start();
    else live.stop();
  });

  const stopWatchingNetwork = watchNetwork((online) => {
    live.networkChanged(online);
  });

  return () => {
    stopWatchingUser();
    stopWatchingNetwork();
    live.stop();
  };
}
