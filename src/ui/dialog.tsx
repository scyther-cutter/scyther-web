import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Announcer } from './announcements.tsx';
import { Button } from './button.tsx';

interface DialogProps {
  title: string;
  wide?: boolean;
  locked?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function Dialog({
  title,
  wide,
  locked = false,
  onClose,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element>(null);
  const titleId = useId();

  useEffect(() => {
    opener.current ??= document.activeElement;
    if (!ref.current?.open) ref.current?.showModal();
    return () => {
      returnFocus(opener.current);
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (locked) event.preventDefault();
      }}
      onMouseDown={(event) => {
        if (event.target === ref.current && !locked) ref.current.close();
      }}
      className={`m-auto max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-line bg-surface text-text backdrop:bg-black/60 ${
        wide
          ? 'w-[min(40rem,calc(100%-2rem))]'
          : 'w-[min(29rem,calc(100%-2rem))]'
      }`}
    >
      <Announcer />
      <div className="p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2
            id={titleId}
            className="min-w-0 pt-1.5 text-lg font-bold wrap-break-word"
          >
            {title}
          </h2>
          <Button
            variant="icon"
            className="-mr-2 shrink-0"
            aria-label="Fechar"
            disabled={locked}
            onClick={() => ref.current?.close()}
          >
            <X size={18} />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function returnFocus(opener: Element | null) {
  const target =
    opener?.isConnected && opener !== document.body ? opener : fallbackFocus();
  if (target instanceof HTMLElement) target.focus({ preventScroll: true });
}

function fallbackFocus() {
  const openDialog = [...document.querySelectorAll('dialog[open]')].at(-1);
  return openDialog
    ? openDialog.querySelector('button')
    : document.querySelector('main');
}
