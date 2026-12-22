import { Broker, CenikNakupu } from '../types/broker/index';

/** Kdy byly poplatky a tvrzení níže naposledy OVĚŘENY u oficiálních ceníků brokerů (pravidlo č. 1).
 *  Ověřeno 22. 12. 2026 (všechny ceníky znovu staženy z oficiálních webů, sazby pro nákup ETF beze změny od 22. 10.):
 *   - DEGIRO: Přehled poplatků (degiro.cz/data/pdf/cs/Prehled_poplatku.pdf, „Rates from 29-10-2026“),
 *   - XTB: Tabulka poplatků a provizí ze dne 20. 10. 2026 (xtb.com/cz/soubory/tabulkapoplatkuaprovizi20102026.pdf;
 *     v seznamu na xtb.com/cz/obchodni-podminky; prošlá i tabulka platná od 30. 12. 2026),
 *   - Fio: Ceník základních služeb (fio.cz/docs/cz/C_zaklad.pdf, vyhlášen 6. 11. 2026, účinnost 9. 11. 2026; nově 1,98 EUR do 500 EUR na účtu DIP),
 *   - Trading 212: centrum nápovědy „What are the fees in the Invest, ISAs, and SIPP?“ a „What is the FX fee?“
 *     (datum platnosti neuvádí),
 *   - IBKR Ireland: commissions-stocks-europe (Německo), commissions-spot-currencies a Xetra (IBIS) Fees
 *     (datum platnosti neuvádí),
 *   - Portu: Sazebník služeb (účinnost od 13. 12. 2026) + Pravidla programu Slevy pro dlouhodobé investory (od 23. 4. 2025).
 *  Denní kontrola (scripts/check-fund-data.mjs) varuje po 90 dnech a hlásí POPLACH, když XTB vydá tabulku poplatků
 *  novější než XTB_TABULKA_OVERENA nebo když se změní soubor ceníku DEGIRO či Fia (blok „audit naklady“). Po novém ověření datum aktualizuj. */
export const CENIKY_OVERENY = '2026-12-22';
/** Nejnovější tabulka XTB, kterou jsme prošli (vydává ji předem). Od 30. 12. 2026 se mění jen výstupní převod španělských
 *  cenných papírů; nákup, směna i vklady beze změny. Denní kontrola hlásí každou novější. */
export const XTB_TABULKA_OVERENA = '2026-12-30';
/** „18. října 2026“ – pro texty „ceník ověřen …“ na stránkách brokerů (jediný zdroj data, ne editorial-check). */
export const cenikyOverenyStr = new Date(`${CENIKY_OVERENY}T00:00:00Z`).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const cenikyOverenyIso = CENIKY_OVERENY;

