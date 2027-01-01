import { Metadata } from 'next';
import Link from '@/components/Odkaz';
import Hlavicka from './Hlavicka';
import { cestaVidea, zverejnenaVidea } from '@/lib/videa';
import { drobeckySchema } from '@/lib/redakce';
import { titulek } from '@/lib/seoTitulek';

/* Rozcestník videí (12. 2026). Jen odkazy na stránky videí /videa/<slug> – VideoObject má každé video jen na své
   stránce (tam je hlavním obsahem). Předgenerováno při buildu, bez DB a bez ISR; díl s datem zveřejnění po buildu
   se neukáže (src/lib/videa.ts zverejnenaVidea). */

// 6 h: nový díl se v seznamu objeví sám po datu zveřejnění bez nasazení (src/lib/videa.ts okamzikZverejneni).
export const revalidate = 21600;

const TITULEK = 'Videa o ETF: jak vybírat fondy a co říkají data';
const POPIS = 'Vzdělávací videa o ETF pohledem českého investora: jak vybírat fondy, co říkají dlouhá data a jak počítat v korunách. U každého videa kapitoly i celý přepis.';

export const metadata: Metadata = {
  title: titulek(TITULEK),
  description: POPIS,
  alternates: { canonical: '/videa' },
  openGraph: { title: TITULEK, description: POPIS, url: '/videa', type: 'website' },
};

const datum = (iso: string) => new Date(iso).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Europe/Prague' });

export default function Videa() {
  // Od nejnovějšího.
  const videa = [...zverejnenaVidea()].sort((a, b) => b.dil - a.dil);
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(drobeckySchema([['Videa', '/videa']])) }} />
      <Hlavicka />
      <main id="obsah" className="max-w-6xl mx-auto px-4 pb-20">
        <nav aria-label="Drobečková navigace" className="py-3 text-xs text-slate-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-slate-700">Domů</Link><span>/</span>
          <span className="text-slate-700">Videa</span>
        </nav>
        <h1 className="mt-2 text-3xl md:text-4xl font-bold tracking-tight">Videa o ETF</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-600">
          Vzdělávací videa o ETF pohledem českého investora – v korunách, se zdroji. U každého najdete kapitoly
          a celý přepis, takže si můžete i jen přečíst, co vás zajímá. Video se přehraje z YouTube až po kliknutí.
        </p>
        {videa.length === 0 ? (
          <p className="mt-8 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">Zatím tu žádné video není.</p>
        ) : (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-videa>
            {videa.map((v) => (
              <li key={v.slug}>
                <Link href={cestaVidea(v)} className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white hover:border-teal-300">
                  <span className="relative block">
                    {/* eslint-disable-next-line @next/next/no-img-element -- předem zmenšený WebP; bez optimalizace obrázků Vercelu (free tier) */}
                    <img src={v.nahled} alt="" width={1280} height={720} loading="lazy" decoding="async" className="aspect-video w-full object-cover" />
                    <span className="absolute bottom-2 right-2 rounded bg-slate-900/85 px-1.5 py-0.5 text-xs font-medium tabular-nums text-white">{v.delkaText}</span>
                  </span>
                  <span className="flex flex-1 flex-col px-4 py-3.5">
                    <span className="text-xs text-slate-500">Díl {v.dil} · <time dateTime={v.zverejneno}>{datum(v.zverejneno)}</time></span>
                    <span className="mt-1 font-semibold leading-snug text-slate-900 group-hover:text-teal-800">{v.nazev}</span>
                    <span className="mt-1.5 text-sm leading-relaxed text-slate-600">{v.popis}</span>
                    <span className="mt-auto pt-3 text-sm font-medium text-teal-700">Kapitoly a přepis →</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-8 text-sm text-slate-500">Vzdělávací videa, ne investiční doporučení. Minulé výnosy nezaručují budoucí.</p>
      </main>
    </div>
  );
}
