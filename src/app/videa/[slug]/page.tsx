import { Metadata } from 'next';
import Link from '@/components/Odkaz';
import { notFound } from 'next/navigation';
import { ArrowRight, ExternalLink, PlayCircle } from 'lucide-react';
import Hlavicka from '../Hlavicka';
import VideoSKapitolami from '@/components/VideoSKapitolami';
import { cestaVidea, videoSchema, watchUrl, zverejnenaVidea, VSECHNA_VIDEA, type Video } from '@/lib/videa';
import { prepisPoKapitolach, casText } from '@/lib/prepis';
import { PREPISY } from '@/data/videa';
import { drobeckySchema } from '@/lib/redakce';
import { titulek } from '@/lib/seoTitulek';

/* STRÁNKA VIDEA (watch page, 12. 2026): Google ukáže video ve výsledcích (náhled, „klíčové momenty“) jen u stránky,
   kde je video HLAVNÍM obsahem. Proto: video nahoře, H1 = název, kapitoly, celý přepis z titulků, zdroje;
   JSON-LD VideoObject s klipy (src/lib/videa.ts videoSchema). Bez cookies: YouTube až po kliknutí (VideoFasada).
   VŠECHNY díly (i budoucí) se předgenerují při buildu; před datem zveřejnění je stránka 404 a po datu ji ISR přegeneruje
   (revalidate 6 h) – díl se objeví bez nasazení. Neznámé adresy zůstávají 404 bez renderu (dynamicParams = false), takže
   boti nezakládají nové záznamy v ISR cache. Cena: ≤ 4 přegenerování denně × počet dílů (jen když je někdo načte).
   Zkoušeno lokálně 16. 12. 2026: 404 vyrenderovaná na požádání (dynamicParams) se do ISR uloží a po datu by zůstala;
   dynamické API (connection()) v takové stránce skončí chybou 500 – proto tato varianta. */
export const dynamicParams = false;
// 6 h: díl zveřejněný po buildu se objeví sám do ~6 h po datu (src/lib/videa.ts okamzikZverejneni).
export const revalidate = 21600;

export function generateStaticParams() {
  // Všechny díly, i ty se zveřejněním v budoucnu (před datem 404, po datu ISR) – viz komentář nahoře.
  return VSECHNA_VIDEA.map((v) => ({ slug: v.slug }));
}

const najdi = (slug: string): Video | undefined => zverejnenaVidea().find((v) => v.slug === slug);
const datum = (iso: string) => new Date(iso).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Europe/Prague' });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const v = najdi((await params).slug);
  if (!v) return {};
  return {
    title: titulek(v.nazev),
    description: v.metaPopis,
    alternates: { canonical: cestaVidea(v) },
    openGraph: {
      title: v.nazev,
      description: v.metaPopis,
      url: cestaVidea(v),
      type: 'video.other',
      images: [{ url: v.nahled, width: 1280, height: 720, alt: v.nazev }],
    },
    twitter: { card: 'summary_large_image', title: v.nazev, description: v.metaPopis, images: [v.nahled] },
  };
}