export const brokers: Broker[] = [
  {
    id: 'degiro',
    name: 'DEGIRO',
    logo: '/lovable-uploads/f9bacf3b-7b11-4c31-917d-e16803dc0887.png',
    description: 'Populární evropský broker s nízkými poplatky a širokou nabídkou ETF. Ideální pro nákladově uvědomělé investory.',
    web: 'https://www.degiro.cz',
    cenik: { url: 'https://www.degiro.cz/data/pdf/cs/Prehled_poplatku.pdf', nazev: 'Přehled poplatků (PDF)', platnost: 'od 29. 10. 2026' },
    regulation: 'BaFin (DE), DNB/AFM (NL)',
    protection: '100 000 EUR (DE), 90 %, max. 20 000 EUR (investice)',
    // Cenné papíry: EdB 90 % nároku, max. 20 000 EUR – degiro.de/ueber-degiro/impressum („Für den Anspruch auf Herausgabe
    // von Wertpapieren ist der Entschädigungsanspruch auf 90% der Verbindlichkeiten und den Gegenwert von maximal 20.000 Euro
    // begrenzt“), ověřeno 22. 10. 2026. Převod portfolia z DEGIRO 20 EUR za pozici + externí náklady, k DEGIRO zdarma
    // (Přehled poplatků, Rates from 01-01-2026, ověřeno 22. 10. 2026).
    ochrana: { hotovost: '100 000 EUR (pojištění vkladů, flatexDEGIRO Bank)', cennePapiry: '90 % ztráty, max. 20 000 EUR (německý EdB)' },
    prevodVen: '20 EUR za každou pozici + externí náklady',
    // Přehled poplatků (degiro.cz/data/pdf/cs/Prehled_poplatku.pdf, Rates from 01-01-2026, ověřeno 22. 10. 2026):
    //  - str. 4 ETF: „ETF Selection 0,00 €“, pozn. 1 „ETF kótované na burze Tradegate“ → ETF Selection = nákup na
    //    TRADEGATE, ne na Xetře (audit 22. 10. 2026, S15). „Ostatní burzy 2,00 €“; str. 7 manipulační poplatek 1,00 € →
    //    ETF Selection 1 EUR, ostatní (např. Xetra) 3 EUR celkem.
    //  - str. 8: AutoFX 0,25 %, pozn. 2 „Veškeré převody mezi EUR a CZK jsou zdarma“.
    //  - str. 10: 2,50 € ročně za každou zahraniční burzu (max. 0,25 % max. hodnoty účtu v roce); pozn. 1 neúčtuje se
    //    u pražské burzy a ETF Selection; pozn. 2 „Tento poplatek bude rovněž účtován za připojení k CNX, burze používané
    //    pro směnu měn.“ Výjimku pro bezplatnou směnu CZK/EUR ceník NEuvádí → u každého nákupu z korun počítáme
    //    „+ až 2,5 EUR ročně za CNX“ jako horní mez (ZAMERNA-ROZHODNUTI.md, audit 22. 10. 2026).
    nakup: { pasma: [{ doEur: null, procento: 0, minEur: 0, pevneEur: 1 }], burzaNakupu: 'Tradegate', smena: { procento: 0, minUsd: 0 }, ostatniEtfEur: 3, burzaRocneMaxEur: 2.5, cnxRocneMaxEur: 2.5, pozn: 'ETF Selection na burze Tradegate; ostatní ETF 3 EUR', smenaPozn: 'CZK/EUR zdarma' },
    etfFee: '1 EUR (ETF Selection na Tradegate), 3 EUR (ostatní ETF)',
    managementFee: '0 EUR (připojení k CNX pro směnu měn až 2,5 EUR ročně, u ETF mimo ETF Selection i k burze až 2,5 EUR ročně)',
    fxFee: 'CZK/EUR zdarma, ostatní 0,25 %',
    fractional: false,
    // Ověřeno 18. a znovu 19. 10. 2026 (degiro.cz/helpdesk/contact): „our Service Desk is not available in Czech, but we're
    // happy to help you out in English“ – web je česky, podpora jen anglicky (telefon +49 69 5060419 50, Po–Pá 8–22).
    czSupport: false,
    czDividends: '35 % (možnost vratky 20 %)',
    minDeposit: '0 EUR',
    platforms: ['Web', 'Android', 'iOS'],
    markets: ['EU', 'US', 'Asia'],
    etfCount: '3000+',
    languages: ['čeština', 'angličtina', 'němčina'],
    customerSupport: 'Telefon Po–Pá 8–22, e-mail (anglicky)',
    specialFeatures: ['Core ETF selection', 'Dividend reinvestment', 'Tax reports'],
    pros: [
      // Dřív „(200+ fondů)“ – počet ceník neuvádí; ETF Selection = ETF kótované na Tradegate (Přehled poplatků, str. 4).
      'ETF Selection (ETF na burze Tradegate) za 0 EUR provize',
      'Pouze 1 EUR manipulační poplatek',
      'Bezplatná konverze CZK/EUR',
      'Široká nabídka UCITS ETF',
      'Nízký poplatek za ETF Selection (1 EUR)'
    ],
    cons: [
      'Omezení kvůli PRIIPS dokumentaci',
      'Nepodporuje frakční ETF',
      'Vyšší zdanění českých dividend'
    ]
  },
  {
    id: 'xtb',
    name: 'XTB',
    logo: '/lovable-uploads/a7162820-5478-4cd8-9bfd-fd04b80a42ff.png',
    description: 'Polský broker kótovaný na varšavské burze (licence KNF, v ČR organizační složka), ETF bez provize do 100 000 EUR měsíčně a česká podpora v pracovní dny.',
    web: 'https://www.xtb.com/cz',
    cenik: { url: 'https://www.xtb.com/cz/soubory/tabulkapoplatkuaprovizi20102026.pdf', nazev: 'Tabulka poplatků a provizí (PDF)', platnost: 'ze dne 20. 10. 2026; od 30. 12. 2026 nová, nákup ETF beze změny' },
    regulation: 'KNF (PL), v ČR organizační složka pod dohledem ČNB',
    protection: 'max. 20 100 EUR (polský systém náhrad KDPW)',
    // Garanční (kompenzační) systémy dle směrnice 97/9/ES kryjí peníze i cenné papíry klienta společným limitem.
    // Ověřeno 19. 10. 2026: XTB „Informácie o systéme ochrany investícií“ (xas-new-cdn.xtb.com/file/0103/54/…f4a31e487a.pdf,
    // čl. 2.2 a 2.4: náhrada peněz i nakoupených nástrojů, 100 % do 3 000 EUR, nad to 90 %, chráněná částka do 22 000 EUR
    // → výplata max. 20 100 EUR) a xtb.com/pl/ochrona-srodkow-klientow-kb (KDPW). Cenné papíry vede XTB odděleně od svého
    // majetku (CZ VOP čl. 4.36), při krachu se vracejí; náhrada nastupuje, jen kdyby chyběly. Části podílů (frakce) vlastní
    // právně XTB ve svěřenské správě pro klienta (VOP čl. 7.70) – zda je kryje systém náhrad, dokumenty neuvádějí.
    ochrana: { hotovost: 'max. 20 100 EUR – společný limit s cennými papíry', cennePapiry: 'max. 20 100 EUR (polský systém KDPW: 100 % do 3 000 EUR, nad to 90 %)' },
    // 0 % do 100 000 EUR objemu měsíčně (nad limit 0,2 %, min. 10 EUR); směna CZK→EUR 0,5 %.
    // Směna při obchodu 0,5 % (Tabulka ze dne 20. 10. 2026, část 2, pozn. 2: „0,5% přirážce na vrcholu kurzu“);
    // 0,8 % o víkendu platí jen pro převod mezi peněžními účty v různých měnách (část 1, pozn. 5). Vklad kartou ZDARMA,
    // přes PayU 0,77 % (vklad v CZK) – dřív web psal „kartou 0,77 % / 0,70 %“ podle tabulky z 30. 9. 2026 (audit V14).
    nakup: { pasma: [{ doEur: null, procento: 0, minEur: 0, pevneEur: 0 }], smena: { procento: 0.5, minUsd: 0 }, pozn: 'do 100 000 EUR objemu měsíčně' },
    etfFee: 'Akcie a ETF 0 % do 100 000 EUR/měs., nad limit 0,2 % (min. 10 EUR)',
    // Tabulka poplatků a provizí XTB CZ (xtb.com/cz/soubory/tabulkapoplatkuaprovizi20102026.pdf, ověřeno 22. 10. 2026),
    // pozn. 1: 10 EUR měsíčně, jen když zároveň 365 dní neotevřete ani neuzavřete pozici A 90 dní nevložíte peníze.
    // Výstupní převod cenných papírů: 25 EUR za ISIN (ostatní trhy), Španělsko 0,1 % (min. 100 EUR).
    managementFee: '0 EUR (10 EUR měsíčně, jen když rok neobchodujete a 90 dní nevložíte peníze)',
    prevodVen: '25 EUR za každý ISIN',
    fxFee: '0,5 %',
    fractional: true,
    czSupport: true,
    czDividends: '35 %',
    minDeposit: '0 EUR',
    platforms: ['xStation 5', 'Web', 'Android', 'iOS'],
    markets: ['EU', 'US', 'UK'],
    etfCount: '9 600+ akcií a ETF (EU, USA)',
    languages: ['čeština', 'polština', 'angličtina'],
    customerSupport: 'Po–Pá 8–18',
    specialFeatures: ['Frakční práva', 'Demo účet 200k Kč', 'Vzdělávací sekce', 'Rychlé vklady zdarma'],
    pros: [
      'Investování do akcií a ETF bez komisí',
      'Přes 9 600 akcií a ETF z evropských a amerických burz',
      'Česká zákaznická podpora (Po–Pá 8–18)',
      'Moderní obchodní platforma xStation 5 zdarma',
      'Možnost XTB demo účtu s 200 000 Kč',
      'Frakční práva pro investice s malým kapitálem',
      'Rychlé vklady a výběry, většinou zdarma',
      'Transparentní broker kótovaný na varšavské burze',
      'Kvalitní vzdělávací sekce a webináře'
    ],
    cons: [
      'Nenabízí obchodování opcí a futures kontraktů',
      'Z dividend českých akcií srážka 35 %',
      'Platforma může být pro nováčky zpočátku nepřehledná'
    ]
  },
  {
    id: 'fio',
    name: 'Fio e-Broker',
    logo: '/lovable-uploads/55aac89b-3834-421c-8689-34fb13fad2b1.png',
    description: 'Český broker s lokální podporou a srážkou z českých dividend 15 %.',
    web: 'https://www.fio.cz/investice',
    // Ceník základních služeb (fio.cz/docs/cz/C_zaklad.pdf): účinnost 1. 7. 2026; převod IN z Xetry k jinému obchodníkovi
    // 25 EUR za ISIN (část N), ověřeno 22. 10. 2026.
    cenik: { url: 'https://www.fio.cz/docs/cz/C_zaklad.pdf', nazev: 'Ceník základních služeb (PDF)', platnost: 'od 9. 11. 2026' },
    prevodVen: '25 EUR za každý ISIN (fondy z Xetry)',
    regulation: 'ČNB (CZ)',
    protection: '100 000 EUR (hotovost, FPV), 90 %, max. 20 000 EUR (cenné papíry, GFOCP)',
    // Garanční fond OCP: náhrada 90 % nevydaného majetku, nejvýš 20 000 EUR (gfo.cz, ověřeno 22. 10. 2026).
    ochrana: { hotovost: '100 000 EUR (Fond pojištění vkladů)', cennePapiry: '90 % ztráty, max. 20 000 EUR (Garanční fond OCP)' },
    // Ceník od 1. 7. 2026, část (E) XETRA (ověřeno 22. 10. 2026): 3,95 EUR do 1 400 EUR, 4,95 EUR do 3 000 EUR,
    // nad 3 000 EUR „0,15 % z objemu, min. € 6,95“ (minimum platí až do přibližně 4 633 EUR – proto ho uvádíme i v poznámce).
    // Směna bez poplatku, náklad je v kurzu banky – výši spreadu neznáme → smena: null („—“).
    nakup: {
      pasma: [
        { doEur: 1400, procento: 0, minEur: 0, pevneEur: 3.95 },
        { doEur: 3000, procento: 0, minEur: 0, pevneEur: 4.95 },
        { doEur: null, procento: 0.15, minEur: 6.95, pevneEur: 0 },
      ],
      smena: null,
      pozn: 'do 1 400 EUR; 4,95 EUR do 3 000 EUR, pak 0,15 % (min. 6,95 EUR)',
      smenaPozn: 'v kurzu banky, výši ceník neuvádí',
    },
    etfFee: '3,95 EUR do 1 400 EUR, 4,95 EUR do 3 000 EUR, nad 0,15 % (min. 6,95 EUR) – Xetra; české ETF 0,29–0,35 %',
    managementFee: '0 Kč',
    fxFee: 'Bez poplatku, náklad je v kurzu banky (spread)',
    fractional: false,
    czSupport: true,
    czDividends: '15 %',
    minDeposit: '0 Kč',
    platforms: ['Web', 'Android', 'iOS'],
    markets: ['CZ', 'EU', 'US'],
    etfCount: '200+',
    languages: ['čeština'],
    customerSupport: 'Infolinka Po–Pá 9–17, pobočky',
    specialFeatures: ['Czech dividend optimization', 'Free currency exchange', 'Local support'],
    pros: [
      'Česká společnost s lokální podporou',
      'Z českých dividend srážka 15 %',
      'Pobočky po celé ČR',
      'KID dokumentace v češtině'
    ],
    cons: [
      'Vyšší poplatky za ETF',
      'Technické problémy platformy',
      'Nepodporuje frakční ETF'
    ]
  },
  {
    id: 'trading212',
    name: 'Trading 212',
    logo: '/lovable-uploads/25c6d816-7993-40c3-abe2-e21c45cc239d.png',
    description: 'Zcela bezpoplatkový broker s moderní mobilní aplikací, frakčním investováním a AutoInvest funkcí.',
    web: 'https://www.trading212.com',
    // Ceník = centrum nápovědy (trading212.com/terms blokuje stažení ochranou proti botům). Ověřeno 22. 10. 2026:
    // „FX fee: 0.15%, Trading commission: Free, Custody Fee: Free“ (článek 11471996799517) a „spot exchange rate
    // + 0.15% FX fee“ (článek 360018909758).
    cenik: { url: 'https://helpcentre.trading212.com/hc/en-us/articles/11471996799517-What-are-the-fees-in-the-Invest-ISAs-and-SIPP', nazev: 'Fees in the Invest account (centrum nápovědy)' },
    // Ověřeno 22. 10. 2026 v centru nápovědy Trading 212: „What are the supported countries?“ (helpcentre.trading212.com/
    // hc/en-us/articles/12933782261917) řadí Česko pod Trading 212 Markets Ltd. (CySEC 398/21); zároveň „custody migration
    // from Trading 212 Markets Ltd. to Trading 212 EU GmbH“ (článek 38272842804765) – úschova cenných papírů se přesouvá
    // pod německou entitu (BaFin 10109603). Kyperský ICF: náhrada „€20,000 or 90% of the covered Client's claim, whichever
    // is lower“ (trading212.com/legal-documentation/cy/common/Investor-Compensation-Fund_EN.pdf); EU GmbH: EdW 90 %,
    // max. 20 000 EUR (článek 24338008071581). Která entita platí pro konkrétní účet, nejde z veřejných stránek
    // jednoznačně určit → web píše „probíhá přesun, ověřte u brokera“ (ZAMERNA-ROZHODNUTI.md, kolo 8).
    regulation: 'CySEC (CY) pro CZ klienty, probíhá přesun pod BaFin (DE) – ověřte u brokera, FCA (UK)',
    protection: '90 %, max. 20 000 EUR (ICF, Kypr; po přesunu EdW, DE)',
    ochrana: { hotovost: '90 % ztráty, max. 20 000 EUR – společný limit s cennými papíry', cennePapiry: '90 % ztráty, max. 20 000 EUR (kyperský ICF; po přesunu pod Trading 212 EU GmbH německý EdW, také 90 %, max. 20 000 EUR)' },
    // „What is a portfolio transfer?“ (článek 16105401083805): převod akcií a ETF k/od jiného brokera i u Trading 212
    // Markets Ltd., Trading 212 si neúčtuje nic; převádějí se jen celé kusy.
    prevodVen: 'zdarma (jen celé kusy, části podílu je nutné prodat)',
    // 0 % provize; směna CZK→EUR 0,15 %. „O víkendu 0,5 %“ VYPUŠTĚNO 19. 10. 2026: oficiální zdroj se nepodařilo dohledat
    // (trading212.com/multi-currency i /terms blokují stažení ochranou proti botům) a Wise (wise.com/gb/blog/trading-212-fx-fees,
    // zdroje ověřeny 15. 7. 2026) uvádí, že se poplatek o víkendu nemění. 0,5 % platí u CFD účtu, ne u Invest.
    nakup: { pasma: [{ doEur: null, procento: 0, minEur: 0, pevneEur: 0 }], smena: { procento: 0.15, minUsd: 0 } },
    etfFee: '0 %',
    managementFee: '0 EUR',
    fxFee: '0,15 %',
    fractional: true,
    czSupport: false,
    czDividends: '—', // neověřeno, zda T212 české akcie vůbec nabízí (18. 10. 2026) → raději „—“
    minDeposit: '1 EUR',
    platforms: ['Web', 'Android', 'iOS'],
    markets: ['EU', 'US', 'UK'],
    etfCount: '1 400+ ETF, 11 000+ akcií',
    languages: ['angličtina'],
    customerSupport: '24/7 (chat)',
    specialFeatures: ['Pie charts investing', 'Commission-free', 'AutoInvest'],
    pros: [
      'Zcela bezplatné obchodování',
      'Frakční investování od 1 EUR',
      'Intuitivní mobilní aplikace',
      'Automatizované investování (Pies)'
    ],
    cons: [
      'Omezená česká podpora',
      'Méně pokročilých analytických nástrojů',
      'Závislost na mobilní aplikaci'
    ]
  },
  {
    id: 'ibkr',
    name: 'Interactive Brokers',
    logo: '/lovable-uploads/4465126c-b9d7-4fc5-b560-477d3425500d.png',
    // Rok založení a počet účtů se v textech rozcházely (1977/1978, 1,5/2,7 mil.) → vypuštěno (revize 18. 10. 2026).
    description: 'Americký broker kótovaný na Nasdaq; české klienty obsluhuje irská entita. Profesionální řešení pro zkušené investory.',
    web: 'https://www.interactivebrokers.ie',
    cenik: { url: 'https://www.interactivebrokers.ie/en/pricing/commissions-stocks.php?region=europe', nazev: 'Commissions – Stocks, ETFs (Europe)' },
    regulation: 'CBI (IE) pro CZ klienty, SEC (US)',
    protection: '90 % ztráty, max. 20 000 EUR (ICCL, IE); SIPC jen US entita', // interactivebrokers.ie/en/general/security-investor-protection.php, ověřeno 18. 10. 2026
    ochrana: { hotovost: '90 % ztráty, max. 20 000 EUR – společný limit s cennými papíry', cennePapiry: '90 % ztráty, max. 20 000 EUR (irský ICCL); SIPC jen US entita' },
    // Ověřeno 22. 10. 2026 na interactivebrokers.ie:
    //  - commissions-stocks-europe (Germany): Tiered 0,05 % z objemu, min. 1,25 EUR, max. 29 EUR za pokyn + poplatky
    //    třetích stran; Fixed (SmartRouting) 0,05 %, min. 3 EUR, poplatky třetích stran v ceně. Spodní hranice = Tiered.
    //    (LSE Tiered min. 1 GBP – počítáme nákup v EUR na Xetře.)
    //  - accounts/fees/IBIS-StkFees.php (Xetra): vypořádání 0,02 EUR + 0,0008 % z objemu a regulační poplatek 0,01 EUR
    //    za obchod → započítáno (tretiStrany). Poplatek burzy u ETF „Retail“ 0,004 % (min. 0,50 EUR), ale „waived for
    //    Retail Orders executed on Xetra when Xetra is selected according to Best Execution Policy“ → může být 0, proto
    //    ho nezapočítáváme a součet je „od“ (plusBurza).
    //  - commissions-spot-currencies: ruční směna 0,20 bp = 0,002 %, min. 2 USD; automatická konverze při nákupu bez
    //    provize, IB „typically add or subtract (at its discretion) 0.03%“ v kurzu, bez minima. Dřív web počítal jen
    //    ruční směnu → „od 74 Kč“ za 2 000 Kč nebyla spodní hranice (audit 22. 10. 2026, V13). Teď levnější z obou.
    nakup: {
      pasma: [{ doEur: null, procento: 0.05, minEur: 1.25, pevneEur: 0, maxEur: 29 }],
      tretiStrany: { pevneEur: 0.03, procento: 0.0008 },
      plusBurza: true,
      smena: { procento: 0.002, minUsd: 2, autoProcento: 0.03 },
      smenaNajednou: true,
      pozn: '+ vypořádání; poplatek burzy jen někdy (plán Tiered)',
      smenaPozn: 'ruční směna se vyplatí u velkých částek',
    },
    etfFee: 'Xetra: 0,05 % (min. 1,25 EUR) + vypořádání a poplatky burzy (plán Tiered), v plánu Fixed min. 3 EUR',
    managementFee: '0 EUR',
    fxFee: '0,03 % při automatické směně, ručně 0,002 % (min. 2 USD za směnu)',
    fractional: true,
    czSupport: false,
    czDividends: '35 %',
    minDeposit: '0 USD',
    platforms: ['TWS', 'Web', 'Android', 'iOS', 'Desktop'],
    // „175+ trhů“: interactivebrokers.com/en/trading/international-lp.php („more than 175 markets worldwide“, ověřeno 18. 10. 2026).
    // Dřív tu bylo „86 burz“ a „14 000+ akcií a ETF“, v recenzi „150+ burz“ a „150 mil. instrumentů“ → jedno číslo.
    markets: ['Global – 175+ trhů'],
    etfCount: 'Akcie a ETF na 175+ trzích',
    languages: ['angličtina', 'němčina', 'francouzština'],
    customerSupport: '24/7',
    specialFeatures: ['Advanced analytics', 'Global markets', 'Professional tools'],
    pros: [
      'Rozsáhlý globální přístup (175+ trhů)',
      'Nízké obchodní náklady u větších objemů',
      'Frakční obchodování a žádný min. vklad'
    ],
    cons: [
      'Komplexní rozhraní pro začátečníky',
      'Bez MetaTrader podpory',
      'Bez české jazykové podpory'
    ]
  },
  {
    id: 'portu',
    name: 'Portu',
    logo: '/portu-logo.svg',
    description: 'Česká automatizovaná investiční platforma (robo-poradce) zřízená v roce 2017. Sestaví a spravuje portfolio ETF za roční poplatek.',
    // Robo-poradce: skóre brokerů se na něj nevztahuje (jiná kategorie, revize 18. 10. 2026). Dřív 98 → nejvyšší
    // „skóre“ v tabulce brokerů, ač nejde o brokera ke svépomocnému nákupu.
    robo: true,
    web: 'https://www.portu.cz',
    cenik: { url: 'https://www.portu.cz/smluvni-dokumentace', nazev: 'Sazebník služeb Portu', platnost: 'od 13. 12. 2026' },
    regulation: 'ČNB (CZ)',
    protection: '90 %, max. 20 000 EUR (Garanční fond OCP)',
    // Garanční fond OCP 90 %, max. 20 000 EUR – Portu „Informace o garančním fondu obchodníků s cennými papíry“ (ověřeno 22. 10. 2026).
    ochrana: { hotovost: '90 % ztráty, max. 20 000 EUR – společný limit s cennými papíry', cennePapiry: '90 % ztráty, max. 20 000 EUR (Garanční fond OCP)' },
    etfFee: '0,24–1 % ročně (dle částky)',
    // Ověřeno 22. 10. 2026 (Sazebník od 1. 9. 2026): rozsah platí pro Klasický účet; Účet Portu <26 má sazby poloviční
    // (0,50–0,20 %), Dětský 0,25 %, Důchodový 0,30 %. Řetězec „ (dle objemu a fixace)“ odřezává brokerUI → neměnit.
    managementFee: '0,24–1 % ročně (dle objemu a fixace)',
    // Sazebník služeb Portu, účinnost od 1. 9. 2026 (portu.cz/smluvni-dokumentace → „Sazebník služeb Portu“, ověřeno
    // 22. 10. 2026): Klasický účet 1,00 % do 0,5 mil. Kč, 0,80 % 0,5–1 mil., 0,60 % 1–5 mil., 0,40 % nad 5 mil.; sazba platí
    // na CELÝ majetek. Sleva za fixaci (Pravidla programu Slevy pro dlouhodobé investory): 5 let 20 %, 7 let 25 %,
    // 10 let 30 %, 15 let 40 % → minimum 0,4 × 0,6 = 0,24 %. „Konverze měn bez marže – V ceně“.
    roboSazby: [{ doKc: 500_000, procento: 1 }, { doKc: 1_000_000, procento: 0.8 }, { doKc: 5_000_000, procento: 0.6 }, { doKc: null, procento: 0.4 }],
    roboSlevaMax: 40,
    fxFee: 'Zahrnuta v poplatku',
    fractional: true,
    czSupport: true,
    czDividends: '15 %',
    minDeposit: '500 Kč',
    platforms: ['Web', 'Android', 'iOS'],
    markets: ['ETF', 'Akcie', 'Krypto', 'české akcie'],
    etfCount: 'ETF portfolia, jednotlivé akcie, krypto',
    languages: ['čeština'],
    customerSupport: 'Pracovní dny 9–17',
    specialFeatures: ['Robo-advisor', 'Investiční rezerva', 'Dětské účty', 'Krypto portfolia'],
    pros: [
      'Velmi uživatelský přístup',
      'Roční poplatek 0,24–1 % z hodnoty',
      'Nízký minimální vklad (500 Kč)',
      'Automatická správa portfolia',
      'Flexibilní investování'
    ],
    cons: [
      'Omezený výběr akcií',
      'Nižší potenciální výnosy než aktivní obchodování',
      'Není ideální pro zkušené investory',
      'Bez aktivního obchodování'
    ]
  }
];

