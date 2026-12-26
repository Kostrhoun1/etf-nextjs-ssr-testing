'use client';

import { useEffect, useState } from 'react';
import Link from '@/components/Odkaz';
import type { NavrhUs } from '@/lib/hledaniNavrh';

/* Co ukázat, když hledání nesedí přesně: oprava překlepu a evropská obdoba amerického fondu (src/lib/hledaniNavrh.ts).
   Sdílí hledání na homepage, v hlavičce, ve výběru do porovnání i prázdný srovnávač. */

export function OpravaHledani({ puvodni, oprava }: { puvodni: string; oprava?: string | null }) {
  if (!oprava) return null;
  return (
    <p data-hledani-oprava={oprava} className="border-b border-slate-100 px-3.5 py-2.5 text-sm text-slate-600">
      Na „{puvodni}“ nic nemáme. Ukazujeme výsledky pro <strong className="font-semibold text-slate-900">{oprava}</strong>.
    </p>
  );
}

export function AmerickyFondNavrh({ us, onKlik }: { us?: NavrhUs | null; onKlik?: () => void }) {
  if (!us) return null;
  return (
    <div data-hledani-us={us.ticker} className="border-b border-slate-100 bg-slate-50 px-3.5 py-3 text-left text-sm text-slate-600">
      <p><strong className="font-semibold text-slate-900">{us.ticker}</strong> je americký fond. Běžný investor v EU ho většinou koupit nemůže, chybí mu povinný dokument KID.</p>
      <p className="mt-1">
        {us.shoda === 'stejny' ? 'Evropský fond na stejný index: ' : 'Evropský fond s podobným zaměřením (jiné složení): '}
        <Link prefetch={false} href={`/etf/${us.isin}`} onClick={onKlik} className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800">{us.nazev}{us.etfTicker ? ` (${us.etfTicker})` : ''}</Link>
      </p>
    </div>
  );
}

/** Prázdný srovnávač: zeptá se hledání na opravu nebo obdobu. Volá se jen, když filtr nic nenašel. */
export function NavrhProPrazdne({ q, onOprava }: { q: string; onOprava: (oprava: string) => void }) {
  const [n, setN] = useState<{ q: string; oprava?: string | null; us?: NavrhUs | null } | null>(null);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/etf/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) setN({ q: term, oprava: d.oprava, us: d.us }); })
        .catch(() => { /* síť – zůstane jen „nic neodpovídá“ */ });
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);
  if (!n || n.q !== q.trim() || (!n.oprava && !n.us)) return null;
  return (
    <div className="mx-auto mt-4 max-w-md">
      {n.us && <div className="overflow-hidden rounded-lg border border-slate-200 [&>div]:border-0"><AmerickyFondNavrh us={n.us} /></div>}
      {n.oprava && (
        <button type="button" onClick={() => onOprava(n.oprava!)} className="min-h-[44px] rounded-lg border border-teal-600 px-4 text-sm font-medium text-teal-700 hover:bg-teal-50">
          Hledat „{n.oprava}“
        </button>
      )}
    </div>
  );
}
