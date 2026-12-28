import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { absolute, clean, links } from '../src/html.ts';
import { stillOpen } from '../src/merge.ts';
import { read, request, SOURCES } from '../src/sources.ts';
const H = { 'User-Agent': 'VacancyBell/1.0 (Android app)', Accept: '*/*' };
async function get(url: string, tries = 3): Promise<{ type: string; buf: Buffer }> {
  try {
    const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return { type: r.headers.get('content-type') ?? '', buf: Buffer.from(await r.arrayBuffer()) };
  } catch (e) { if (tries > 1) return get(url, tries - 1); throw e; }
}
const seen = new Set<string>();
async function pdf(url: string, tag: string) {
  if (seen.has(url)) return; seen.add(url);
  try {
    const { type, buf } = await get(url);
    if (buf.subarray(0, 5).toString() !== '%PDF-') { console.log(`NOTPDF ${tag} ${url} ${type} ${buf.length}`); return; }
    writeFileSync('n.pdf', buf);
    const t = execFileSync('pdftotext', ['-layout', '-enc', 'UTF-8', 'n.pdf', '-'], { maxBuffer: 1e8 }).toString();
    console.log(`@@PDF ${tag} | ${url} | ${buf.length} bytes | ${t.length} chars`);
    for (const l of t.split('\n')) if (l.trim()) console.log('|' + l.replace(/\s{6,}/g, '     ').slice(0, 400));
    console.log('@@END');
  } catch (e) { console.log(`FAILPDF ${tag} ${url} ${e}`); }
}
for (const s of SOURCES) {
  if (/ssc|rrb|punjab|ppsc|rbi/.test(s.id)) continue;
  const { url } = request(s);
  let body = '';
  try { body = (await get(url)).buf.toString('utf8'); } catch (e) { console.log(`FAILSITE ${s.id} ${e}`); continue; }
  const open = read(s, body).filter((f) => f.kind === 'vacancy' && stillOpen({ ...f, id: '', sourceId: s.id, firstSeen: '', lastSeen: '' }));
  console.log(`SITE ${s.id}: ${open.length} open`);
  if (s.id === 'sbi') for (const card of clean(body).split(/<div\b[^>]*class="[^"]*\bcard\b[^"]*"[^>]*>/i).slice(1, 7)) {
    const ls = links(card).slice(0, 12);
    console.log('  SBICARD ' + ls.map((l) => `[${l.label.slice(0, 50)}] ${absolute(l.href, s.page)}`).join(' ; '));
  }
  for (const f of open) {
    console.log(`ITEM ${s.id} | ${f.title.slice(0, 120)} | last=${f.lastDate} | ${f.url}`);
    if (/\.pdf($|\?)/i.test(f.url)) { await pdf(f.url, `${s.id}: ${f.title.slice(0, 70)}`); continue; }
    try {
      const { type, buf } = await get(f.url);
      if (buf.subarray(0, 5).toString() === '%PDF-') { await pdf(f.url, s.id); continue; }
      const ls = links(clean(buf.toString('utf8')));
      const p = ls.filter((l) => /\.pdf|download|advert|notif/i.test(l.href + ' ' + l.label));
      console.log(`  PAGE ${type} ${buf.length} links=${ls.length}`);
      for (const l of p.slice(0, 25)) console.log(`    [${l.label.slice(0, 90)}] ${absolute(l.href, f.url)}`);
      for (const l of p.filter((l) => /\.pdf/i.test(l.href)).slice(0, 3)) await pdf(absolute(l.href, f.url), `${s.id}: ${f.title.slice(0, 50)} [${l.label.slice(0, 40)}]`);
    } catch (e) { console.log(`  FAILPAGE ${f.url} ${e}`); }
  }
}