/* Srovnávací tabulka (/srovnani-brokeru) se GENERUJE z objektů brokerů výše (SrovnaniBrokeruClient) – jeden zdroj
   pravdy. Dřív to byla ručně vedená kopie, která se rozešla (IBKR „$0.005/akcii“ = ceník US akcií, XTB „licence ČNB“,
   revize 18. 10. 2026). */

/* ---------- Brokeři vs robo-poradce ---------- */
/** Brokeři ke svépomocnému nákupu ABECEDNĚ (bez robo-poradce). Skóre zrušeno 19. 10. 2026; řazení podle nákladů by
 *  zvýhodnilo jednu částku, proto neutrálně podle jména. */
export const brokeriAbecedne: Broker[] = brokers
  .filter((b) => !b.robo)
  .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
/** Robo-poradci (Portu) – jiná kategorie, ve srovnání zvlášť. */
export const roboPoradci: Broker[] = brokers.filter((b) => b.robo);

/* ---------- Kolik stojí nákup ETF za X Kč (spočítané z ceníků výše, ne natvrdo) ---------- */
export interface Kurzy { eurCzk: number; usdCzk: number; datum: string }
export interface NakladNakupu {
  /** Poplatek za nákup v Kč (provize + manipulační poplatek). */
  provizeKc: number;
  /** Směna CZK→EUR v Kč; null = výši neznáme (spread v kurzu banky). */
  smenaKc: number | null;
  /** Součet; null, když některou složku neznáme. */
  celkemKc: number | null;
  /** K provizi se ještě připočítávají poplatky burzy (neznámá výše). */
  plusBurza: boolean;
  /** Směna je levnější automaticky při nákupu (IBKR +0,03 % v kurzu, bez minima) než ručně (0,002 %, min. 2 USD). */
  smenaAuto: boolean;
}

