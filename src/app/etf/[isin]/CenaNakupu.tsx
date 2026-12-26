/* „Kolik stojí koupit tento fond“ (revize webu 22. 12. 2026): z detailu pokračovala na /kde-koupit jen 2 % zobrazení.
   Stejný model jako /kde-koupit a /srovnani-brokeru (nakladNakupu + castiPrikladu), částka 5 000 Kč.
   - DEGIRO dvě ceny: nevíme, zda je fond ve výběru ETF Selection (Tradegate 1 EUR), nebo ne (3 EUR).
   - „od“ = část nákladu neznáme (Fio směna v kurzu banky, IBKR případný poplatek burzy).
   - Dostupnost fondu u brokera NEtvrdíme (nemáme ji ověřenou). Jen fondy s eurovou burzou, mimo sídlo CH (často bez KID).
   - Odkazy bez prefetch: každý prefetch = čtení ISR navíc (limit free tieru).
   Hlídá scripts/check-fund-data.mjs (audit naklady, B3) nezávislým vzorcem z ceníků. */
import Link from '@/components/Odkaz';
import { ArrowRight } from 'lucide-react';
import { brokeriAbecedne, castiPrikladu, cenikyOverenyStr, nakladNakupu, type Kurzy } from '@/data/brokerData';
import { datumKurzu } from '@/lib/kurzCnb';
import { reviewHref } from '@/components/design-preview/brokerReviewHref';

const CASTKA = 5000;
const NB = '\u00a0';
const cislo = (v: number) => (v < 10 ? v.toLocaleString('cs-CZ', { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString('cs-CZ'));

export default function CenaNakupu({ isin, nazev, kurzy }: { isin: string; nazev: string; kurzy: Kurzy }) {
  const rady = brokeriAbecedne.flatMap((b) => {
    const n = nakladNakupu(b, CASTKA, kurzy);
    if (!n) return [];
    const c = castiPrikladu(n);
    const zaklad = c.celkem ?? c.provize;
    const mimo = b.nakup?.ostatniEtfEur != null && c.smena != null ? Math.round(b.nakup.ostatniEtfEur * kurzy.eurCzk + c.smena) : null;
    const pozn = [
      mimo != null ? 'podle burzy: Tradegate, nebo jiná'
        : c.smena == null ? 'poplatek; směna na eura je navíc v kurzu banky'
        : c.provize === 0 ? 'bez poplatku, jen směna na eura'
        : 'poplatek a směna na eura',
      b.fractional ? null : 'jen celé kusy',
    ].filter(Boolean).join(' · ');
    return [{ b, zaklad, mimo, od: c.celkem == null || n.plusBurza, pozn }];
  }).sort((x, y) => x.zaklad - y.zaklad);

  return (
    <section id="cena-nakupu" data-sekce="cena-nakupu" className="scroll-mt-28 md:scroll-mt-20 pb-10">
      <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">Kolik stojí koupit {nazev}</h2>
      <p className="mt-1 mb-4 text-sm text-slate-500 leading-relaxed">Jednorázový nákup za {CASTKA.toLocaleString('cs-CZ')}{NB}Kč na burze v eurech, včetně směny korun.</p>
      <div className="max-w-2xl rounded-xl border border-slate-200 bg-white">
        <ul className="divide-y divide-slate-100 text-sm">
          {rady.map(({ b, zaklad, mimo, od, pozn }) => (
            <li key={b.id} data-cena-nakupu={`${b.id}|${zaklad}|${mimo ?? ''}`} className="flex items-center justify-between gap-4 px-4 py-2.5">
              <span className="min-w-0">
                <Link prefetch={false} href={reviewHref[b.id]} className="font-medium text-slate-900 hover:text-teal-700">{b.name}</Link>
                <span className="block text-xs text-slate-500">{pozn}</span>
              </span>
              <strong className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-slate-900">
                {od ? 'od ' : ''}{cislo(zaklad)}{mimo != null ? ` nebo ${cislo(mimo)}` : ''}{NB}Kč
              </strong>
            </li>
          ))}
        </ul>
        <div className="border-t border-slate-100 px-4 py-3">
          <Link prefetch={false} href={`/kde-koupit?isin=${isin}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">
            Spočítat pro moji částku <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <p className="mt-2.5 text-xs text-slate-500 leading-relaxed">
            Ne každý broker nabízí každý fond, dostupnost ověřte přímo u něj. Ceníky ověřeny {cenikyOverenyStr}, kurz ČNB k{NB}{datumKurzu(kurzy)}.
          </p>
        </div>
      </div>
    </section>
  );
}
