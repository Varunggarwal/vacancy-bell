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
for (const s of SOURCES) {
  if (['ssc', 'rrb', 'punjab', 'ppsc', 'rbi'].includes(s.id)) continue;
  let body = '';
  try {
    const { url, headers } = request(s);
    for (let i = 0; i < 6; i++) { try { body = (await get(url, 1, headers)).buf.toString('utf8'); read(s, body); break; } catch (e) { if (i === 5) throw e; await wait(4000); } }
  } catch (e) { console.log(`FAILSITE ${s.id} ${e}`); continue; }
  const found = read(s, body);
  const today = new Date().toISOString().slice(0, 10);
  const open = found.filter((f) => f.kind === 'vacancy' && (!f.lastDate || f.lastDate >= today)).slice(0, 14);
  console.log(`##### ${s.id}: ${found.length} found, ${open.length} open`);
  for (const f of open) {
    console.log(`ITEM ${s.id} | ${f.title.slice(0, 200)} | ref=${f.ref ?? '-'} last=${f.lastDate ?? '-'} opens=${f.opens ?? '-'} posted=${f.posted ?? '-'} | ${f.url}`);
    if (s.id === 'ibps') {
      if (/ibpsreg/.test(f.url)) { try { console.log('   PAGE ' + text(clean((await get(f.url)).buf.toString('utf8'))).slice(0, 700)); } catch (e) { console.log('   PAGE FAIL ' + e); } }
      continue;
    }
    if (s.id === 'sbi') {
      const card = clean(body).split(/<div\b[^>]*class="[^"]*\bcard\b[^"]*"[^>]*>/i).slice(1).find((c) => text(c).includes(f.ref!));
      const l = links(card ?? '').filter((x) => isPdf.test(x.href));
      console.log('   PDFS ' + l.map((x) => x.label.slice(0, 50)).join(' ; '));
      const a = l.find((x) => /english/i.test(x.label)) ?? l[0];
      if (a) await pdf(absolute(a.href, s.page), `sbi ${f.ref}`);
      continue;
    }
    if (isPdf.test(f.url)) { await pdf(f.url, `${s.id} ${f.ref ?? ''}`); continue; }
    try {
      const h = (await get(f.url)).buf.toString('utf8');
      const l = links(clean(h)).filter((x) => isPdf.test(x.href));
      const raw = [...new Set([...h.matchAll(/[^"'\s\\<>()]*\.pdf/gi)].map((m) => m[0]))];
      console.log(`   LINKS ${l.slice(0, 8).map((x) => `[${x.label.slice(0, 60)}] ${x.href}`).join(' ; ')} RAW ${raw.slice(0, 8).join(' ; ')}`);
      const pick = l.find((x) => /advert|notif|bilingual/i.test(x.label + x.href)) ?? l[0];
      const u = pick?.href ?? raw.find((x) => /engl|notif|notice/i.test(x)) ?? raw[0];
      if (u) await pdf(absolute(u, f.url), `${s.id} ${f.ref ?? ''}`);
    } catch (e) { console.log(`   FAIL ${e}`); }
  }
}