/** Poplatek za pokyn v EUR podle pásma ceníku (+ jisté poplatky třetích stran, např. vypořádání u IBKR). */
export function provizeEur(c: CenikNakupu, objemEur: number): number {
  const p = c.pasma.find((x) => x.doEur == null || objemEur <= x.doEur) ?? c.pasma[c.pasma.length - 1];
  const provize = Math.min(Math.max(p.pevneEur + (p.procento / 100) * objemEur, p.minEur), p.maxEur ?? Infinity);
  const treti = c.tretiStrany ? c.tretiStrany.pevneEur + (c.tretiStrany.procento / 100) * objemEur : 0;
  return provize + treti;
}

/** Směna CZK→EUR za `castkaKc`: ruční (procento, min. v USD) nebo automatická při nákupu (bez minima) – levnější. */
function smenaZaCastku(s: NonNullable<CenikNakupu['smena']>, castkaKc: number, k: Kurzy): { kc: number; auto: boolean } {
  const rucne = Math.max((s.procento / 100) * castkaKc, s.minUsd * k.usdCzk);
  const auto = s.autoProcento != null ? (s.autoProcento / 100) * castkaKc : Infinity;
  return auto < rucne ? { kc: auto, auto: true } : { kc: rucne, auto: false };
}

/** Náklad jednoho nákupu ETF (EUR; Xetra, u DEGIRO ETF Selection Tradegate) za `castkaKc` korun:
 *  poplatek za nákup + směna CZK→EUR. */
