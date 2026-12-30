import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { ApiError } from '../api/api-error.ts';
import { api } from '../api/client.ts';
import { ScytherArt } from '../ui/brand.tsx';
import { Button } from '../ui/button.tsx';
import { Field, PasswordField } from '../ui/field.tsx';
import { Notice } from '../ui/notice.tsx';
import { emailError } from './account-rules.ts';
import { AsideCopy, AuthLayout } from './auth-layout.tsx';
import { sessionQuery } from './session.ts';
import { useCountdown } from './use-countdown.ts';

type LoginNoticeKind = 'account-created' | 'session-expired';

declare module '@tanstack/react-router' {
  interface HistoryState {
    notice?: LoginNoticeKind;
    email?: string;
  }
}

export function LoginPage() {
  return (
    <AuthLayout
      aside={<LoginAside />}
      title="Entrar"
      subtitle="Seus vídeos estão esperando."
      alternative={{
        question: 'Ainda não tem conta?',
        to: '/register',
        label: 'Criar conta',
      }}
    >
      <LoginForm />
    </AuthLayout>
  );
}

function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notice, email: knownEmail } = useLocation().state;
  const [email, setEmail] = useState(knownEmail ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );
  const [blockedFor, blockFor] = useCountdown();

  const login = useMutation({
    mutationFn: () => api.POST('/auth/login', { body: { email, password } }),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: sessionQuery.queryKey });
      await router.invalidate();
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      if (error.status === 401) setPassword('');
      if (error.retryAfterSeconds) blockFor(error.retryAfterSeconds);
    },
  });

  const submit = () => {
    const invalid = {
      email: emailError(email),
      password: password ? undefined : 'Informe a senha.',
    };
    setErrors(invalid);
    if (!invalid.email && !invalid.password) login.mutate();
  };

  return (
    <form
      noValidate
      className="mt-7 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {notice && login.isIdle && <LoginNotice notice={notice} />}
      <LoginError error={login.error} blocked={blockedFor > 0} />
      <Field
        label="E-mail"
        type="email"
        autoComplete="email"
        error={errors.email}
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
        }}
      />
      <PasswordField
        label="Senha"
        autoComplete="current-password"
        error={errors.password}
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
        }}
      />
      <Button
        type="submit"
        busy={login.isPending}
        disabled={blockedFor > 0}
        className="min-h-12 w-full"
      >
        {submitLabel(login.isPending, blockedFor)}
      </Button>
    </form>
  );
}

function LoginNotice({ notice }: { notice: LoginNoticeKind }) {
  return notice === 'account-created' ? (
    <Notice tone="ok">Conta criada. Agora entre com a sua senha.</Notice>
  ) : (
    <Notice tone="warn">Sua sessão expirou. Entre de novo.</Notice>
  );
}

function submitLabel(pending: boolean, blockedFor: number) {
  if (pending) return 'Entrando';
  return blockedFor > 0 ? `Espere ${minutesAndSeconds(blockedFor)}` : 'Entrar';
}

function minutesAndSeconds(duration: number) {
  const seconds = String(duration % 60).padStart(2, '0');
  return `${Math.floor(duration / 60)}:${seconds}`;
}

function LoginError({
  error,
  blocked,
}: {
  error: Error | null;
  blocked: boolean;
}) {
  if (!(error instanceof ApiError)) return null;
  if (error.retryAfterSeconds) {
    return (
      blocked && (
        <Notice tone="warn">
          Tentativas demais. Espere para tentar de novo.
        </Notice>
      )
    );
  }
  return (
    <Notice tone="danger">
      {error.status === 401 ? 'E-mail ou senha incorretos.' : error.message}
    </Notice>
  );
}

function LoginAside() {
  return (
    <aside className="relative h-56 overflow-hidden bg-band text-on-band lg:h-auto">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-band-2 [clip-path:polygon(100%_18%,100%_100%,34%_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-blade [clip-path:polygon(100%_14%,100%_18%,34%_100%,31%_100%)]"
      />
      <ScytherArt className="absolute top-2 -right-6 h-72 lg:top-auto lg:right-8 lg:bottom-10 lg:h-auto lg:max-h-[60%] lg:w-[min(30rem,80%)]" />
      <AsideCopy
        headline="Cada quadro do seu vídeo, num corte só."
        text="Envie, acompanhe ao vivo e baixe os frames."
        className="lg:max-w-lg"
        textClassName="max-w-[16rem] text-on-band-muted"
      />
    </aside>
  );
}
