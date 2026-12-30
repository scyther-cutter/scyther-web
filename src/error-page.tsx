import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { ApiError } from './api/api-error.ts';
import { Button } from './ui/button.tsx';
import { MessagePage } from './ui/message-page.tsx';

export function ErrorPage({ error }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <MessagePage title="Algo deu errado">
      <p className="mt-2 text-muted">
        {error instanceof ApiError
          ? error.message
          : 'A página encontrou um erro inesperado.'}
      </p>
      <Button className="mt-6" onClick={() => void router.invalidate()}>
        Tentar de novo
      </Button>
    </MessagePage>
  );
}
