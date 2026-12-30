import { ScytherArt } from '../ui/brand.tsx';
import { AsideCopy, AuthLayout } from './auth-layout.tsx';

export function RegisterPage() {
  return (
    <AuthLayout
      aside={<RegisterAside />}
      title="Criar conta"
      subtitle="Só precisamos de nome, e-mail e senha."
      alternative={{ question: 'Já tem conta?', to: '/login', label: 'Entrar' }}
    />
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
