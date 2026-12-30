import { Link } from '@tanstack/react-router';
import { Logo } from './ui/brand.tsx';
import { ThemeToggle } from './ui/theme-toggle.tsx';

export function NotFoundPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <ThemeToggle className="absolute top-4 right-4" />
      <Logo className="mb-8" />
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <Link to="/" className="btn btn-primary mt-6">
        Ir para o painel
      </Link>
    </main>
  );
}