export function nakladNakupu(b: Broker, castkaKc: number, k: Kurzy): NakladNakupu | null {
  if (!b.nakup) return null;
  const provizeKc = provizeEur(b.nakup, castkaKc / k.eurCzk) * k.eurCzk;
  const s = b.nakup.smena;
  const sm = s == null ? null : smenaZaCastku(s, castkaKc, k);
  const smenaKc = sm ? sm.kc : null;
  return { provizeKc, smenaKc, celkemKc: smenaKc == null ? null : provizeKc + smenaKc, plusBurza: !!b.nakup.plusBurza, smenaAuto: !!sm?.auto };
}


/* ---------- Příklad nákupu: zaokrouhlené části a součet = součet ZOBRAZENÝCH částí ----------
   Kolo 8 (22. 10. 2026): IBKR ukazoval „od 74 Kč“ a v poznámce „30 Kč + 43 Kč“ (= 73) – součet se zaokrouhloval
   z nezaokrouhlených částí. Teď: pod 10 Kč na desetiny, jinak na celé koruny, a celkem = součet zaokrouhlených částí.
   Hlídá scripts/check-fund-data.mjs (blok kolo8 obsah – součet nákladů brokerů). */
export function castiPrikladu(n: NakladNakupu): { provize: number; smena: number | null; celkem: number | null } {
  const surovy = n.provizeKc + (n.smenaKc ?? 0);
  const z = (v: number) => (surovy < 10 ? Math.round(v * 10) / 10 : Math.round(v));
  const provize = z(n.provizeKc);
  const smena = n.smenaKc == null ? null : z(n.smenaKc);
  return { provize, smena, celkem: smena == null ? null : Math.round((provize + smena) * 10) / 10 };
}

