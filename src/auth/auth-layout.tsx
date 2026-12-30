import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Logo } from '../ui/brand.tsx';
import { ThemeToggle } from '../ui/theme-toggle.tsx';

interface AuthLayoutProps {
  aside: ReactNode;
  title: string;
  subtitle: string;
  children: ReactNode;
  alternative: { question: string; to: '/login' | '/register'; label: string };
}

interface AsideCopyProps {
  headline: string;
  text: string;
  className: string;
  textClassName: string;
}

export function AsideCopy({
  headline,
  text,
  className,
  textClassName,
}: AsideCopyProps) {
  return (
    <div className={`relative max-w-[13rem] p-6 lg:p-14 ${className}`}>
      <p className="font-display text-2xl leading-tight font-bold tracking-[-0.02em] lg:text-4xl lg:leading-[1.1] xl:text-[2.75rem]">
        {headline}
      </p>
      <p className={`mt-4 hidden text-lg lg:block ${textClassName}`}>{text}</p>
    </div>
  );
}

export function AuthLayout({
  aside,
  title,
  subtitle,
  children,
  alternative,
}: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen w-full grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      {aside}
      <main className="relative flex flex-col items-center px-6 py-10 lg:justify-center lg:py-16">
        <ThemeToggle className="absolute top-4 right-4" />
        <div className="w-full max-w-sm">
          <Logo className="mb-8 lg:mb-10" />
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="mt-2 text-muted">{subtitle}</p>
          {children}
          <p className="mt-6 text-center text-sm text-muted">
            {alternative.question}{' '}
            <Link
              to={alternative.to}
              search
              className="font-semibold text-accent underline underline-offset-4"
            >
              {alternative.label}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
