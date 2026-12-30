import { WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import { useAnnounce } from '../ui/announcements.tsx';
import { useDisconnected } from './use-disconnected.ts';

const message =
  'Sem conexão. Os vídeos voltam a se atualizar quando ela voltar.';

export function ConnectionStrip() {
  const disconnected = useDisconnected();
  const announce = useAnnounce();

  useEffect(() => {
    if (!disconnected) return;
    announce(message);
    return () => {
      announce('A conexão voltou.');
    };
  }, [disconnected, announce]);

  if (!disconnected) return null;

  return (
    <p className="sticky top-0 z-30 flex items-center justify-center gap-2 border-b border-line bg-warn-soft px-5 py-2.5 text-sm font-medium text-warn">
      <WifiOff size={16} className="shrink-0" />
      {message}
    </p>
  );
}