/* ---------- Příklad nákupu jako text – JEDNO znění pro recenze (2 000 Kč) i srovnávací tabulku (5 000 Kč) ----------
   3.6 (listopad 2026): tabulka /srovnani-brokeru měla jen poplatek v EUR a směnu v %, kolik nákup stojí v korunách
   bylo jen na /kde-koupit. Řádek „Nákup za 5 000 Kč“ počítá stejný model (nakladNakupu + castiPrikladu) jako recenze.
   „od“ = část nákladu neznáme (Fio směna v kurzu banky, IBKR případný poplatek burzy). Bez kurzu ČNB „—“ (pravidlo č. 1).
   Hlídá scripts/check-fund-data.mjs (audit naklady – nezávislý vzorec z ceníků, kolo8 obsah – součet částí). */
const kcPrikladu = (v: number) =>
  `${v < 10 ? v.toLocaleString('cs-CZ', { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString('cs-CZ')}${nbsp}Kč`;
// Kladný podíl pod 0,005 % by se zaokrouhlil na „0 %“ → „< 0,01 %“ (audit nákladů 22. 10. 2026, N18).
const procPrikladu = (v: number) => (v > 0 && v < 0.005
  ? `<${nbsp}0,01${nbsp}%`
  : `${v.toLocaleString('cs-CZ', { maximumFractionDigits: v < 1 ? 2 : 1 })}${nbsp}%`);

export function prikladNakupu(b: Broker, castkaKc: number, k: Kurzy | null): { v: string; pozn?: string; data?: Record<string, string> } {
  const n = k && !b.robo ? nakladNakupu(b, castkaKc, k) : null;
  const cp = n ? castiPrikladu(n) : null;
  if (!n || !cp) return { v: '—' };
  const v = cp.celkem == null ? `od ${kcPrikladu(cp.provize)}`
    : `${n.plusBurza ? 'od ' : ''}${kcPrikladu(cp.celkem)} (${procPrikladu((cp.celkem / castkaKc) * 100)})`;
  // DEGIRO: poplatek platí pro ETF Selection (Tradegate); ostatní ETF dráž – ať to číslo nevypadá jako cena každého ETF.
  const poplatek = `poplatek ${kcPrikladu(cp.provize)}${b.nakup?.ostatniEtfEur != null ? ' (ETF Selection)' : ''}`;
  const pozn = cp.smena == null ? `${poplatek} + směna v kurzu banky (výši neznáme)`
    : `${poplatek} + směna ${kcPrikladu(cp.smena)}${n.plusBurza ? ' + případně poplatek burzy (u IBKR jen někdy)' : ''}`;
  // Denní kontrola: celkem|poplatek|směna (zaokrouhlené části) a částka, pro kterou platí.
  return { v, pozn, data: { 'data-priklad': `${cp.celkem ?? ''}|${cp.provize}|${cp.smena ?? ''}`, 'data-priklad-castka': String(castkaKc), 'data-priklad-broker': b.id } };
}

/** Robo-poradce: roční poplatek v Kč z celé hodnoty portfolia (sazba podle objemu platí na CELÝ majetek).
 *  `slevaPct` = sleva za fixaci (Portu 0–40 %). null = broker nemá sazby robo-poradce. */
export function rocniPoplatekRobo(b: Broker, hodnotaKc: number, slevaPct = 0): { sazba: number; kc: number } | null {
  const t = b.roboSazby?.find((x) => x.doKc == null || hodnotaKc <= x.doKc);
  if (!t) return null;
  const sazba = Math.round(t.procento * (1 - slevaPct / 100) * 1000) / 1000;
  return { sazba, kc: Math.round((hodnotaKc * sazba) / 100) };
}

/* ---------- Krátké popisy ceníku – JEDINÉ znění pro /kde-koupit, /srovnani-brokeru i recenze ----------
   Denní kontrola (scripts/check-fund-data.mjs) porovnává hodnoty vykreslené na stránkách (atributy data-poplatek,
   data-smena) a při rozdílu varuje. Jednotky jednotně: poplatek za nákup v EUR (ceník Xetry), směna v %. */
