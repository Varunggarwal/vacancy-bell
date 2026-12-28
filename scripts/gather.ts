import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { read, request, SOURCES } from '../src/sources.ts';
import { absolute, clean, links, text } from '../src/html.ts';
const H = { 'User-Agent': 'VacancyBell/1.0 (Android app)', Accept: '*/*' };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function get(url: string, tries = 4, headers: Record<string, string> = H): Promise<{ type: string; buf: Buffer }> {
  try {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(40000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return { type: r.headers.get('content-type') ?? '', buf: Buffer.from(await r.arrayBuffer()) };
  } catch (e) { if (tries > 1) { await wait(2500); return get(url, tries - 1, headers); } throw e; }
}
const isPdf = /\.pdf(\/|\?|$)/i;
let n = 0;
async function pdf(url: string, tag: string, max = 700) {
  try {
    const { type, buf } = await get(url);
    if (buf.subarray(0, 1024).toString('latin1').indexOf('%PDF-') < 0) { console.log(`NOTPDF ${tag} ${url} ${type} ${buf.length}`); return; }
    const f = `n${++n}.pdf`;
    writeFileSync(f, buf);
    const start = Date.now();
    const t = execFileSync('java', ['-jar', 'pdfbox.jar', 'ExtractText', '-sort', '-console', '-encoding', 'UTF-8', '-endPage', '30', f], { maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    console.log(`@@PDF ${tag} | ${url} | ${buf.length} bytes | ${t.length} chars | ${Date.now() - start} ms`);
    let k = 0;
    for (const l of t.split('\n')) if (l.trim() && k++ < max) console.log('|' + l.trimEnd().slice(0, 400));
    console.log('@@END');
  } catch (e) { console.log(`FAILPDF ${tag} ${url} ${String(e).slice(0, 200)}`); }
}

for (const [t, u] of [
  ['UPSC-CDS2-2026', 'https://upsc.gov.in/uploads/2026/06/Notif-CDS-II-2026-Engl-200526-1.pdf'],
  ['UPSC-NDA2-2026', 'https://www.upsc.gov.in/sites/default/files/Notif-NDA-II-2026-Engl-200526.pdf'],
  ['RCF-FIN', 'https://www.rcfltd.com/files/DETAILED%20ADVERTISEMENT%20FOR%20OFFICER%20%20FINANCE%20E1%20GRADE%202026.pdf'],
  ['RCF-OPR', 'https://www.rcfltd.com/files/Final%20Detailed%20Advertisement%20Operator%20BACKLOG%2018_12_2026.pdf'],
  ['RCF-VAR', 'https://www.rcfltd.com/files/Final%20Detailed%20Advertisement%20direct%20skill%20test%2014122026.pdf'],
  ['DPA', 'https://www.deendayalport.gov.in/uploads/Detailed_Advertisement_6ff95483cb.pdf'],
  ['IPPB', 'https://ippbonline.bank.in/documents/20133/133019/1797669188153.pdf'],
  ['CANARA', 'https://www.canarabank.bank.in/documents/d/guest/io-web-publication-22-12-2026'],
  ['SAINIK', 'https://www.sainik.bank.in/bank_career_resumes/Junior_Officer_Recruitment_Detalied__Website__Advertiesment.pdf'],
  ['RRB-ALP', 'https://www.rrbcdg.gov.in/uploads/2026/01-ALP/012026ALP-CEN.pdf'],
] as [string, string][]) await pdf(u, t, 1100);
const page = 'https://sbi.bank.in/web/careers/current-openings';
let body = '';
for (let i = 0; i < 8 && body.length < 50000; i++) { try { body = (await get(page, 1)).buf.toString('utf8'); } catch { await wait(4000); } }
for (const card of clean(body).split(/<div\b[^>]*class="[^"]*\bcard\b[^"]*"[^>]*>/i).slice(1)) {
  const t = text(card);
  if (!/PO\/2026-27/i.test(t)) continue;
  const l = links(card).filter((x) => isPdf.test(x.href));
  console.log('PO CARD ' + t.slice(0, 260) + ' :: ' + l.map((x) => `[${x.label.slice(0, 30)}] ${x.href}`).join(' ; '));
  for (const x of l.slice(0, 3)) await pdf(absolute(x.href, page), 'SBI-PO-2026', 700);
}
