import { Minus, Plus } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { cadence, decimal } from './format.ts';
import type { FrameFormat } from './video.ts';

export interface Extraction {
  fps: number;
  frameFormat: FrameFormat;
}

const slowest = 0.1;
const fastest = 5;

const formatHints: Record<FrameFormat, string> = {
  JPEG: 'Arquivos menores',
  PNG: 'Sem perda de qualidade',
};

interface ExtractionOptionsProps {
  value: Extraction;
  onChange: (value: Extraction) => void;
}

export function ExtractionOptions({ value, onChange }: ExtractionOptionsProps) {
  const { fps, frameFormat } = value;
  const changeFps = (next: number) => {
    onChange({
      ...value,
      fps: Math.min(fastest, Math.max(slowest, Math.round(next * 10) / 10)),
    });
  };

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div role="group" aria-label="Frames por segundo">
        <p className="mb-1.5 text-sm font-medium">Frames por segundo</p>
        <div className="flex items-center gap-1 rounded-xl bg-soft p-1">
          <Button
            variant="icon"
            aria-label="Diminuir"
            disabled={fps <= slowest}
            onClick={() => {
              changeFps(fps - (fps <= 1 ? 0.1 : 0.5));
            }}
          >
            <Minus size={16} />
          </Button>
          <output className="flex-1 text-center font-semibold tabular-nums">
            {decimal(fps)}
          </output>
          <Button
            variant="icon"
            aria-label="Aumentar"
            disabled={fps >= fastest}
            onClick={() => {
              changeFps(fps + (fps < 1 ? 0.1 : 0.5));
            }}
          >
            <Plus size={16} />
          </Button>
        </div>
        <p className="mt-1.5 text-sm text-muted">{cadence(fps)}</p>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Formato</legend>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1">
          {(['JPEG', 'PNG'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={frameFormat === option}
              className={`btn ${frameFormat === option ? 'bg-raised shadow-sm' : 'text-muted'}`}
              onClick={() => {
                onChange({ ...value, frameFormat: option });
              }}
            >
              {option}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-sm text-muted">{formatHints[frameFormat]}</p>
      </fieldset>
    </div>
  );
}