export default async function StrankaVidea({ params }: { params: Promise<{ slug: string }> }) {
  const v = najdi((await params).slug);
  if (!v) notFound();
  const titulky = PREPISY[v.slug];
  if (!titulky?.length) throw new Error(`video ${v.slug}: chybí přepis (src/data/videa/${v.slug}.json)`);
  const prepis = prepisPoKapitolach(titulky, v.kapitoly);
  const dalsi = zverejnenaVidea().filter((x) => x.slug !== v.slug);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(videoSchema(v, true)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(drobeckySchema([['Videa', '/videa'], [v.nazev, cestaVidea(v)]])) }} />
      <Hlavicka />

      <main id="obsah" className="max-w-3xl mx-auto px-4 pb-20">
        <nav aria-label="Drobečková navigace" className="py-3 text-xs text-slate-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-slate-700">Domů</Link><span>/</span>
          <Link href="/videa" className="hover:text-slate-700">Videa</Link><span>/</span>
          <span className="text-slate-700">Díl {v.dil}</span>
        </nav>

        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-teal-800"><PlayCircle className="h-3.5 w-3.5" aria-hidden="true" /> Video · díl {v.dil}</span>
          <span>Zveřejněno <time dateTime={v.zverejneno}>{datum(v.zverejneno)}</time></span>
          <span aria-hidden="true">·</span>
          <span>délka {v.delkaText}</span>
        </p>
        <h1 className="mt-2 text-2xl md:text-4xl font-bold tracking-tight text-balance">{v.nazev}</h1>

        <div className="mt-5">
          <VideoSKapitolami video={{ id: v.id, nazev: v.nazev, nahled: v.nahled, delkaText: v.delkaText }} kapitoly={v.kapitoly} delkaS={v.delkaS}>
            <div className="mt-6 space-y-3 text-[15px] leading-relaxed text-slate-700">
              <p className="text-slate-900">{v.popis}</p>
              {v.uvod.map((o) => <p key={o.slice(0, 40)}>{o}</p>)}
              <p className="text-sm">
                <a href={watchUrl(v.id)} className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline" rel="noopener">
                  Video na YouTube <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </p>
            </div>
          </VideoSKapitolami>
        </div>

        {/* PŘEPIS – doslovně z titulků videa (src/data/videa/<slug>.json), rozdělený podle kapitol. */}
        <section className="mt-10" aria-labelledby="prepis" data-sekce="prepis">
          <h2 id="prepis" className="text-xl font-bold tracking-tight">Přepis videa</h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Mluvené slovo z titulků videa. Čísla a slova „letos“ či „loni“ platí k datu zveřejnění ({datum(v.zverejneno)}).
          </p>
          <div className="mt-4 space-y-6">
            {prepis.map((k) => (
              <div key={k.cas}>
                <h3 className="flex items-baseline gap-2 text-base font-semibold text-slate-900">
                  <span className="font-medium tabular-nums text-teal-700">{casText(k.cas)}</span> {k.nazev}
                </h3>
                <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-slate-700">
                  {k.odstavce.map((o, i) => <p key={i}>{o}</p>)}
                </div>
              </div>
            ))}
          </div>
        </section>

        {v.fondy?.length ? (
          <section className="mt-10" aria-labelledby="fondy">
            <h2 id="fondy" className="text-xl font-bold tracking-tight">Fondy zmíněné ve videu</h2>
            <p className="mt-1.5 text-sm text-slate-500">Hledejte u brokera podle ISIN – zkratky (tickery) se na burzách liší. Aktuální poplatek, velikost a výnosy v korunách najdete na detailu fondu.</p>
            <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {v.fondy.map((f) => (
                <li key={f.isin} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 py-2.5 text-[15px]">
                  <Link href={`/etf/${f.isin}`} prefetch={false} className="font-medium text-slate-900 hover:text-teal-800 hover:underline">{f.nazev}</Link>
                  <span className="font-mono text-xs text-slate-500">{f.isin}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-10" aria-labelledby="zdroje">
          <h2 id="zdroje" className="text-xl font-bold tracking-tight">{v.zdrojeNadpis}</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600">
            {v.zdroje.map((z) => (
              <li key={z.text}>
                {z.href ? <a href={z.href} className="text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-teal-800" rel="noopener">{z.text}</a> : z.text}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-slate-500">{v.upozorneni}</p>
        </section>

        <section className="mt-10" aria-labelledby="souvisejici">
          <h2 id="souvisejici" className="text-xl font-bold tracking-tight">Víc k tématu na webu</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {v.souvisejici.map((o) => (
              <li key={o.href}>
                <Link href={o.href} className="flex h-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 hover:border-teal-300 hover:text-teal-800">
                  {o.label} <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {dalsi.length > 0 && (
          <section className="mt-10" aria-labelledby="dalsi-dily">
            <h2 id="dalsi-dily" className="text-xl font-bold tracking-tight">Další díly</h2>
            <ul className="mt-3 grid gap-4 sm:grid-cols-2">
              {dalsi.map((x) => (
                <li key={x.slug}>
                  <Link href={cestaVidea(x)} className="group block overflow-hidden rounded-xl border border-slate-200 bg-white hover:border-teal-300">
                    {/* eslint-disable-next-line @next/next/no-img-element -- předem zmenšený WebP; bez optimalizace obrázků Vercelu (free tier) */}
                    <img src={x.nahled} alt="" width={1280} height={720} loading="lazy" decoding="async" className="aspect-video w-full object-cover" />
                    <span className="block px-4 py-3">
                      <span className="block text-xs text-slate-500">Díl {x.dil} · délka {x.delkaText}</span>
                      <span className="mt-0.5 block text-sm font-semibold text-slate-900 group-hover:text-teal-800">{x.nazev}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm"><Link href="/videa" className="font-medium text-teal-700 hover:underline">Všechna videa →</Link></p>
          </section>
        )}
      </main>
    </div>
  );
}
