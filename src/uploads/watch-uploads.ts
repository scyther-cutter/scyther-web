import { watchUser } from '../auth/session.ts';
import type { AppRouter } from '../router.tsx';
import { watchNetwork } from '../watch-network.ts';

export function watchUploads(router: AppRouter) {
  const { queryClient, uploads } = router.options.context;

  let previous: string | undefined;
  const stopWatchingUser = watchUser(queryClient, (id) => {
    if (id) uploads.sessionStarted(id);
    else uploads.sessionEnded();
    if (id && previous) void router.invalidate();
    previous = id;
  });

  const stopWatchingNetwork = watchNetwork((online) => {
    uploads.networkChanged(online);
  });
  const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
    if (uploads.inProgress) event.preventDefault();
  };
  window.addEventListener('beforeunload', warnBeforeLeaving);

  return () => {
    stopWatchingUser();
    stopWatchingNetwork();
    window.removeEventListener('beforeunload', warnBeforeLeaving);
  };
}
