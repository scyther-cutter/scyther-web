import { Outlet, useRouteContext } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { AccountMenu } from '../auth/account-menu.tsx';
import { AnnouncementsProvider, Announcer } from '../ui/announcements.tsx';
import { Logo } from '../ui/brand.tsx';
import { ThemeToggle } from '../ui/theme-toggle.tsx';
import { UploadArea } from '../uploads/upload-area.tsx';
import { ConnectionStrip } from './connection-strip.tsx';
import { VideoList } from './video-list.tsx';
import type { VideoStatus } from './video.ts';

export function DashboardPage() {
  const { user } = useRouteContext({ from: '/dashboard' });
  const [status, setStatus] = useState<VideoStatus>();
  const picker = useRef<HTMLInputElement>(null);

  return (
    <AnnouncementsProvider>
      <div className="min-h-screen w-full">
        <Announcer />
        <ConnectionStrip />
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
            <Logo />
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <AccountMenu name={user.name} email={user.email} />
            </div>
          </div>
        </header>

        <UploadArea
          picker={picker}
          onAdded={() => {
            setStatus(undefined);
          }}
        />

        <main tabIndex={-1} className="mx-auto max-w-6xl px-5 py-8">
          <VideoList
            status={status}
            onStatusChange={setStatus}
            onPickFiles={() => picker.current?.click()}
          />
        </main>

        <Outlet />
      </div>
    </AnnouncementsProvider>
  );
}
