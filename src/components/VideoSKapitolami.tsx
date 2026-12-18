'use client';

/* Stránka videa /videa/<slug>: fasáda videa + seznam kapitol. Kapitola = skutečný odkaz „?t=<sekundy>“ (stejná adresa
   jako klip v JSON-LD, src/lib/videa.ts videoSchema) – na stránce ale jen spustí přehrávač od daného času.
   Přijde-li návštěvník z Googlu na „?t=…“ (klíčový moment), nastaví se začátek přehrávání; YouTube se ani tak
   nenačte bez kliknutí (bez cookie lišty, CLAUDE.md). `children` = úvod mezi videem a kapitolami (vykreslený na serveru). */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import VideoFasada from '@/components/VideoFasada';
import type { VideoZaklad } from '@/lib/videaEmbed';

type Kapitola = { cas: number; nazev: string };
const casText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function VideoSKapitolami({ video, kapitoly, delkaS, children }: {
  video: VideoZaklad;
  kapitoly: Kapitola[];
  delkaS: number;
  children?: ReactNode;
}) {
  const [start, setStart] = useState(0);
  const [prehrat, setPrehrat] = useState(false);
  const obal = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = Number(new URLSearchParams(window.location.search).get('t'));
    if (Number.isFinite(t) && t > 0 && t < delkaS) setStart(Math.floor(t));
  }, [delkaS]);

  const skoc = (cas: number) => {
    setStart(cas);
    setPrehrat(true);
    obal.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <div ref={obal} className="scroll-mt-20" data-sekce="video">
        <VideoFasada video={video} start={start} prehratZvenku={prehrat} onPrehrat={() => setPrehrat(true)} />
      </div>
      {children}
      <section className="mt-8" aria-labelledby="kapitoly">
        <h2 id="kapitoly" className="text-xl font-bold tracking-tight">Kapitoly</h2>
        <ol className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white" data-kapitoly>
          {kapitoly.map((k) => (
            <li key={k.cas}>
              <a
                href={`?t=${k.cas}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  skoc(k.cas);
                }}
                className="flex items-baseline gap-3 px-4 py-2.5 text-[15px] text-slate-800 hover:bg-teal-50/60 hover:text-teal-800"
              >
                <span className="w-12 shrink-0 font-medium tabular-nums text-teal-700">{casText(k.cas)}</span>
                <span>{k.nazev}</span>
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-slate-500">Kliknutím na kapitolu se video přehraje od daného místa (přehrávač YouTube).</p>
      </section>
    </>
  );
}
