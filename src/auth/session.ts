import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { Middleware } from 'openapi-fetch';
import { ApiError } from '../api/api-error.ts';
import { api } from '../api/client.ts';
import type { AppRouter } from '../router.tsx';

async function currentUser(signal: AbortSignal) {
  try {
    const { data } = await api.GET('/me', { signal });
    return data ?? null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

type User = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: ({ signal }) => currentUser(signal),
  staleTime: Infinity,
  gcTime: Infinity,
  networkMode: 'always',
});

export async function signOut(router: AppRouter) {
  await api.POST('/auth/logout');
  forgetSession(router.options.context.queryClient);
  await router.navigate({ to: '/login' });
}

export function watchSessionExpiry(router: AppRouter) {
  const { queryClient } = router.options.context;

  const currentSession = () => queryClient.getQueryData(sessionQuery.queryKey);
  const sessionOfRequest = new WeakMap<Request, User>();

  const expireSession: Middleware = {
    onRequest({ request }) {
      const session = currentSession();
      if (session) sessionOfRequest.set(request, session);
    },
    onResponse({ request, response }) {
      const session = sessionOfRequest.get(request);
      if (response.status !== 401 || !session) return;
      if (session !== currentSession()) return;

      forgetSession(queryClient);
      void router.navigate({
        to: '/login',
        search: { redirect: router.state.location.href },
        state: { notice: 'session-expired' },
        replace: true,
      });
    },
  };

  api.use(expireSession);
  return () => {
    api.eject(expireSession);
  };
}

function forgetSession(queryClient: QueryClient) {
  queryClient.clear();
  queryClient.setQueryData(sessionQuery.queryKey, null);
}
