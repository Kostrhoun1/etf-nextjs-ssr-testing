'use client';

import { useState } from 'react';
import CisloInput, { CisloHlaska, type CisloStav } from '@/components/CisloInput';
import { danZProdeje, HRANICE_23, LIMIT_HODNOTOVY } from '@/lib/danZProdeje';

const kc = (v: number) => `${Math.round(v).toLocaleString('cs-CZ').replace('-', '−')}\u00a0Kč`;

/** Kalkulačka daně z jednoho prodeje ETF. Výchozí hodnoty = příklad v návodu, výsledek je v HTML už ze serveru. */
export default function DanKalkulacka({ vychozi }: { vychozi: { nakup: number; prodej: number; poplatky: number } }) {
  const [nakup, setNakup] = useState<number | null>(vychozi.nakup);
  const [prodej, setProdej] = useState<number | null>(vychozi.prodej);
  const [poplatky, setPoplatky] = useState<number | null>(vychozi.poplatky);
  const [ostatni, setOstatni] = useState<number | null>(0);
  const [pres3, setPres3] = useState(false);
  const [stavy, setStavy] = useState<Record<string, CisloStav>>({});
  // null = nedopsané nebo neplatné číslo → žádný výsledek (pravidlo č. 1).
  const uplne = nakup != null && prodej != null && prodej > 0 && poplatky != null && ostatni != null;
  const v = uplne ? danZProdeje({ nakup, prodej, poplatky, ostatniProdeje: ostatni, pres3Roky: pres3 }) : null;

  const pole: [string, string, number | null, (n: number | null) => void, string | null][] = [
    ['dan-nakup', 'Nákup včetně poplatků', nakup, setNakup, null],
    ['dan-prodej', 'Prodej', prodej, setProdej, null],
    ['dan-poplatky', 'Poplatky za prodej', poplatky, setPoplatky, null],
    ['dan-ostatni', 'Ostatní prodeje cenných papírů v tom roce', ostatni, setOstatni, 'akcie, ETF, dluhopisy, podílové fondy – celá prodejní cena'],
  ];
  return (
    <div data-sekce="dan-kalkulacka" className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2 md:p-6">
      <div className="space-y-3">
        {pole.map(([id, popis, hodnota, nastav, pozn]) => (
          <div key={id}>
            <label htmlFor={id} className="block text-sm font-medium text-slate-700">{popis}</label>
            <div className="relative mt-1">
              <CisloInput id={id} halere onStav={(s) => setStavy((p) => (p[id] === s ? p : { ...p, [id]: s }))} value={hodnota} onValue={nastav} prazdne={id === 'dan-ostatni' || id === 'dan-poplatky' ? 0 : undefined} min={0} max={1_000_000_000} placeholder="0"
                className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 pr-10 text-base tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20" />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">Kč</span>
            </div>
            <CisloHlaska stav={stavy[id] ?? 'ok'} rozsah={'0–1\u00a0000\u00a0000\u00a0000\u00a0Kč'} />
            {pozn && <p className="mt-1 text-xs text-slate-500">{pozn}</p>}
          </div>
        ))}
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={pres3} onChange={(e) => setPres3(e.target.checked)} className="h-5 w-5 rounded border-slate-300 accent-teal-700" />
          Od nákupu do prodeje uplynuly víc než 3 roky
        </label>
      </div>
      <div aria-live="polite" className="rounded-lg bg-slate-50 p-4 md:p-5">
        {!v ? <p className="text-sm text-slate-600">{Object.values(stavy).some((x) => x === 'neplatne' || x === 'nejasne' || x === 'necele' || x === 'mimo') ? 'Opravte částku, u které je upozornění.' : 'Doplňte nákupní a prodejní cenu.'}</p> : (
          <>
            <p className="text-sm text-slate-600">Daň z prodeje</p>
            <p data-dan-vysledek className={`mt-0.5 text-3xl font-bold tabular-nums ${v.dan > 0 ? 'text-slate-900' : 'text-emerald-700'}`}>{v.nejmene ? 'nejméně ' : ''}{kc(v.dan)}</p>
            <p className="mt-1 text-sm text-slate-600">{v.zisk >= 0 ? 'Zisk' : 'Ztráta'} po poplatcích: <strong className="font-semibold text-slate-900">{kc(Math.abs(v.radky && v.zisk > 0 ? v.radky.r209 : v.zisk))}</strong></p>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              {v.duvod === 'casovy' && `Osvobozeno díky časovému testu. Prodej do přiznání neuvádíte.${v.oznamit ? ' Příjem nad 5\u00a0000\u00a0000\u00a0Kč ale musíte oznámit finančnímu úřadu ve lhůtě pro přiznání.' : ''}`}
              {v.duvod === 'hodnotovy' && `Osvobozeno: všechny vaše prodeje cenných papírů v roce nepřesáhly ${kc(LIMIT_HODNOTOVY)}. Do přiznání je neuvádíte.`}
              {v.duvod === 'zdanit' && !v.nejmene && `Neplatí ani jeden test, daní se celý zisk sazbou 15\u00a0%, ne jen část nad ${kc(LIMIT_HODNOTOVY)}.`}
              {v.duvod === 'zdanit' && v.nejmene && `Neplatí ani jeden test. Do základu daně ${kc(HRANICE_23)} je sazba 15\u00a0%, nad ním 23\u00a0%. Když máte i mzdu nebo jiné příjmy, zaplatíte víc.`}
              {v.duvod === 'ztrata' && 'Daň je nula, protože jste nevydělali. Ztrátu můžete ve stejném roce odečíst od zdanitelného zisku z jiných cenných papírů, do dalších let se nepřenáší.'}
            </p>
            {v.radky && (
              <dl className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-sm">
                {([['ř. 207 – příjmy', v.radky.r207], ['ř. 208 – výdaje', v.radky.r208], ['ř. 209 – základ daně (přenáší se na ř. 40)', v.radky.r209]] as [string, number][]).map(([t, n]) => (
                  <div key={t} className="flex justify-between gap-3"><dt className="text-slate-600">{t}</dt><dd className="whitespace-nowrap font-medium tabular-nums text-slate-900">{kc(n)}</dd></div>
                ))}
                {nakup != null && v.radky.r208 < nakup && <p className="pt-1 text-xs text-slate-500">Výdaje se do přiznání píšou nejvýš do výše příjmů, proto je na ř. 208 méně, než kolik vás nákup stál.</p>}
              </dl>
            )}
          </>
        )}
      </div>
    </div>
  );
}
