import type { ReactNode } from 'react';
import { Logo } from './brand.tsx';
import { ThemeToggle } from './theme-toggle.tsx';

interface MessagePageProps {
  title: string;
  children: ReactNode;
}

export function MessagePage({ title, children }: MessagePageProps) {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <ThemeToggle className="absolute top-4 right-4" />
      <Logo className="mb-8" />
      <h1 className="text-2xl font-bold">{title}</h1>
      {children}
    </main>
  );
}