const nbsp = ' ';
const cislo = (v: number) => v.toLocaleString('cs-CZ', { maximumFractionDigits: 3 });

/** Burza, pro kterou platí poplatek za nákup: Xetra, u DEGIRO ETF Selection Tradegate (Přehled poplatků, str. 4). */
export const burzaNakupu = (b: Broker) => b.nakup?.burzaNakupu ?? 'Xetra';

/** „0 EUR“, „1 EUR“, „0,05 %, min. 1,25 EUR“, „od 3,95 EUR“; null = broker nemá ceník nákupu (robo-poradce). */
export function popisPoplatku(b: Broker): string | null {
  const c = b.nakup;
  if (!c) return null;
  const p = c.pasma;
  if (p.length > 1) return `od ${cislo(p[0].pevneEur)}${nbsp}EUR`;
  if (p[0].procento > 0) return `${cislo(p[0].procento)}${nbsp}%, min.${nbsp}${cislo(p[0].minEur)}${nbsp}EUR`;
  return `${cislo(p[0].pevneEur)}${nbsp}EUR`;
}

/** Směna CZK→EUR: „0 %“, „0,5 %“, „0,002 %, min. 2 USD“; „—“ = výši neznáme (Fio: náklad je v kurzu banky). */
export function popisSmeny(b: Broker): string | null { // IBKR: „0,03 % automaticky; ručně 0,002 %, min. 2 USD“
  const c = b.nakup;
  if (!c) return null;
  if (c.smena == null) return '—';
  const z = `${cislo(c.smena.procento)}${nbsp}%`;
  const rucne = c.smena.minUsd > 0 ? `${z}, min.${nbsp}${cislo(c.smena.minUsd)}${nbsp}USD` : z;
  // IBKR (audit 22. 10. 2026): automatická směna při nákupu 0,03 % bez minima, nebo ruční 0,002 %, min. 2 USD.
  // Automatická první – kontrola kolo6 (check-fund-data) bere první procento jako spodní hranici.
  return c.smena.autoProcento != null ? `${cislo(c.smena.autoProcento)}${nbsp}% automaticky; ručně ${rucne}` : rucne;
}

/** Min. vklad jednotně: „bez minima“ místo „0 EUR / 0 Kč / 0 USD“. */
export const popisMinVkladu = (b: Broker) => (/^0\s/.test(b.minDeposit) ? 'bez minima' : b.minDeposit.replace(' ', nbsp));

/** Kryje garanční systém hotovost i cenné papíry jedním společným limitem? (na rozdíl od pojištění vkladů u banky) */
export const spolecnyLimit = (b: Broker) => !!b.ochrana?.hotovost.includes('společný limit');

/** „90 % ztráty, max. 20 000 EUR (irský ICCL); SIPC jen US entita“ → hodnota + poznámka (jednotky jednotně v EUR). */
export function rozdelOchranu(t: string | undefined): { v: string; pozn?: string } {
  if (!t) return { v: '—' };
  const v = t.split(' – ')[0].split(' (')[0];
  const pozn = t.slice(v.length).replace(/[()]/g, '').replace(/^\s*–\s*/, '').trim();
  return { v: nezlomit(v), pozn: pozn || undefined };
}
/** Čísla a jednotky se nelámou („20 000 EUR“ nikdy „20 / 000 EUR“). */
export const nezlomit = (t: string) => t.replace(/(\d) (?=\d{3}\b)/g, '$1 ').replace(/(\d) (EUR|USD|Kč|%)/g, '$1 $2');
/** Ochrana hotovosti; u společného limitu poznámka „společný limit pro hotovost i cenné papíry“. */
export function ochranaHotovosti(b: Broker) {
  const r = rozdelOchranu(b.ochrana?.hotovost);
  return spolecnyLimit(b) ? { v: r.v, pozn: 'společný limit pro hotovost i cenné papíry' } : r;
}
/** Cenné papíry při krachu brokera: vedené odděleně → VRACEJÍ SE; garanční systém jen nahrazuje, co by chybělo.
 *  Dřív „Cenné papíry při krachu: 20 100 EUR“ – četlo se jako „chráněné jen do 20 100 EUR“ (revize kola 5, 19. 10. 2026). */
export function ochranaPapiru(b: Broker): { v: string; pozn?: string } {
  const r = rozdelOchranu(b.ochrana?.cennePapiry);
  if (r.v === '—') return r;
  return { v: 'Vracejí se vám', pozn: nezlomit(`kdyby chyběly, náhrada ${r.v}${r.pozn ? ` (${r.pozn})` : ''}`) };
}

/* ---------- Roční náklad (12 nákupů) – JEDNOTNĚ s texty u brokerů ----------
   Revize kola 4: IBKR text říká „směnu stačí udělat jednou“, ale roční součet počítal směnu 12× → u vícměnového
   účtu (smenaNajednou) se počítá JEDNA směna celé roční částky. DEGIRO: ETF Selection bez poplatku za burzu,
   ostatní ETF 3 EUR za nákup + až 2,5 EUR ročně za burzu (ověřeno v Přehledu poplatků, viz ZAMERNA-ROZHODNUTI.md).
   Audit 22. 10. 2026: IBKR směna = levnější ze dvou cest – automatická u každého nákupu (0,03 %, bez minima), nebo
   jedna ruční směna celé roční částky (0,002 %, min. 2 USD). DEGIRO: + až 2,5 EUR ročně za připojení k CNX. */
