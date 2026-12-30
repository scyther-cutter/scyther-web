import { useMutation } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { ChevronDown, LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../ui/button.tsx';
import { ConfirmDialog } from '../ui/confirm-dialog.tsx';
import { Notice } from '../ui/notice.tsx';
import { useUploadManager } from '../uploads/use-uploads.ts';
import { signOut } from './session.ts';

interface AccountMenuProps {
  name: string;
  email: string;
}

export function AccountMenu({ name, email }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const closeFromOutside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeFromKeyboard = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (ref.current?.querySelector('dialog')) return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener('pointerdown', closeFromOutside);
    document.addEventListener('keydown', closeFromKeyboard);
    return () => {
      document.removeEventListener('pointerdown', closeFromOutside);
      document.removeEventListener('keydown', closeFromKeyboard);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      className="relative"
      onBlur={({ currentTarget, relatedTarget }) => {
        if (relatedTarget && !currentTarget.contains(relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <Button
        ref={toggle}
        variant="ghost"
        aria-expanded={open}
        aria-label={`Conta de ${name}`}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span className="max-w-[4.5rem] truncate max-[359px]:max-w-[2.75rem] sm:max-w-[10rem]">
          {name}
        </span>
        <ChevronDown size={16} />
      </Button>
      {open && (
        <div className="absolute top-12 right-0 z-20 w-64 rounded-xl border border-line bg-surface p-2 shadow-lg">
          <div className="px-3 py-2">
            <p className="truncate font-semibold">{name}</p>
            <p className="truncate text-sm text-muted">{email}</p>
          </div>
          <SignOut />
        </div>
      )}
    </div>
  );
}

function SignOut() {
  const router = useRouter();
  const uploads = useUploadManager();
  const [confirming, setConfirming] = useState(false);
  const leave = useMutation({ mutationFn: () => signOut(router) });

  return (
    <>
      {leave.error && (
        <Notice tone="danger">Não foi possível sair. Tente de novo.</Notice>
      )}
      <button
        type="button"
        disabled={leave.isPending}
        className="btn w-full justify-start hover:bg-soft"
        onClick={() => {
          if (uploads.inProgress) setConfirming(true);
          else leave.mutate();
        }}
      >
        <LogOut size={16} />
        Sair
      </button>
      {confirming && (
        <ConfirmDialog
          title="Sair"
          text="Há vídeos sendo enviados. Se você sair agora, esses envios serão descartados."
          action="Sair e descartar"
          onConfirm={() => {
            setConfirming(false);
            leave.mutate();
          }}
          onClose={() => {
            setConfirming(false);
          }}
        />
      )}
    </>
  );
}
