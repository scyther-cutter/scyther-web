import { Upload } from 'lucide-react';
import { useState, type DragEvent, type RefObject } from 'react';
import { ScytherArt } from '../ui/brand.tsx';
import { Button } from '../ui/button.tsx';
import { ExtractionOptions } from '../videos/extraction-options.tsx';
import type { Extraction } from '../videos/video.ts';
import { useUploadManager } from './use-uploads.ts';
import { checkFiles } from './video-file.ts';

interface UploadAreaProps {
  picker: RefObject<HTMLInputElement | null>;
  onAdded: () => void;
}

export function UploadArea({ picker, onAdded }: UploadAreaProps) {
  const uploads = useUploadManager();
  const [extraction, setExtraction] = useState<Extraction>({
    fps: 1,
    frameFormat: 'JPEG',
  });
  const [dragging, setDragging] = useState(false);

  const [refusals, setRefusals] = useState<string[]>([]);

  const add = (files: FileList | null) => {
    const { accepted, refused } = checkFiles([...(files ?? [])]);
    setRefusals(refused);
    if (accepted.length === 0) return;
    uploads.add(accepted, extraction);
    onAdded();
  };

  return (
    <section
      aria-label="Enviar vídeos"
      className="relative overflow-hidden bg-band text-on-band"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!staysInside(event)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        add(event.dataTransfer.files);
      }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-band-2 [clip-path:polygon(82%_0,100%_0,100%_100%,58%_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-blade [clip-path:polygon(82%_0,82.7%_0,58.4%_100%,58%_100%)]"
      />
      <div className="relative mx-auto grid max-w-6xl px-5 py-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-8">
        <div>
          <h1 className="max-w-[11rem] text-2xl leading-tight font-bold sm:max-w-none sm:text-3xl">
            Solte o vídeo. O Scyther corta.
          </h1>
          <p className="mt-2 max-w-[11rem] text-on-band-muted sm:max-w-none">
            Você recebe os frames em um .zip e um e-mail quando terminar.
          </p>
          <div className="relative z-10 mt-6 rounded-2xl bg-surface p-4 text-text sm:p-5">
            <div
              className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border-2 border-dashed p-4 transition-colors ${dragging ? 'border-accent bg-ok-soft' : 'border-field-line'}`}
            >
              <Upload
                size={22}
                className="hidden shrink-0 text-accent sm:block"
              />
              <div className="min-w-[11rem] flex-1">
                <p className="font-semibold">
                  {dragging ? 'Pode soltar' : 'Arraste um ou mais vídeos'}
                </p>
                <p className="text-sm text-muted">Até 2 GB cada</p>
              </div>
              <Button
                className="w-full sm:w-auto"
                onClick={() => picker.current?.click()}
              >
                Escolher vídeos
              </Button>
              <input
                ref={picker}
                type="file"
                accept="video/*,.mkv"
                multiple
                hidden
                aria-label="Arquivos de vídeo"
                onChange={(event) => {
                  add(event.target.files);
                  event.target.value = '';
                }}
              />
            </div>
            {refusals.length > 0 && (
              <ul
                role="alert"
                className="mt-3 space-y-1 rounded-lg bg-danger-soft p-3 text-sm text-danger"
              >
                {refusals.map((reason, index) => (
                  <li key={index} className="wrap-break-word">
                    {reason}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5">
              <ExtractionOptions value={extraction} onChange={setExtraction} />
            </div>
          </div>
        </div>
        <ScytherArt
          flip
          className={`absolute -top-1 -right-6 h-52 transition-transform duration-300 lg:top-auto lg:right-0 lg:-bottom-6 lg:h-[24.5rem] ${dragging ? 'lg:-translate-x-6 lg:scale-105' : ''}`}
        />
      </div>
    </section>
  );
}

const staysInside = ({ currentTarget, relatedTarget }: DragEvent) =>
  currentTarget.contains(relatedTarget as Node | null);
