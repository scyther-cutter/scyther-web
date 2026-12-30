import { Moon, Sun } from 'lucide-react';
import { Button } from './button.tsx';
import { useTheme } from './use-theme.ts';

export function ThemeToggle({ className }: { className?: string }) {
  const { dark, toggle } = useTheme();
  const Icon = dark ? Sun : Moon;

  return (
    <Button
      variant="icon"
      className={className}
      aria-label={dark ? 'Usar modo claro' : 'Usar modo escuro'}
      onClick={toggle}
    >
      <Icon size={18} />
    </Button>
  );
}
