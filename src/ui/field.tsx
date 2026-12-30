import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Button } from './button.tsx';

interface FieldProps extends Omit<ComponentProps<'input'>, 'id'> {
  label: string;
  hint?: ReactNode;
  error?: ReactNode;
  action?: ReactNode;
}

export function Field({
  label,
  hint,
  error,
  action,
  className = '',
  ...input
}: FieldProps) {
  const id = useId();
  const helpId = `${id}-help`;
  const help = error ?? hint;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          {...input}
          id={id}
          className={`field ${className}`}
          aria-invalid={Boolean(error)}
          aria-describedby={help ? helpId : undefined}
        />
        {action}
      </div>
      {help && (
        <p
          id={helpId}
          className={`mt-1.5 text-sm ${error ? 'text-danger' : 'text-muted'}`}
        >
          {help}
        </p>
      )}
    </div>
  );
}

export function PasswordField(
  props: Omit<FieldProps, 'type' | 'action' | 'className'>,
) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <Field
      {...props}
      type={visible ? 'text' : 'password'}
      className="pr-12"
      action={
        <Button
          variant="icon"
          className="absolute top-0.5 right-0.5"
          aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
          onClick={() => {
            setVisible(!visible);
          }}
        >
          <Icon size={18} />
        </Button>
      }
    />
  );
}
