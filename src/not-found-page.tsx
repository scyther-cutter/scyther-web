import { Link } from '@tanstack/react-router';
import { MessagePage } from './ui/message-page.tsx';

export function NotFoundPage() {
  return (
    <MessagePage title="Página não encontrada">
      <Link to="/" className="btn btn-primary mt-6">
        Ir para o painel
      </Link>
    </MessagePage>
  );
}
