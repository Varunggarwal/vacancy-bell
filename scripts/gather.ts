import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { absolute, clean, links } from '../src/html.ts';
const H = { 'User-Agent': 'VacancyBell/1.0 (Android app)', Accept: '*/*' };
async function get(url: string, tries = 4): Promise<{ type: string; buf: Buffer }> {
  try {
    const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return { type: r.headers.get('content-type') ?? '', buf: Buffer.from(await r.arrayBuffer()) };
  } catch (e) { if (tries > 1) return get(url, tries - 1); throw e; }
}
const seen = new Set<string>();
async function pdf(url: string, tag: string, max = 400) {
  if (seen.has(url)) return; seen.add(url);
  try {
    const { type, buf } = await get(url);
    if (buf.subarray(0, 5).toString() !== '%PDF-') { console.log(`NOTPDF ${tag} ${url} ${type} ${buf.length}`); return; }
    writeFileSync('n.pdf', buf);
    const t = execFileSync('pdftotext', ['-layout', '-enc', 'UTF-8', 'n.pdf', '-'], { maxBuffer: 1e8 }).toString();
    console.log(`@@PDF ${tag} | ${url} | ${buf.length} bytes | ${t.length} chars`);
    let n = 0;
    for (const l of t.split('\n')) if (l.trim() && n++ < max) console.log('|' + l.replace(/\s{6,}/g, '     ').slice(0, 330));
    console.log('@@END');
  } catch (e) { console.log(`FAILPDF ${tag} ${url} ${e}`); }
}
async function page(url: string) { try { return (await get(url)).buf.toString('utf8'); } catch (e) { console.log(`FAILPAGE ${url} ${e}`); return ''; } }
const isPdf = /\.pdf(\/|\?|$)/i;

console.log('##### SBI');
const sbi = await page('https://sbi.bank.in/web/careers/current-openings');
let k = 0;
for (const card of clean(sbi).split(/<div\b[^>]*class="[^"]*\bcard\b[^"]*"[^>]*>/i).slice(1)) {
  const t = card.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  k++;
  const want = k <= 4 || /RECRUITMENT OF (PROBATIONARY OFFICERS|JUNIOR ASSOCIATES|CIRCLE BASED OFFICERS?) .*202[56]-2[67]/.test(t.slice(0, 260));
  if (!want) continue;
  const l = links(card).filter((x) => isPdf.test(x.href) && /english|advert/i.test(x.label));
  console.log(`CARD ${k} ${t.slice(0, 160)} :: ${l.map((x) => x.label).join(', ')}`);
  if (l[0]) await pdf(absolute(l[0].href, 'https://sbi.bank.in/'), 'SBI ' + t.slice(0, 90), 330);
}
console.log('##### IBPS registration pages');
for (const id of ['nabrdamdec26', 'bomgeooct26', 'ippblmay26', 'rcffodec26', 'rcflocedec26', 'rcflvapdec26', 'crnssbloct26', 'nseclnove26', 'dpaaaesep26', 'cabocdonov26']) {
  const h = await page(`https://ibpsreg.ibps.in/${id}/`);
  console.log(`REG ${id} ${h.length} :: ${links(clean(h)).map((l) => `[${l.label.slice(0, 60)}] ${absolute(l.href, `https://ibpsreg.ibps.in/${id}/`)}`).join(' ; ')}`);
  console.log('   TEXT ' + clean(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 900));
}
console.log('##### IBPS CRP');
for (const p of ['management-trainees-xvi', 'clerical-cadre-xvi', 'specialist-officers-xvi', 'rural-bank-xv', 'regional-rural-bank']) {
  const u = `https://www.ibps.in/index.php/${p}/`;
  const h = await page(u);
  const l = links(clean(h)).filter((x) => isPdf.test(x.href));
  console.log(`CRP ${p} ${h.length} ${l.length}`);
  for (const x of l.slice(0, 12)) console.log(`    [${x.label.slice(0, 100)}] ${absolute(x.href, u)}`);
  const d = l.find((x) => /detailed|notification|advert/i.test(x.label + x.href) && !/hindi|corrig/i.test(x.label + x.href));
  if (d) await pdf(absolute(d.href, u), 'IBPS ' + p, 420);
}
console.log('##### UPSC exams');
for (const slug of ['combined-defence-services-examination-i-2027', 'national-defence-academy-and-naval-academy-examination-i-2027', 'engineering-services-preliminary-examination-2027', 'combined-geo-scientist-preliminary-examination-2027-2', 'civil-services-main-examination-2026', 'indian-forest-service-main-examination-2026']) {
  const u = `https://www.upsc.gov.in/active-examinations/${slug}/`;
  const h = await page(u);
  const p = [...new Set([...h.matchAll(/[^"'\s\\<>()]+\.pdf[^"'\s\\<>()]*/gi)].map((m) => m[0]))];
  console.log(`UPSC ${slug} ${h.length} :: ${p.slice(0, 12).join(' ; ')}`);
}
