import { Metadata } from 'next';
import Link from '@/components/Odkaz';
import type { ReactNode } from 'react';
import { TrendingUp, ArrowRight, HelpCircle, ChevronDown, Info, AlertTriangle } from 'lucide-react';
import HeaderSearch from '@/components/design-preview/HeaderSearch';
import MobileMenu from '@/components/design-preview/MobileMenu';
import SiteNav from '@/components/design-preview/SiteNav';
import AktualnostDat from '@/components/design-preview/AktualnostDat';
import AutorBox from '@/components/design-preview/AutorBox';
import ResponzivniTabulka, { bunky } from '@/components/design-preview/ResponzivniTabulka';
import SouvisejiciZebricky from '@/components/design-preview/SouvisejiciZebricky';
import InvestmentDisclaimer from '@/components/SEO/InvestmentDisclaimer';
import VideoFasada from '@/components/VideoFasada';
import VideoOdkaz from '@/components/VideoOdkaz';
import { clanekSchema, drobeckySchema, ogObrazek } from '@/lib/redakce';
import { ogImage } from '@/lib/ogImage';
import { titulek } from '@/lib/seoTitulek';
import { VIDEA, jeZverejneno, proClanek } from '@/lib/videa';

/* Článek k videospeciálu „Praskne AI bublina? Co to udělá s vaším ETF“ (díl 6, YouTube 23. 12. 2026).
   HISTORICKÁ STUDIE, NE ŽIVÁ DATA: všechna čísla jsou statický text ověřený k 17. 12. 2026 (pravidlo č. 1) – nepočítá
   se z DB (revalidate 6 h je jen kvůli sekci videa – objeví se po 23. 12. 7:00 bez nasazení). Jediné zdroje čísel:
   etf-video-vyroba/finalni_videa/06-ai-special/podklady/PODKLAD-OVERENY.md (nezávislé ověření 59 tvrzení, OVERENI.md), mluvený text schváleného
   videa (podklady/zdroj-1-text-videa.txt), pravidelné investování podklady/OVERENI-DOPLNEK.md
   (kotvy Shiller, MSCI, ECB). Nic dalšího sem nepřidávat bez stejného ověření.
   Sekce videa se ukáže po zveřejnění, jen se skutečným YouTube ID (src/lib/videa.ts). */

// 6 h: sekce videa dílu 6 se objeví sama po datu zveřejnění (src/lib/videa.ts okamzikZverejneni).
export const revalidate = 21600;

const CESTA = '/ai-bublina-etf';
const NADPIS = 'Praskne AI bublina? Co to udělá s vaším ETF';
const POPIS = 'Ze 100 000 Kč v Nasdaq-100 z roku 2000 zbylo v nejhorší chvíli zhruba 12 000 Kč. Kolik AI akcií už držíte ve světovém ETF? Pět scénářů v korunách.';
/** Den, ke kterému platí čísla studie (PODKLAD-OVERENY.md). */
const DEN_DAT = '2026-12-17';

export const metadata: Metadata = {
  title: titulek(NADPIS),
  description: POPIS,
  alternates: { canonical: CESTA },
  openGraph: {
    title: NADPIS,
    description: POPIS,
    url: CESTA,
    type: 'article',
    images: [ogImage({ title: NADPIS, eyebrow: 'Co říkají data', stat: '37,7 %', statLabel: 'S&P 500 připadá na 10 největších firem (17. 12. 2026)' })],
  },
  twitter: { card: 'summary_large_image', title: NADPIS, description: POPIS },
};

const odkaz = 'font-medium text-teal-700 hover:underline';

const faqs: { q: string; a: string }[] = [
  {
    q: 'Je umělá inteligence na burze bublina?',
    a: 'Dopředu to s jistotou říct nejde. Ukazatel CAPE amerických akcií byl v listopadu 2026 38,4 a nad 40 se v historii dostal jen v letech 1999–2000 a v roce 2026. Podle ukazatele je tedy draho, drahé ale neznamená, že trh zítra spadne. Studie Greenwooda, Shleifera a Youa ukazuje, že krachu často předchází ještě další růst.',
  },
  {
    q: 'Kolik AI akcií je ve světovém ETF?',
    a: 'Deset největších akcií tvořilo k 30. 11. 2026 26,4 % indexu MSCI World a sedm technologických gigantů (Magnificent 7: Apple, Microsoft, Nvidia, Alphabet, Amazon, Meta, Tesla) podle složení fondu na tento index k 17. 12. 2026 22,6 %. V indexu S&P 500 to bylo k 17. 12. 2026 37,7 % a 31,4 %. Kdo má fond na celý vyspělý svět, drží velký kus sázky na umělou inteligenci, i když technologie nekupoval.',
  },
  {
    q: 'Co by se stalo s ETF, kdyby deset největších akcií spadlo na polovinu?',
    a: 'Jako ilustrace, ne předpověď: kdyby deset největších akcií ztratilo 50 % a zbytek trhu stál, byl by S&P 500 o 18,9 % níž a MSCI World o 13,2 % níž (váhy k 17. 12. 2026, resp. 30. 11. 2026). Ve skutečnosti by se pohnul i zbytek trhu.',
  },
  {
    q: 'Vyplatilo se po roce 2000 investovat pravidelně?',
    a: 'Kdo od března 2000 investoval 1 000 Kč měsíčně, vložil do 17. 12. 2026 celkem 322 000 Kč a měl v indexu MSCI World 1,27 mil. Kč, v S&P 500 1,81 mil. Kč a v Nasdaq-100 3,54 mil. Kč. Pod vloženými penězi byl ale naposledy v letech 2011–2012 a v březnu 2009 ztrácel u všech tří indexů přes 40 %. U fondů na Nasdaq-100 a S&P 500 je poplatek fondu v ceně, u indexu MSCI World ne.',
  },
  {
    q: 'Dají se v Česku koupit americké fondy QQQ, SPY nebo SMH?',
    a: 'Běžný český investor tyto americké fondy zpravidla koupit nemůže. Dostupné jsou jejich evropské obdoby, takzvané UCITS ETF na stejné nebo podobné indexy. Čísla v článku jsou spočítaná na indexech a amerických fondech, protože evropské obdoby vznikly až od roku 2009. Evropské polovodičové fondy navíc mohou sledovat jiný index než SMH, výnosy se na ně proto nedají přenést 1 : 1.',
  },
];

