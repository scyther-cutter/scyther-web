import { ScytherArt } from '../ui/brand.tsx';
import { AsideCopy, AuthLayout } from './auth-layout.tsx';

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
    />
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
