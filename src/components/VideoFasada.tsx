'use client';

/* Video fasáda: na stránce jen lokální náhled (z /public/videa) a tlačítko ▶. Přehrávač z youtube-nocookie.com
   se vloží až po kliknutí – do té doby stránka nekontaktuje YouTube, ytimg ani Google (bez cookie lišty, CLAUDE.md).
   Údaje videí: src/lib/videa.ts. Kontrola „žádný YouTube požadavek před kliknutím“: scripts/prod-smoke.mjs.
   Stránka videa (/videa/<slug>) ji řídí zvenku – kapitoly spustí přehrávání od daného času (VideoSKapitolami). */

import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { embedUrl, type VideoZaklad } from '@/lib/videaEmbed';

const casText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function VideoFasada({ video, start = 0, prehratZvenku, onPrehrat }: {
  video: VideoZaklad;
  /** Začátek přehrávání v sekundách (kapitola). */
  start?: number;
  /** Řízení zvenku: přehrává se? (bez něj si fasáda stav drží sama) */
  prehratZvenku?: boolean;
  onPrehrat?: () => void;
}) {
  const [prehratVlastni, setPrehratVlastni] = useState(false);
  const prehrat = prehratZvenku ?? prehratVlastni;
  const iframe = useRef<HTMLIFrameElement>(null);

  // Po kliknutí přesunout fokus do přehrávače – uživatel klávesnice pokračuje tam, kde video běží.
  useEffect(() => {
    if (prehrat) iframe.current?.focus();
  }, [prehrat, start]);

  const s = Math.max(0, Math.floor(start));
  return (
    <figure className="m-0">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
        {prehrat ? (
          <iframe
            ref={iframe}
            src={`${embedUrl(video.id)}?autoplay=1&rel=0${s ? `&start=${s}` : ''}`}
            title={`Video: ${video.nazev}`}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => (onPrehrat ? onPrehrat() : setPrehratVlastni(true))}
            aria-label={`Přehrát video: ${video.nazev} (${video.delkaText}, YouTube)${s ? `, od ${casText(s)}` : ''}`}
            data-video={video.id}
            className="group absolute inset-0 h-full w-full cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- předem zmenšený WebP 1280×720; bez optimalizace obrázků Vercelu (free tier) */}
            <img
              src={video.nahled}
              alt=""
              width={1280}
              height={720}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
            <span className="absolute inset-0 bg-slate-900/10 transition-colors group-hover:bg-slate-900/25" aria-hidden="true" />
            <span
              className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-teal-700 text-white shadow-lg ring-4 ring-white/80 transition-transform group-hover:scale-105 group-hover:bg-teal-800 md:h-20 md:w-20"
              aria-hidden="true"
            >
              <Play className="ml-1 h-7 w-7 fill-current md:h-8 md:w-8" />
            </span>
            <span className="absolute bottom-2 right-2 rounded bg-slate-900/85 px-1.5 py-0.5 text-xs font-medium tabular-nums text-white" aria-hidden="true">
              {s ? `od ${casText(s)} · ` : ''}{video.delkaText}
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
        <span className="font-medium text-slate-900">{video.nazev}</span>
        <span className="text-xs text-slate-500">
          {prehrat ? 'Přehrává se z YouTube (youtube-nocookie.com).' : 'Po kliknutí se načte přehrávač YouTube.'}
        </span>
      </figcaption>
    </figure>
  );
}