function Sekce({ id, nadpis, children }: { id: string; nadpis: string; children: ReactNode }) {
  return (
    <section data-sekce={id} className="mt-10 text-[15px] text-slate-700 leading-relaxed space-y-3">
      <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">{nadpis}</h2>
      {children}
    </section>
  );
}

function Zdroj({ children }: { children: ReactNode }) {
  return <p className="text-xs text-slate-500 leading-relaxed">{children}</p>;
}

const DVERE: { n: number; nazev: string; text: ReactNode; etf: ReactNode }[] = [
  {
    n: 1,
    nazev: 'Technologie uspěje, ale cena praskne',
    text: (
      <>
        Čtyři technologičtí giganti plánují na rok 2026 do datových center podle svých plánů přes 700 miliard dolarů. V březnu 2000 byla
        nejcennější firmou světa Cisco, která dodávala „lopaty“ internetu, jako dnes Nvidia umělé inteligenci. Do dvou a půl
        roku ztratila skoro 90 % a v roce 2001 svítilo jen asi 5 % položených optických vláken. Internet přesto vyhrál.
      </>
    ),
    etf: <>Slabé místo světového fondu je soustředění: při pádu deseti největších firem na polovinu (a beze změny zbytku) by byl S&amp;P 500 o 18,9 % níž a MSCI World o 13,2 % níž.</>,
  },
  {
    n: 2,
    nazev: 'Revoluce přijde, jen pomaleji',
    text: (
      <>
        Když americké továrny přecházely na elektřinu, produktivita průmyslu skoro tři desetiletí přešlapovala, pak rostla přes
        5 % ročně. Drahé akcie by mezitím mohly roky zklamávat.
      </>
    ),
    etf: <>Fond na celý svět má technologií méně než S&amp;P 500, takové zklamání by ho nejspíš zasáhlo méně.</>,
  },
  {
    n: 3,
    nazev: 'Umělá inteligence jako elektřina, jen rychleji',
    text: (
      <>
        Podle scénářů OECD by mohl v Americe a Británii výrazně zrychlit růst produktivity práce. Věda už zrychlila: za
        AlphaFold, který předpověděl tvar skoro všech známých bílkovin, přišla Nobelova cena. Vydělat by mohli „prodavači lopat“
        – čipy, cloud, elektřina – a v Česku se v Kutné Hoře vyrábějí superpočítače a v Pardubicích se chystá výroba serverů pro
        umělou inteligenci. Prohrát mohou firmy, jejichž práci AI zlevní: akcie Salesforce a Adobe v roce 2026 do konce března ztratily
        zhruba třetinu.
      </>
    ),
    etf: <>Zrcadlo prvních dveří: kdyby deset největších akcií vyrostlo o polovinu a zbytek stál, byl by S&amp;P 500 zhruba o 19 % výš a svět o 13 %. Index vítěze hádat nemusí – v roce 1900 tvořily železnice přes 60 % americké burzy, dnes asi 1 %.</>,
  },
  {
    n: 4,
    nazev: 'Stroje zvládnou většinu práce u počítače',
    text: (
      <>
        Podle popisné studie Stanfordu (8/2026) je mladých Američanů v nejvíc zasažených profesích, například programátorů, o 19 %
        méně, než kdyby jejich počet rostl jako jinde – hlavně se jich méně nabírá. Podle jiné studie po spuštění ChatGPT (2022) porazily
        akcie firem, jejichž práci AI zvládne, za dva týdny ostatní o 5 %. V Česku se podle ČNB může dnešní AI dotknout necelé
        čtvrtiny pracovních úkolů. Při britské průmyslové revoluci rostlo šedesát let to, kolik dělník vyrobí, mnohem rychleji
        než jeho mzda a podíl kapitálu na příjmech země se zdvojnásobil; teprve pak mzdy dohnaly. Opakovat se to nemusí.
      </>
    ),
    etf: <>Podíl na kapitálu je i ETF. Jenže kterých firem? Celý výnos americké burzy nad bezrizikovým úrokem od roku 1926 obstarala asi 4 % firem (H. Bessembinder) a které to budou teď, dopředu neví nikdo.</>,
  },
  {
    n: 5,
    nazev: 'Umělá inteligence předčí lidi ve všem',
    text: (
      <>
        Šéfové AI firem, třeba Dario Amodei nebo Sam Altman, mluví o pár letech, ale mají na tom zájem. Prognostici na webu
        Metaculus čekají obecnou umělou inteligenci kolem roku 2030 (čteno 18. 12. 2026) a výzkumníci AI v průzkumech AI Impacts
        posunuli padesátiprocentní šanci z roku 2061 na rok 2042 (názor, ne měření). V roce 2025 AI od Googlu oficiálně získala zlatou medaili na Mezinárodní
        matematické olympiádě. V modelu ekonomů Korinka a Suha by pak ekonomika rostla zhruba 18 % ročně místo 2 %; mzdy by
        v nejrychlejší variantě po třech letech zkolabovaly, ale zůstanou-li lidem úkoly, které stroje nezvládnou, mohou růst dál.
      </>
    ),
    etf: <>Zisky by rostly, ale podle Chowa, Halperina a Mazlishe i reálné úroky, takže dopad na akcie je nejasný. Z dnešních úroků podle nich plyne, že trh obecnou AI do deseti let nečeká. Kdyby se AI vymkla kontrole, neměly by cenu akcie ani nic jiného – tohle žádný fond nezajistí.</>,
  },
];

