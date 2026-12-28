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



for (const [t, u] of [
  ['UPSC-CSE-2026', 'https://www.upsc.gov.in/uploads/2026/05/Civil-Services-Preliminary-Examination-2026-Notice-E.pdf'],
  ['UPSC-IFOS-2026', 'https://www.upsc.gov.in/uploads/2026/05/Indian-Forest-Service-Preliminary-Examination-2026-through-CSP-Examination-2026-Notice-E.pdf'],
  ['UPSC-CMS-2026', 'https://upsc.gov.in/uploads/2026/05/Combined-Medical-Services-Examination-2026-Notice-E.pdf'],
  ['UPSC-CAPF-2026', 'https://upsc.gov.in/uploads/2026/05/Central-Armed-Police-Forces-ACs-Examination-2026-Notice-E.pdf'],
  ['UPSC-IESISS-2026', 'https://www.upsc.gov.in/uploads/2026/05/Indian-Economic-Service-Indian-Statistical-Service-Examination-2026-Notice-E.pdf'],
] as [string, string][]) await pdf(u, t, 1400);
