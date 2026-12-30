import type { ReactNode } from 'react';

const tones = {
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
};

interface NoticeProps {
  tone: keyof typeof tones;
  children: ReactNode;
}

export function Notice({ tone, children }: NoticeProps) {
  return (
    <p
      role={tone === 'ok' ? 'status' : 'alert'}
      className={`rounded-lg px-3 py-2.5 text-sm ${tones[tone]}`}
    >
      {children}
    </p>
  );
}