export default function AiBublinaEtf() {
  const video = VIDEA.aiBublina;
  const faqSchema = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(drobeckySchema([['Co říkají data', '/co-rikaji-data'], ['AI bublina a ETF', CESTA]])) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(clanekSchema({ cesta: CESTA, nadpis: NADPIS, popis: POPIS, obrazek: ogObrazek(metadata) })) }} />
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex items-center justify-center w-7 h-7 rounded-md bg-teal-700 text-white"><TrendingUp className="w-4 h-4" strokeWidth={2.5} /></span>
            ETF průvodce.cz
          </Link>
          <MobileMenu />
          <SiteNav />
          <HeaderSearch />
        </div>
      </header>

      <main id="obsah" className="max-w-3xl mx-auto px-4 pb-20">
        <nav aria-label="Drobečková navigace" className="py-3 text-xs text-slate-500 flex items-center gap-1.5">
          <Link href="/" className="hover:text-slate-700">Domů</Link><span>/</span>
          <Link href="/co-rikaji-data" className="hover:text-slate-700">Co říkají data</Link><span>/</span>
          <span className="text-slate-700">AI bublina a ETF</span>
        </nav>

        <h1 className="mt-2 text-3xl md:text-4xl font-bold tracking-tight text-balance">{NADPIS}</h1>
        <AktualnostDat datum={new Date(`${DEN_DAT}T12:00:00Z`)} className="mt-3" />

        <div className="mt-5 text-[15px] text-slate-700 leading-relaxed space-y-3">
          <p>
            Představte si investora, který 27. března 2000 vloží 100 000 Kč do technologických gigantů americké burzy, do indexu
            Nasdaq-100. Internet mění svět a všichni to vědí. Měli pravdu – jenže v listopadu 2008 měl tenhle investor ze sta tisíc
            korun <strong>zhruba dvanáct tisíc</strong> a na svých sto tisíc se poprvé vrátil až <strong>po 18,2 roku</strong>.
          </p>
          <p>
            Dnes se stejně mluví o umělé inteligenci. Ukážeme, jak to dopadlo posledně, kolik AI akcií už nejspíš máte ve světovém
            ETF, i když jste je nikdy nekoupili, a co z historie plyne pro pravidelné vklady v korunách. Všechna čísla platí
            k 17. 12. 2026, pokud není uvedeno jinak, a korunová čísla jsou přepočtená kurzy ČNB.
          </p>
        </div>

        <div className="mt-6 rounded-xl border border-teal-200 bg-teal-50/60 p-5">
          <p className="text-sm font-semibold text-teal-900">Ve zkratce</p>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-700 leading-relaxed list-disc pl-5">
            <li>Deset největších akcií tvoří 37,7 % indexu S&amp;P 500 (17. 12. 2026) a 26,4 % indexu MSCI World (30. 11. 2026) – sázku na AI drží i světový fond.</li>
            <li>Technologie může vyhrát, a investor, který za ni zaplatí příliš, přesto prodělat. Bublinu jde tušit, načasovat skoro ne.</li>
            <li>Kdo od března 2000 investoval 1 000 Kč měsíčně a v roce 2009 neprodal, měl k 17. 12. 2026 zhruba čtyř- až jedenáctinásobek vložených peněz podle indexu.</li>
            <li>Pět scénářů pro AI bez pravděpodobností – ty nikdo ověřitelně nespočítal.</li>
          </ul>
        </div>

        <Sekce id="investor-2000" nadpis="Investor z března 2000: měl pravdu, a stejně čekal 18 let">
          <p>
            Po splasknutí internetové bubliny ztratil Nasdaq-100 (s dividendami) od vrcholu ke dnu v dolarech 83,0 %. Pro českého
            investora to bylo ještě horší, protože koruna k tomu posilovala: v korunách propad dosáhl 85,6 %. Široké indexy padaly
            méně a v dolarech se vrátily rychleji – v korunách ale i ony čekaly přes 14 let.
          </p>
          <ResponzivniTabulka
            className="mt-4"
            popis="Propad po roce 2000 a doba do prvního návratu na vrchol v dolarech a v korunách"
            sloupce={[
              { nazev: 'Index (s dividendami)' },
              { nazev: 'Propad v USD', zarovnani: 'right' },
              { nazev: 'Propad v Kč', zarovnani: 'right' },
              { nazev: 'Zpět na vrcholu v USD', nazevKarta: 'Zpět v USD', zarovnani: 'right' },
              { nazev: 'Zpět na vrcholu v Kč', nazevKarta: 'Zpět v Kč', zarovnani: 'right' },
            ]}
            radky={[
              { key: 'ndx', zvyraznit: true, bunky: bunky('Nasdaq-100', '−83,0 %', '−85,6 %', '14,9 roku', '18,2 roku') },
              { key: 'sp', bunky: bunky('S&P 500', '−47,4 %', '−60,9 %', '6,1 roku', '14,2 roku') },
              { key: 'world', bunky: bunky('MSCI World (net)', '−49,8 %', '−62,0 %', '6,0 roku', '14,4 roku') },
            ]}
          />
          <Zdroj>
            Propad = od vrcholu internetové bubliny ke dnu v roce 2002. Investor, který koupil Nasdaq-100 27. 3. 2000, byl v korunách
            nejhlouběji až 20. 11. 2008 (−87,7 %), proto mu ze 100 000 Kč zbylo zhruba 12 000 Kč. „Zpět na vrcholu“ = poprvé; potom indexy ještě klesly (Nasdaq-100
            v korunách se definitivně vrátil 5. 2. 2019, S&amp;P 500 v dolarech v prosinci 2011). Nasdaq-100 = fond QQQ, S&amp;P 500
            s dividendami, MSCI World net (dividendy po srážkové dani). Kurzy ČNB, výpočet etfpruvodce.cz, nezávisle přepočteno.
            Data k 17. 12. 2026.
          </Zdroj>
          <p>
            Proč to trvalo tak dlouho a proč je v korunách návrat delší, rozebíráme v článku{' '}
            <Link href="/jak-dlouho-v-minusu" className={odkaz}>Jak dlouho můžete být v minusu</Link>.
          </p>
        </Sekce>

        <Sekce id="ai-horecka" nadpis="Dnešní AI horečka v korunách">
          <p>
            Od konce roku 2022, kdy začala horečka kolem umělé inteligence, rostly nejvíc polovodiče – čipy, na kterých AI běží.
            Polovodičový fond SMH za necelé čtyři roky v korunách vyrostl skoro na pětinásobek.
          </p>
          <ResponzivniTabulka
            className="mt-4"
            popis="Výnos v korunách od 30. 12. 2022 do 17. 12. 2026"
            sloupce={[
              { nazev: 'Index nebo fond' },
              { nazev: 'Výnos v Kč (30. 12. 2022 → 17. 12. 2026)', nazevKarta: 'Výnos v Kč', zarovnani: 'right' },
            ]}
            radky={[
              { key: 'smh', zvyraznit: true, bunky: bunky('Polovodiče (fond SMH)', '+373 %') },
              { key: 'soxx', bunky: bunky('Polovodiče (fond SOXX)', '+299 %') },
              { key: 'ndx', bunky: bunky('Nasdaq-100', '+159 %') },
              { key: 'sp', bunky: bunky('S&P 500', '+99 %') },
              { key: 'world', bunky: bunky('MSCI World', '+90 %') },
            ]}
          />
          <Zdroj>
            Včetně dividend, přepočteno kurzy ČNB. SMH a SOXX jsou americké fondy – v Česku jsou dostupné evropské (UCITS)
            polovodičové fondy, které mohou sledovat jiný index (např. MSCI), výnosy se na ně proto nedají přenést 1 : 1. Data k 17. 12. 2026.
          </Zdroj>
          <p>
            Poctivě: start těsně před rallye je jeden z nejlepších možných okamžiků.
            Důležitější je, kdo ty výnosy táhl.
          </p>
        </Sekce>

        <Sekce id="koncentrace" nadpis="Sázka na AI, kterou už držíte">
          <p>
            Fond na celý svět vypadá jako opak sázky na technologie. Jenže index MSCI World, který má přes 1 200 firem, dává deseti
            největším akciím přes čtvrtinu peněz. Jsou mezi nimi Nvidia, Microsoft, Alphabet nebo Meta. Takzvaných Magnificent 7 je sedm technologických gigantů:
            Apple, Microsoft, Nvidia, Alphabet, Amazon, Meta a Tesla.
          </p>
          <ResponzivniTabulka
            className="mt-4"
            popis="Podíl největších firem v indexech S&P 500 a MSCI World"
            sloupce={[
              { nazev: 'Podíl v indexu' },
              { nazev: 'S&P 500 (17. 12. 2026)', nazevKarta: 'S&P 500', zarovnani: 'right' },
              { nazev: 'MSCI World (30. 11. 2026)', nazevKarta: 'MSCI World', zarovnani: 'right' },
            ]}
            radky={[
              { key: 'top10', zvyraznit: true, bunky: bunky('10 největších akcií', '37,7 %', '26,4 %') },
              { key: 'mag7', bunky: bunky('Magnificent 7', '31,4 %', '22,6 % (17. 12.)') },
              { key: 'usa', bunky: bunky('Americké firmy', 'celý index', '72,9 %') },
            ]}
          />
          <Zdroj>
            Složení S&amp;P 500 k 17. 12. 2026 (Alphabet A a C sloučené). MSCI World: 10 největších akcií a podíl USA podle factsheetu
            MSCI k 30. 11. 2026 (Alphabet A a C jako dvě položky); Magnificent 7 (Apple, Microsoft, Nvidia, Alphabet, Amazon, Meta,
            Tesla) v MSCI World podle složení fondu iShares na tento index k 17. 12. 2026; podle factsheetu MSCI k 30. 11. 2026
            to bylo 23,4 %.
          </Zdroj>

          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><AlertTriangle className="w-4 h-4" aria-hidden="true" /> Ilustrace, ne předpověď</p>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">
              Kdyby deset největších akcií spadlo na polovinu a zbytek trhu stál, byl by S&amp;P 500 o <strong>18,9 %</strong> níž
              a MSCI World o <strong>13,2 %</strong> níž. Ve skutečnosti by se při takovém pádu nejspíš pohnul i zbytek trhu –
              výpočet jen ukazuje, kolik váží soustředění do několika firem.
            </p>
          </div>
        </Sekce>

        <Sekce id="cape" nadpis="Je AI bublina drahá? Ukazatel CAPE">
          <p>
            Ekonom Robert Shiller dělí cenu amerických akcií průměrným ročním ziskem firem za posledních deset let.
            Když vyjde 38, platíte za každou korunu průměrného zisku 38 korun. V listopadu 2026 to bylo <strong>38,4</strong>,
            v roce 2026 nejvýš 41,1 (srpen). Historické maximum je 44,2 (prosinec 1999) a průměr od roku 1881 je 17,8.
          </p>
          <p>
            Nad 40 se ukazatel dostal jen ve dvou obdobích: v bublině kolem roku 2000 a v roce 2026. Podle tohoto ukazatele je tedy
            draho. Drahé ale neznamená, že to zítra spadne.
          </p>
          <Zdroj>R. Shiller, měsíční data CAPE (stav 12/2026).</Zdroj>
        </Sekce>

        <Sekce id="historie" nadpis="Jak dopadly předchozí technologické revoluce">
          <ul className="space-y-2 list-disc pl-5">
            <li>
              <strong>Železnice v Británii:</strong> ve 40. letech 19. století měnily zemi a lidé kupovali železniční akcie. Mezi
              červencem 1845 a říjnem 1849 spadl jejich index o 64 % (A. Odlyzko).
            </li>
            <li>
              <strong>Automobilky v USA:</strong> v roce 1909 vyrábělo auta 272 firem, v roce 1941 jich zbylo devět (S. Klepper).
            </li>
            <li>
              <strong>Internet:</strong> Nasdaq-100 po roce 2000 ztratil v dolarech 83 %.
            </li>
          </ul>
          <p>
            Technologie vyhraje, ale kdo nakoupí v horečce, často čeká dlouhé roky. Má to ale zvrat: podle ročenky Dimsona, Marshe
            a Stauntona (2026) vydělával americký technologický sektor za posledních 29 let, včetně bubliny i krachu,{' '}
            <strong>14,1 % ročně</strong>, celý americký trh 10,0 %. Sektor jako celek tedy trh porazil. Jak dopadl investor, který
            koupil Nasdaq-100 na vrcholu, ukážeme níž.
          </p>
          <p>
            A ještě jeden příběh. Ekonom Jeremy Siegel srovnal technologickou hvězdu IBM s ropnou firmou Standard Oil. IBM rostla
            ve všech ukazatelích rychleji, a přesto za víc než půl století vydělala akcionářům o něco méně: 13,8 % ročně proti
            14,4 %. Investoři za její růst zaplatili příliš. Nejde tedy jen o to, jestli technologie uspěje, ale i o cenu, kterou
            za ni zaplatíte.
          </p>
        </Sekce>

        <Sekce id="poznat-bublinu" nadpis="Dá se bublina poznat dopředu?">
          <p>
            Ekonomové Greenwood, Shleifer a You (Journal of Financial Economics, 2019; čísla níže z pracovní verze 2016) prošli americká odvětví od roku 1926. Krach
            pro ně znamená pád aspoň o 40 % během dvou let.
          </p>
          <ul className="space-y-1.5 list-disc pl-5">
            <li>Když odvětví za dva roky vyrostlo o 100 % víc než trh, přišel krach zhruba v polovině případů (54 %).</li>
            <li>Po růstu o 150 % víc než trh už zhruba ve čtyřech případech z pěti (81 %) a průměrný výnos za další dva roky byl záporný (−15 %).</li>
            <li>Krachu často předcházel ještě další růst. Kdo prodal příliš brzy, přišel o něj.</li>
          </ul>
          <p>
            Bublinu tedy jde tušit, ale načasovat se skoro nedá. Varují i instituce: britská centrální banka (Bank of England,
            7/2026) upozornila na stále vysoké riziko prudké korekce akcií a Mezinárodní měnový fond (zpráva o finanční stabilitě
            10/2026) označil korekci cen aktiv spojených s AI za hlavní riziko.
          </p>
        </Sekce>

        <Sekce id="kolik-prinese" nadpis="Kolik umělá inteligence opravdu přinese">
          <p>
            V programování revoluce probíhá už teď. Podle šéfa Googlu Sundara Pichaie (4/2026) v roce 2026 tři čtvrtiny nového kódu firmy píše
            umělá inteligence a inženýři ho kontrolují a schvalují (tvrzení firmy). V Česku AI používá přes třetinu firem (ČSÚ,
            11/2026). Měření v zákaznické podpoře ukázalo produktivitu vyšší o 15 % (Brynjolfsson a kol., 2025).
          </p>
          <p>
            V celé ekonomice zatím skoro vidět není a odhady se rozcházejí víc než stonásobně. Na dopad na HDP zhruba za deset let:
          </p>
          <ul className="space-y-1.5 list-disc pl-5">
            <li>D. Acemoglu (MIT, 2024): zhruba +1,1 % HDP,</li>
            <li>Mezinárodní měnový fond (WP/25/76): +1,3 až 4 %,</li>
            <li>modelové scénáře Korinka a Suha pro obecnou umělou inteligenci: +100 až 300 % (krajní modelový scénář).</li>
          </ul>
          <p>
            Revoluce v IT je skutečná. Pro investora je ale otázka jiná: kdo na ní vydělá a kolik za to zaplatíte.
          </p>
        </Sekce>

        <Sekce id="scenare" nadpis="Pět scénářů: co by udělaly s vaším ETF">
          <p>
            Nejsou to předpovědi a pravděpodobnosti nikdo ověřitelně nespočítal – to platí pro všech pět stejně. První dva jsou
            známé z historie, další tři počítají s tím, že umělá inteligence změní svět od základů.
          </p>
          <ol className="mt-4 space-y-3">
            {DVERE.map((d) => (
              <li key={d.n} className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="font-semibold text-slate-900">
                  <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-xs text-white">{d.n}</span>
                  {d.nazev}
                </p>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{d.text}</p>
                <p className="mt-2 text-sm text-slate-800 leading-relaxed"><strong className="text-teal-800">Co s ETF:</strong> {d.etf}</p>
              </li>
            ))}
          </ol>
          <p>
            Za všemi dveřmi se opakují dvě věci. Technologie může vyhrát, a investoři přesto prodělat, když zaplatí příliš. A vítěze
            předem nikdo nezná. Čím víc umělá inteligence změní, tím víc podle modelů záleží na tom, kdo vlastní kapitál.
          </p>
        </Sekce>

        <Sekce id="koruna" nadpis="Koruna: jednou ztráty zesílila, jindy zmírnila">
          <p>
            Za koruny kupujete akcie v dolarech, takže na výsledek dopadá i kurz. Po roce 2000 ztráty zesílil: dolar zlevnil
            z 36,74 Kč v březnu 2000 na 28,68 Kč v březnu 2003, o 22 %. S&amp;P 500 se proto v dolarech poprvé vrátil na vrchol za
            6,1 roku, v korunách až za 14,2 roku.
          </p>
          <p>
            V krizi 2007–2009 to bylo naopak: v panice dolar posílil a propad S&amp;P 500 (s dividendami, od vrcholu ke dnu) byl
            v korunách 52,9 %, v dolarech 55,3 %. A v roce 2025 přinesl S&amp;P 500 v korunách jen +0,2 %, protože dolar zlevnil
            o 14,9 %. Koruna tedy není spolehlivý štít ani spolehlivá past.{' '}
            <Link href="/menove-riziko-etf" className={odkaz}>Víc o měnovém riziku</Link> ·{' '}
            <Link href="/kurzovy-dopad" className={odkaz}>kalkulačka kurzového dopadu</Link>
          </p>
        </Sekce>

        <Sekce id="pravidelne" nadpis="Pravidelné investování od března 2000">
          <p>
            Mnozí investoři nevkládají najednou, ale pravidelně. Proto jsme spočítali 1 000 Kč každý měsíc od března 2000, do
            Nasdaq-100, do S&amp;P 500 a do celého vyspělého světa. Ani pravidelnost nepomohla hned: v březnu 2009 byl takový
            investor u všech tří indexů o víc než 40 % pod vloženými penězi. Kdo tehdy prodal, ztrátu zafixoval.
          </p>
          <ResponzivniTabulka
            className="mt-4"
            popis="Pravidelná investice 1 000 Kč měsíčně od března 2000 do 17. 12. 2026"
            sloupce={[
              { nazev: 'Index' },
              { nazev: 'Hodnota 17. 12. 2026', nazevKarta: 'Hodnota 17. 12. 2026', zarovnani: 'right' },
              { nazev: 'Násobek vkladů', nazevKarta: 'Násobek', zarovnani: 'right' },
              { nazev: 'Průměrně ročně (XIRR)', zarovnani: 'right' },
              { nazev: '9. 3. 2009 proti vkladům', nazevKarta: '9. 3. 2009', zarovnani: 'right' },
              { nazev: 'Naposledy v minusu', zarovnani: 'right' },
            ]}
            radky={[
              { key: 'ndx', bunky: bunky('Nasdaq-100 (QQQ)', '3,54 mil. Kč', '×11,0', '15,0 %', '−42 %', '2. 9. 2011') },
              { key: 'sp', bunky: bunky('S&P 500 (SPY)', '1,81 mil. Kč', '×5,6', '11,1 %', '−46 %', '21. 12. 2011') },
              { key: 'world', zvyraznit: true, bunky: bunky('MSCI World (net)', '1,27 mil. Kč', '×4,0', '9,0 %', '−44 %', '21. 5. 2012') },
            ]}
          />
          <Zdroj>
            Vklad 1 000 Kč první obchodní den v USA každého měsíce od 3/2000, celkem 322 vkladů = 322 000 Kč. Kurz ČNB v den nákupu,
            hodnota počítaná denně v Kč. Bez daní a poplatků brokera; u fondů QQQ a SPY je poplatek fondu v ceně, u indexu MSCI
            World není. XIRR = průměrný roční výnos s ohledem na to, kdy který vklad přišel. „Naposledy v minusu“ = poslední den, kdy hodnota
            byla pod vloženými penězi. MSCI World net = s dividendami po srážkové dani. Nezávisle ověřeno (Shillerova data, oficiální
            měsíční řada MSCI, kurzy ECB). Data k 17. 12. 2026.
          </Zdroj>
          <p>
            Naposledy v minusu byl pravidelný investor v letech 2011–2012, tedy zhruba po 11,5–12 letech od prvního vkladu. Pak se
            to obrátilo. Že vyjde nejlépe právě Nasdaq-100, se ale vědělo až zpětně: index průběžně vyřazuje poražené firmy.
            Vlastní období a složení si můžete vyzkoušet v <Link href="/backtest" className={odkaz}>backtestu v korunách</Link>.
          </p>
        </Sekce>

        <Sekce id="zvrat" nadpis="Jak dopadl investor z roku 2000">
          <p>
            A co investor, který 27. 3. 2000 vložil 100 000 Kč najednou? Jeho sto tisíc v Nasdaq-100 mělo k 17. 12. 2026 hodnotu asi{' '}
            <strong>419 tisíc Kč</strong>. Nasdaq-100 tak předehnal celý vyspělý svět (MSCI World), který by ze stejných peněz udělal 318 tisíc.
            Jenže kdo ve stejný den koupil obyčejný S&amp;P 500, měl <strong>470 tisíc</strong>. (Nasdaq-100 a S&amp;P 500 jsou
            fondy QQQ a SPY po poplatku fondu, MSCI World je index bez poplatku.)
          </p>
          <p>
            Ani vítězná technologie koupená na vrcholu tedy nebyla nejlepší sázkou a zvrat z historie platí jen napůl: svět předehnal,
            S&amp;P 500 ne. A rozdíl mezi S&amp;P 500 a světem neudělaly
            technologie, ale Amerika, která po roce 2009 utekla zbytku světa (<Link href="/sp500-nebo-cely-svet" className={odkaz}>S&amp;P 500, nebo celý svět?</Link>).
          </p>
          <p>
            Pozor na zpětné zrcátko. V roce 1989 se sázelo na Japonsko: jeho cenový index Nikkei 225 pak v jenech ztratil 81,9 %
            a na vrchol se vrátil po 34 letech (22. 2. 2024). Tentokrát to s technologiemi dobře dopadlo. Pravidlo to není.
          </p>
        </Sekce>

        <Sekce id="co-bychom-udelali" nadpis="Co bychom udělali my">
          <p className="text-sm text-slate-500">Není to doporučení, jen jak čteme data. Každý máte jiný horizont i jiné výdaje.</p>
          <ol className="space-y-2.5 list-decimal pl-5">
            <li><strong>Drželi bychom široký index na celý svět.</strong> Nikdo neví, kdo na umělé inteligenci vydělá, a index vítěze hádat nemusí.</li>
            <li><strong>Nepřidávali bychom k tomu ještě sázku na AI navíc.</strong> Ve světovém fondu drží deset největších akcií přes čtvrtinu peněz a po prudkém růstu celého odvětví podle studie často přišel krach.</li>
            <li><strong>Do akcií jen peníze, které dlouho nebudeme potřebovat.</strong> Deset let nemusí stačit – celý svět se v korunách po roce 2000 poprvé vrátil až po 14 letech.</li>
            <li><strong>Investovali bychom pravidelně a v panice neprodávali.</strong> Kdo od roku 2000 vkládal pravidelně a v roce 2009 neprodal, měl k 17. 12. 2026 podle indexu zhruba čtyř- až jedenáctinásobek vložených peněz.</li>
            <li><strong>Kurz koruny bychom nehádali.</strong> Jednou ztráty zvětšil, jindy zmírnil.</li>
          </ol>
          <p>
            Bublina, nebo revoluce? Klidně obojí – železnice i internet byly obojím zároveň. Hlavní otázka tedy není, jestli umělá
            inteligence změní svět, ale jestli vydržíte cestu. Investor z roku 2000 měl o internetu pravdu, a stejně mu ze sta tisíc
            chvíli zbylo dvanáct.
          </p>
          <p className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              Počítáme na indexech a amerických fondech (QQQ, SPY, SMH), protože evropské obdoby vznikly až od roku 2009. Český
              investor kupuje evropské UCITS ETF na stejné nebo podobné indexy – srovnání najdete ve{' '}
              <Link href="/srovnani" className={odkaz}>srovnávači ETF</Link> s výnosy v korunách.
            </span>
          </p>
        </Sekce>

        {/* Video díl 6 – fasáda: YouTube až po kliknutí; VideoObject má jen stránka videa /videa/<slug>. Neukáže se, dokud
            díl nemá skutečné YouTube ID a není po zveřejnění (src/lib/videa.ts jeZverejneno). */}
        {jeZverejneno(VIDEA.aiBublina) && (
          <section className="mt-10" data-sekce="video">
            <h2 className="text-xl md:text-2xl font-bold tracking-tight">Raději video?</h2>
            <p className="mt-1.5 text-sm text-slate-600">Celý příběh investora z roku 2000 a pět scénářů pro AI ve videu ({video.delkaText}).</p>
            <div className="mt-3">
              <VideoFasada video={proClanek(video)} />
              <VideoOdkaz video={video} />
            </div>
          </section>
        )}

        <section className="mt-10 grid gap-3 sm:grid-cols-2">
          {[
            ['/jak-dlouho-v-minusu', 'Jak dlouho můžete být v minusu?', 'Návrat po propadech v korunách i po inflaci.'],
            ['/sp500-nebo-cely-svet', 'S&P 500, nebo celý svět?', 'Co vydělalo víc v korunách.'],
            ['/svetove-etf-indexy', 'Světové indexy', 'MSCI World, FTSE All-World, ACWI a S&P 500.'],
            ['/backtest', 'Backtest portfolia', 'Vlastní složení na historických datech v Kč.'],
          ].map(([href, t, p]) => (
            <Link key={href} href={href} className="group rounded-lg border border-slate-200 bg-white p-4 hover:border-teal-300">
              <span className="flex items-center justify-between text-sm font-semibold text-slate-900">{t}<ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700" /></span>
              <span className="mt-1 block text-xs text-slate-500">{p}</span>
            </Link>
          ))}
        </section>

        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight"><HelpCircle className="w-5 h-5 text-teal-700" /> Časté dotazy</h2>
          <div className="mt-3 space-y-2">
            {faqs.map((f) => (
              <details key={f.q} className="group rounded-lg border border-slate-200 bg-white p-4">
                <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-medium text-slate-900 list-none">{f.q}<ChevronDown className="w-4 h-4 shrink-0 text-slate-400 group-open:rotate-180 transition-transform" aria-hidden="true" /></summary>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section data-sekce="metodika" className="mt-8 rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-500 leading-relaxed space-y-1.5">
          <p className="font-semibold text-slate-700">Metodika a zdroje (data k 17. 12. 2026)</p>
          <p>
            Výnosy v korunách včetně dividend: ceny fondů a indexů (Nasdaq-100 = QQQ, S&amp;P 500, MSCI World net, polovodiče =
            SMH a SOXX) přepočtené kurzy ČNB; období 30. 12. 2022 → 17. 12. 2026 a nákup 27. 3. 2000. Výpočet etfpruvodce.cz,
            nezávisle přepočteno a ověřeno proti oficiálním datům MSCI, Shillerovým datům a kurzům ECB.
          </p>
          <p>
            Koncentrace: složení S&amp;P 500 k 17. 12. 2026, MSCI World factsheet k 30. 11. 2026. CAPE: R. Shiller, měsíční
            data. Historie: A. Odlyzko (2010), S. Klepper (2001), Dimson, Marsh, Staunton – Global Investment Returns Yearbook 2026,
            J. Siegel (2005), H. Bessembinder (JFE, 2018), W. Nordhaus (NBER, 2004), R. Allen – Engelsova pauza (2009). Cisco: ceny
            Yahoo Finance, výpočet etfpruvodce.cz; optická vlákna: dobový tisk (New York Times, 2001). AI v praxi: Google, S. Pichai
            (4/2026, tvrzení firmy); ČSÚ (11/2026, AI ve firmách); IMO 2025. Práce a firmy: Stanford (8/2026, zaměstnanost mladých);
            ČNB (2026); Salesforce a Adobe (Yahoo Finance, 2026); Foxconn (Lupa, 2026). Bubliny: Greenwood, Shleifer, You, JFE (2019); Bank of England FSR 7/2026;
            MMF GFSR 10/2026. Dopad AI: Acemoglu (2024), MMF WP/25/76, OECD (2024), Korinek a Suh, Brynjolfsson, Li, Raymond (QJE
            2025), Chow, Halperin, Mazlish (pracovní článek 6/2026). Předpovědi: Metaculus (čteno 18. 12. 2026), AI Impacts (Grace a kol.) – názory,
            ne měření. Japonsko: Nikkei 225, cenový index v jenech.
          </p>
          <p>Minulé výnosy nezaručují budoucí. Scénáře jsou ilustrace, ne předpověď.</p>
        </section>

        <SouvisejiciZebricky className="mt-8 pb-2" nadpis="Žebříčky k tématu" slugy={['nejlepsi-celosvetove-etf', 'nejlepsi-msci-world-etf', 'nejlepsi-sp500-etf', 'nejlepsi-technologicke-etf']} />

        <div className="mt-10"><AutorBox cesta={CESTA} /></div>
        <InvestmentDisclaimer />
      </main>
    </div>
  );
}
