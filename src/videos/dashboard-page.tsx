import { Outlet, useRouteContext } from '@tanstack/react-router';
import { AccountMenu } from '../auth/account-menu.tsx';
import { Logo, ScytherArt } from '../ui/brand.tsx';
import { ThemeToggle } from '../ui/theme-toggle.tsx';
import { VideoList } from './video-list.tsx';

export function DashboardPage() {
  const { user } = useRouteContext({ from: '/dashboard' });

  return (
    <div className="min-h-screen w-full">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
          <Logo />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <AccountMenu name={user.name} email={user.email} />
          </div>
        </div>
      </header>

      <section
        aria-label="Enviar vídeos"
        className="relative overflow-hidden bg-band text-on-band"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-band-2 [clip-path:polygon(82%_0,100%_0,100%_100%,58%_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-blade [clip-path:polygon(82%_0,82.7%_0,58.4%_100%,58%_100%)]"
        />
        <div className="relative mx-auto grid min-h-56 max-w-6xl px-5 py-8 lg:min-h-[24.5rem] lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-8">
          <div>
            <h1 className="max-w-[13rem] text-2xl leading-tight font-bold sm:max-w-none sm:text-3xl">
              Solte o vídeo. O Scyther corta.
            </h1>
            <p className="mt-2 max-w-[13rem] text-on-band-muted sm:max-w-none">
              Você recebe os frames em um .zip e um e-mail quando terminar.
            </p>
          </div>
          <ScytherArt
            flip
            className="absolute -top-1 -right-6 h-52 lg:top-auto lg:right-0 lg:-bottom-6 lg:h-[24.5rem]"
          />
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-5 py-8">
        <VideoList />
      </main>

      <Outlet />
    </div>
  );
}
