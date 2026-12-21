/* Přepisy videí (titulky ze SRT, scripts/videa-prepis.mjs) podle slugu videa (src/lib/videa.ts).
   Načítá je jen stránka /videa/[slug] (server, při buildu) – do JavaScriptu prohlížeče nejdou. */
import type { Titulek } from '@/lib/prepis';
import jakVybrat from './jak-vybrat-etf-sp500.json';
import sp500NeboSvet from './sp500-nebo-cely-svet.json';
import myty from './10-mytu-o-etf.json';
import duchod from './akcie-nebo-dluhopisy-v-duchodu.json';
import menoveRiziko from './menove-riziko-zajisteni-do-korun.json';
import aiBublina from './praskne-ai-bublina.json';

export const PREPISY: Record<string, Titulek[]> = {
  'jak-vybrat-etf-sp500': jakVybrat as Titulek[],
  'sp500-nebo-cely-svet': sp500NeboSvet as Titulek[],
  '10-mytu-o-etf': myty as Titulek[],
  'akcie-nebo-dluhopisy-v-duchodu': duchod as Titulek[],
  'menove-riziko-zajisteni-do-korun': menoveRiziko as Titulek[],
  'praskne-ai-bublina': aiBublina as Titulek[],
};
