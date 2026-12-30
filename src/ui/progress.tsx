interface ProgressProps {
  label: string;
  value: number;
  disconnected?: boolean;
}

export function Progress({
  label,
  value,
  disconnected = false,
}: ProgressProps) {
  const percent = Math.round(value);

  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={
          disconnected ? `${percent}%, sem conexão` : `${percent}%`
        }
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-soft"
      >
        <div
          className={`h-full transition-[width] duration-700 ease-linear [clip-path:polygon(0_0,100%_0,calc(100%-6px)_100%,0_100%)] ${disconnected ? 'bg-field-line' : 'bg-vivid'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="w-10 text-right text-sm font-semibold tabular-nums">
        {percent}%
      </span>
    </div>
  );
}
