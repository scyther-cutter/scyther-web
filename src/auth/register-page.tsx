import { useMutation } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useForm } from 'react-hook-form';
import { ApiError } from '../api/api-error.ts';
import { api } from '../api/client.ts';
import { ScytherArt } from '../ui/brand.tsx';
import { Button } from '../ui/button.tsx';
import { Field, PasswordField } from '../ui/field.tsx';
import { Notice } from '../ui/notice.tsx';
import { emailError, nameError, passwordError } from './account-rules.ts';
import { AsideCopy, AuthLayout } from './auth-layout.tsx';

export function RegisterPage() {
  return (
    <AuthLayout
      aside={<RegisterAside />}
      title="Criar conta"
      subtitle="Só precisamos de nome, e-mail e senha."
      alternative={{ question: 'Já tem conta?', to: '/login', label: 'Entrar' }}
    >
      <RegisterForm />
    </AuthLayout>
  );
}

interface Account {
  name: string;
  email: string;
  password: string;
}

function RegisterForm() {
  const navigate = useNavigate();
  const { register, handleSubmit, getValues, setError, formState } =
    useForm<Account>({ defaultValues: { name: '', email: '', password: '' } });
  const { errors } = formState;

  const signUp = useMutation({
    mutationFn: (account: Account) =>
      api.POST('/auth/register', { body: account }),
    onSuccess: (_, { email }) =>
      navigate({
        to: '/login',
        search: true,
        state: { notice: 'account-created', email },
      }),
    onError: (error, { email }) => {
      if (isEmailTaken(error) && getValues('email') === email) {
        setError('email', { type: 'taken' }, { shouldFocus: true });
      }
    },
  });

  return (
    <form
      noValidate
      className="mt-7 space-y-4"
      onSubmit={(event) => {
        void handleSubmit((account) => {
          signUp.mutate(account);
        })(event);
      }}
    >
      {signUp.error && !isEmailTaken(signUp.error) && (
        <Notice tone="danger">{signUp.error.message}</Notice>
      )}
      <Field
        {...register('name', { validate: nameError })}
        label="Nome"
        autoComplete="name"
        error={errors.name?.message}
      />
      <Field
        {...register('email', { validate: emailError })}
        label="E-mail"
        type="email"
        autoComplete="email"
        hint="Avisamos por aqui quando um vídeo ficar pronto ou falhar."
        error={
          errors.email?.type === 'taken' ? (
            <EmailTaken email={getValues('email')} />
          ) : (
            errors.email?.message
          )
        }
      />
      <PasswordField
        {...register('password', { validate: passwordError })}
        label="Senha"
        autoComplete="new-password"
        hint="De 8 a 72 caracteres."
        error={errors.password?.message}
      />
      <Button type="submit" busy={signUp.isPending} className="min-h-12 w-full">
        {signUp.isPending ? 'Criando conta' : 'Criar conta'}
      </Button>
    </form>
  );
}

function isEmailTaken(error: Error) {
  return error instanceof ApiError && error.code === 'EMAIL_TAKEN';
}

function EmailTaken({ email }: { email: string }) {
  return (
    <>
      Este e-mail já está em uso.{' '}
      <Link
        to="/login"
        search
        state={{ email }}
        className="font-semibold underline underline-offset-4"
      >
        Entrar com ele
      </Link>
    </>
  );
}

function RegisterAside() {
  return (
    <aside className="relative h-56 overflow-hidden bg-reg-b text-text lg:order-2 lg:h-auto">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-reg-a [clip-path:polygon(0_0,72%_0,28%_100%,0_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-reg-cut [clip-path:polygon(72%_0,74%_0,30%_100%,28%_100%)]"
      />
      <ScytherArt
        flip
        className="absolute top-2 -right-8 h-72 lg:top-auto lg:right-10 lg:bottom-10 lg:h-auto lg:max-h-[58%] lg:w-[min(30rem,78%)]"
      />
      <AsideCopy
        headline="Você manda o vídeo. Ele faz o corte."
        text="Escolha quantos frames por segundo quer e receba tudo em um .zip."
        className="lg:max-w-md"
        textClassName="max-w-[15rem]"
      />
    </aside>
  );
}
