import logo from '../assets/logo.png';
import scyther from '../assets/scyther.png';

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-[-0.02em] ${className}`}
    >
      <span className="size-10 shrink-0 overflow-hidden rounded-xl bg-blade">
        <img src={logo} alt="" className="size-full object-cover" />
      </span>
      Scyther
    </span>
  );
}

export function ScytherArt({
  className = '',
  flip = false,
}: {
  className?: string;
  flip?: boolean;
}) {
  return (
    <img
      src={scyther}
      alt="Scyther em posição de ataque"
      draggable={false}
      className={`pointer-events-none object-contain select-none ${flip ? '-scale-x-100' : ''} ${className}`}
    />
  );
}
