import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';

interface ButtonProps extends ComponentProps<'button'> {
  variant?: 'primary' | 'ghost' | 'danger' | 'icon';
  busy?: boolean;
}

export function Button({
  variant = 'primary',
  type = 'button',
  busy = false,
  disabled,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || busy}
      className={`btn btn-${variant} ${className}`}
    >
      {busy && <LoaderCircle size={18} className="animate-spin" />}
      {children}
    </button>
  );
}
