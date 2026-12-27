// Reads every site with the app's own code and prints what it finds: npm run check-sites
// A site can fail here and still work on a phone in India, because some block visitors from other countries.
import { mkdirSync, writeFileSync } from 'node:fs';
import { read, request, SOURCES } from '../src/sources.ts';

const SHOW = Number(process.env.SHOW ?? 8);
mkdirSync('site-pages', { recursive: true });
let ok = 0;
for (const s of SOURCES) {
  const { url, headers } = request(s);
  const start = Date.now();
  let body = '';
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(40000) });
    body = await res.text();
    writeFileSync(`site-pages/${s.id}.txt`, body);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const found = read(s, body);
    ok++;
    console.log(`\nOK    ${s.id}: ${found.length} notices, ${found.filter((f) => f.kind === 'vacancy').length} vacancies (${Date.now() - start} ms)`);
    for (const f of found.slice(0, SHOW)) console.log(`      ${f.kind.padEnd(8)} last=${f.lastDate ?? '-'} posted=${f.posted ?? '-'} opens=${f.opens ?? '-'} ref=${f.ref ?? '-'}\n               ${f.title.slice(0, 170)}\n               ${f.url}`);
  } catch (e) {
    const err = e as Error & { cause?: { code?: string; message?: string } };
    console.log(`\nFAIL  ${s.id}: ${err.message} ${err.cause?.code ?? err.cause?.message ?? ''} (${Date.now() - start} ms)`);
    if (body) console.log(`      ${body.replace(/\s+/g, ' ').slice(0, Number(process.env.BODY ?? 600))}`);
  }
}
console.log(`\n${ok} of ${SOURCES.length} sites read`);
