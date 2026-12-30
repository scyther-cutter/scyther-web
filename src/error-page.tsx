import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { ApiError } from './api/api-error.ts';
import { Logo } from './ui/brand.tsx';
import { Button } from './ui/button.tsx';
import { ThemeToggle } from './ui/theme-toggle.tsx';

export function ErrorPage({ error }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <ThemeToggle className="absolute top-4 right-4" />
      <Logo className="mb-8" />
      <h1 className="text-2xl font-bold">Algo deu errado</h1>
      <p className="mt-2 text-muted">
        {error instanceof ApiError
          ? error.message
          : 'A página encontrou um erro inesperado.'}
      </p>
      <Button className="mt-6" onClick={() => void router.invalidate()}>
        Tentar de novo
      </Button>
    </main>
  );
}