export interface NakladRocne {
  /** Součet za rok; null = některou složku neznáme (Fio směna). */
  celkemKc: number | null;
  /** 12 × poplatek za nákup (spodní hranice, když celkem neznáme). */
  provizeKc: number;
  /** Směna jednou ručně za celý rok (vícměnový účet) – vyšlo levněji než automatická u každého nákupu. */
  smenaJednou: boolean;
  /** Směna automaticky při každém nákupu (IBKR 0,03 % bez minima) – vyšlo levněji než jedna ruční směna. */
  smenaAuto: boolean;
  /** ETF mimo zvýhodněný výběr (DEGIRO): součet za rok bez poplatku za burzu + jeho strop. */
  ostatni?: { celkemKc: number; burzaMaxKc: number };
  /** Horní mez ročního poplatku za připojení k burze pro směnu měn (DEGIRO CNX) – v celkemKc NENÍ. */
  cnxMaxKc?: number;
}
export function nakladRocne(b: Broker, castkaKc: number, k: Kurzy): NakladRocne | null {
  const c = b.nakup;
  const n = nakladNakupu(b, castkaKc, k);
  if (!c || !n) return null;
  const provizeKc = 12 * n.provizeKc;
  const s = c.smena;
  const kazdy = 12 * (n.smenaKc ?? 0); // směna u každého nákupu (levnější cesta pro jeden nákup)
  const jednou = s != null && c.smenaNajednou ? Math.max((s.procento / 100) * castkaKc * 12, s.minUsd * k.usdCzk) : Infinity;
  const smenaJednou = jednou < kazdy;
  const smenaKc = s == null ? null : Math.min(kazdy, jednou);
  const ostatni = c.ostatniEtfEur != null && smenaKc != null
    ? { celkemKc: 12 * c.ostatniEtfEur * k.eurCzk + smenaKc, burzaMaxKc: (c.burzaRocneMaxEur ?? 0) * k.eurCzk }
    : undefined;
  const cnxMaxKc = c.cnxRocneMaxEur != null ? c.cnxRocneMaxEur * k.eurCzk : undefined;
  return { celkemKc: smenaKc == null ? null : provizeKc + smenaKc, provizeKc, smenaJednou, smenaAuto: !smenaJednou && n.smenaAuto, ostatni, cnxMaxKc };
}

/** Vítěz pro jednu částku: nejlevnější broker se známým součtem, pokud je levnější i než spodní hranice brokerů
 *  s neznámou složkou (Fio směna, IBKR poplatek burzy); jinak null. */
function vitezPro(a: number, k: Kurzy): Broker | null {
  let vitez: Broker | null = null;
  let min = Infinity;
  let spodniOstatnich = Infinity;
  for (const b of brokeriAbecedne) {
    const n = nakladNakupu(b, a, k);
    if (!n) continue;
    if (n.celkemKc != null && !n.plusBurza) {
      if (n.celkemKc < min) { min = n.celkemKc; vitez = b; }
    } else {
      spodniOstatnich = Math.min(spodniOstatnich, n.celkemKc ?? n.provizeKc);
    }
  }
  return min > spodniOstatnich ? null : vitez;
}

/** Nejlevnější nákup podle částky (úseky „do X Kč broker A, od Y Kč broker B“) – pro hero /kde-koupit.
 *  Úseky najde krok 100 Kč, HRANICE se pak dopočítají půlením intervalu na stejných vzorcích (nakladNakupu) na celé
 *  koruny: `odKc` = první celá koruna, kde vítězí nový broker, `doKc` předchozího úseku = o korunu méně.
 *  Audit 22. 10. 2026 (S14): hero tvrdil „nad 16 100 Kč DEGIRO“, kalkulačka pro 16 150 Kč ukázala Trading 212 –
 *  skutečná hranice je 1 EUR / 0,15 % = 16 177 Kč (kurz 24,265). Hlídá check-fund-data.mjs (blok „audit naklady“). */
export function nejlevnejsiPodleCastky(k: Kurzy, odKc = 100, doKc = 1_000_000, krok = 100): { b: Broker | null; odKc: number; doKc: number }[] {
  const useky: { b: Broker | null; odKc: number; doKc: number }[] = [];
  for (let a = odKc; a <= doKc; a += krok) {
    const vitez = vitezPro(a, k);
    const posl = useky[useky.length - 1];
    if (posl && posl.b?.id === vitez?.id) posl.doKc = a;
    else useky.push({ b: vitez, odKc: a, doKc: a });
  }
  // Zpřesnění hranic: mezi posl.doKc (vítěz A) a dalsi.odKc (vítěz B) najdi první celou korunu s vítězem B.
  for (let i = 1; i < useky.length; i++) {
    const pred = useky[i - 1], dalsi = useky[i];
    let lo = pred.doKc, hi = dalsi.odKc; // lo: vítěz pred.b, hi: vítěz dalsi.b
    while (hi - lo > 1) {
      const m = Math.floor((lo + hi) / 2);
      if (vitezPro(m, k)?.id === dalsi.b?.id) hi = m; else lo = m;
    }
    dalsi.odKc = hi;
    pred.doKc = hi - 1;
  }
  return useky;
}

/** Regulace jednotně na všech stránkách (dřív „CBI (IE)“ v tabulce a „CBI (IE pro CZ klienty)“ v recenzi):
 *  hlavní dohled pro české klienty + zbytek jako poznámka. */
export function popisRegulace(b: Broker): { v: string; pozn?: string } {
  const casti = b.regulation.split(', ');
  const i = Math.max(0, casti.findIndex((c) => c.includes('pro CZ klienty')));
  const proCz = casti[i].includes('pro CZ klienty');
  const v = casti[i].replace(' pro CZ klienty', '');
  const ostatni = casti.filter((_, j) => j !== i).join(', ');
  const pozn = [proCz ? 'pro české klienty' : '', ostatni].filter(Boolean).join('; ');
  return { v: nezlomit(v), pozn: pozn || undefined };
}

/** Vedení účtu jednotně: „zdarma“ (dřív „0 Kč“ u Fio a „0 EUR“ u ostatních) + podmínka jako poznámka. */
export function popisVedeniUctu(b: Broker): { v: string; pozn?: string } {
  const t = b.managementFee;
  if (!/^0\s/.test(t)) return { v: nezlomit(t) };
  const pozn = t.match(/\((.*)\)/)?.[1];
  return { v: 'zdarma', pozn: pozn ? nezlomit(pozn) : undefined };
}

/** Česká podpora jednotně. „Ne“ u brokera s českým webem (DEGIRO) mátlo („degiro.cz je přece česky“) → upřesnění. */
export function popisPodpory(b: Broker): { v: string; pozn?: string } {
  if (b.czSupport) return { v: 'Ano', pozn: b.customerSupport };
  return { v: 'Ne', pozn: b.languages.includes('čeština') ? 'web česky, podpora jen anglicky' : 'jen anglicky' };
}

/** Daň z českých dividend jednotně: „35 %“ + poznámka „možnost vratky 20 %“; „—“ = neověřeno. */
export function popisDaneDividend(b: Broker): { v: string; pozn?: string } {
  const t = b.czDividends;
  if (t === '—') return { v: '—', pozn: 'neověřeno' };
  const [v, zbytek] = t.split(' (');
  return { v: nezlomit(v), pozn: zbytek ? nezlomit(zbytek.replace(')', '')) : undefined };
}
