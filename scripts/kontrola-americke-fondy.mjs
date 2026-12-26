/* Evropské obdoby amerických fondů (src/lib/hledaniNavrh.ts) proti databázi: fond existuje a jeho index sedí.
   Nesedí-li, web obdobu sám neukáže – tahle kontrola řekne, kterou opravit. Spuštění: node scripts/kontrola-americke-fondy.mjs */
import fs from 'node:fs';
import { AMERICKE_FONDY } from '../src/lib/hledaniNavrh.ts';
const env = { ...process.env };
for (const s of ['.env.local', '.secrets/supabase.env']) if (fs.existsSync(s)) for (const r of fs.readFileSync(s, 'utf8').split('\n')) { const m = r.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] ??= m[2].replace(/^"|"$/g, ''); }
const url = env.NEXT_PUBLIC_SUPABASE_URL ?? env.SUPABASE_URL; const klic = env.SUPABASE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
const isiny = [...new Set(Object.values(AMERICKE_FONDY).map((a) => a.isin))];
const r = await fetch(`${url}/rest/v1/etf_funds?select=isin,name,index_name&isin=in.(${isiny})`, { headers: { apikey: klic, Authorization: `Bearer ${klic}` } });
if (!r.ok) { console.error('Databáze neodpověděla', r.status); process.exit(2); }
const db = new Map((await r.json()).map((x) => [x.isin, x]));
let chyb = 0;
for (const [t, a] of Object.entries(AMERICKE_FONDY)) {
  const x = db.get(a.isin); const ok = !!x && a.index.test(String(x.index_name ?? '').trim());
  if (!ok) chyb++;
  console.log(`${ok ? 'OK ' : 'CHYBA'} ${t} → ${a.isin} ${x?.name ?? 'není v databázi'} <${x?.index_name ?? ''}> (${a.shoda})`);
}
console.log(`Obdoby, které nesedí: ${chyb}`); process.exit(chyb ? 1 : 0);
