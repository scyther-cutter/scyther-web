import { WifiOff } from 'lucide-react';
import { useDisconnected } from './use-disconnected.ts';

export function ConnectionStrip() {
  const disconnected = useDisconnected();

  return (
    <div role="status" className="sticky top-0 z-30">
      {disconnected && (
        <p className="flex items-center justify-center gap-2 border-b border-line bg-warn-soft px-5 py-2.5 text-sm font-medium text-warn">
          <WifiOff size={16} className="shrink-0" />
          Sem conexão. Os vídeos voltam a se atualizar quando ela voltar.
        </p>
      )}
    </div>
  );
}
