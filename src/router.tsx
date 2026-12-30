import { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
  type RouterHistory,
} from '@tanstack/react-router';
import { internalPath } from './auth/internal-path.ts';
import { LoginPage } from './auth/login-page.tsx';
import { RegisterPage } from './auth/register-page.tsx';
import { sessionQuery } from './auth/session.ts';
import { ErrorPage } from './error-page.tsx';
import { NotFoundPage } from './not-found-page.tsx';
import { browserEnvironment } from './uploads/browser-environment.ts';
import { UploadGateway } from './uploads/upload-gateway.ts';
import {
  UploadManager,
  type UploadEnvironment,
} from './uploads/upload-manager.ts';
import { DashboardPage } from './videos/dashboard-page.tsx';
import { LiveVideos, type LiveEnvironment } from './videos/live-videos.ts';
import { VideoPage } from './videos/video-page.tsx';

export type AppEnvironment = UploadEnvironment & LiveEnvironment;

const appEnvironment: AppEnvironment = {
  ...browserEnvironment,
  openEvents: (url) => new EventSource(url),
};

interface RouterContext {
  queryClient: QueryClient;
  uploads: UploadManager;
  live: LiveVideos;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  notFoundComponent: NotFoundPage,
});

const guestRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'guest',
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: internalPath(search.redirect),
  }),
  beforeLoad: async ({ context, search }) => {
    if (await context.queryClient.ensureQueryData(sessionQuery)) {
      throw redirect({ href: search.redirect ?? '/' });
    }
  },
});

const loginRoute = createRoute({
  getParentRoute: () => guestRoute,
  path: '/login',
  component: LoginPage,
});

const registerRoute = createRoute({
  getParentRoute: () => guestRoute,
  path: '/register',
  component: RegisterPage,
});

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'dashboard',
  beforeLoad: async ({ context, location }) => {
    const user = await context.queryClient.ensureQueryData(sessionQuery);
    if (!user) {
      throw redirect({ to: '/login', search: { redirect: location.href } });
    }
    return { user };
  },
  component: DashboardPage,
});

const homeRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/',
});

const videoRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/videos/$id',
  component: VideoPage,
});

const routeTree = rootRoute.addChildren([
  guestRoute.addChildren([loginRoute, registerRoute]),
  dashboardRoute.addChildren([homeRoute, videoRoute]),
]);

export function createAppRouter(
  history?: RouterHistory,
  environment: AppEnvironment = appEnvironment,
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        networkMode: 'always',
        refetchOnReconnect: true,
      },
      mutations: { networkMode: 'always' },
    },
  });

  const uploads = new UploadManager(
    new UploadGateway(queryClient),
    environment,
  );

  const live = new LiveVideos(queryClient, environment);

  return createRouter({
    routeTree,
    history,
    context: { queryClient, uploads, live },
    defaultErrorComponent: ErrorPage,
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
