import { watchUser } from '../auth/session.ts';
import type { AppRouter } from '../router.tsx';

export function watchUploads(router: AppRouter) {
  const { queryClient, uploads } = router.options.context;

  let previous: string | undefined;
  const stopWatchingUser = watchUser(queryClient, (id) => {
    if (id) uploads.sessionStarted(id);
    else uploads.sessionEnded();
    if (id && previous) void router.invalidate();
    previous = id;
  });

  const online = () => {
    uploads.networkChanged(true);
  };
  const offline = () => {
    uploads.networkChanged(false);
  };
  const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
    if (uploads.inProgress) event.preventDefault();
  };
  if (!navigator.onLine) offline();
  window.addEventListener('online', online);
  window.addEventListener('offline', offline);
  window.addEventListener('beforeunload', warnBeforeLeaving);

  return () => {
    stopWatchingUser();
    window.removeEventListener('online', online);
    window.removeEventListener('offline', offline);
    window.removeEventListener('beforeunload', warnBeforeLeaving);
  };
}
