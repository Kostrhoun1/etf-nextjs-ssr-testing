'use client';
/**
 * ODKAZ BEZ PŘEDNAČÍTÁNÍ (26. 12. 2026) – používá se všude místo `next/link`.
 *
 * Proč: `next/link` v produkci sám stáhne data cílové stránky, jakmile se odkaz objeví na obrazovce, i když na něj nikdo
 * neklikne. Detail fondu = 89 kB = ~11 jednotek čtení ISR. Změřeno na produkci: prorolování žebříčku S&P 500 bez jediného
 * kliknutí = 26 stažených stránek (20 detailů fondů), 2,1 MB, až 280 jednotek (návštěva robota na detailu ~20).
 *
 * Jak: data se začnou stahovat, až když myš na odkazu chvíli zůstane (`ZAMER_MS`; přejetí při rolování se nepočítá),
 * nebo po kliknutí. Dotyk se záměrně nepoužívá: `touchstart` nastane i při rolování prstem přes seznam fondů.
 * Vykreslené HTML (`<a href>`) je stejné jako u `next/link` – pro roboty se nic nemění.
 *
 * Výslovné `prefetch` má přednost. Hlídá `scripts/odkazy.test.mjs` a prohlížečový test `scripts/prod-smoke.mjs`.
 */
import Link from 'next/link';
import { useEffect, useRef, useState, type ComponentProps, type MouseEvent } from 'react';

const ZAMER_MS = 80;

export default function Odkaz({ prefetch, onMouseEnter, onMouseLeave, ...props }: ComponentProps<typeof Link>) {
  const [zamer, setZamer] = useState(false);
  const casovac = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(casovac.current), []);

  return (
    <Link
      {...props}
      prefetch={prefetch !== undefined ? prefetch : zamer ? null : false}
      onMouseEnter={(e: MouseEvent<HTMLAnchorElement>) => {
        onMouseEnter?.(e);
        clearTimeout(casovac.current);
        casovac.current = setTimeout(() => setZamer(true), ZAMER_MS);
      }}
      onMouseLeave={(e: MouseEvent<HTMLAnchorElement>) => {
        onMouseLeave?.(e);
        clearTimeout(casovac.current);
      }}
    />
  );
}
