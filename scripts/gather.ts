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

const DOCS: [string, string][] = [
  ['UPSC-CDS-I-2027', 'https://www.upsc.gov.in/uploads/2026/09/Notif-CDSE-I-27-Engl-02122027.pdf'],
  ['UPSC-NDA-I-2027', 'https://www.upsc.gov.in/uploads/2026/09/Notif-NDANA-I-27-Engl-02122027.pdf'],
  ['UPSC-ESE-2027', 'https://www.upsc.gov.in/uploads/2026/09/Notif-ESEP-2027-Engl-160926.pdf'],
  ['UPSC-GEO-2027', 'https://www.upsc.gov.in/uploads/2026/08/Notif-CGSPE-2027-Engl-020926.pdf'],
  ['IBPS-PO-XVI', 'https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf'],
  ['IBPS-CSA-XVI', 'https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf'],
  ['IBPS-SPL-XVI', 'https://www.ibps.in/wp-content/uploads/Detailed-Notification-CRP-SPL-XVI_Final_V1_30.06.2026.pdf'],
  ['IBPS-RRB-XV', 'https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification_Revised.pdf'],
  ['RRB-NTPC-UG-07-2026', 'https://rank.qmaths.in/pdfs/rrb-ntpc-ug-cen-07-2026/RRB-NTPC-Undergraduate-CEN-07-2026-Detailed-Notification.pdf'],
];
for (const [tag, url] of DOCS) await pdf(url, tag, 2600);
console.log('##### SBI');
let sbi = '';
for (let i = 0; i < 8 && sbi.length < 50000; i++) { sbi = await page('https://sbi.bank.in/web/careers/current-openings'); if (sbi.length < 50000) await new Promise((r) => setTimeout(r, 4000)); }
let k = 0;
for (const card of clean(sbi).split(/<div\b[^>]*class="[^"]*\bcard\b[^"]*"[^>]*>/i).slice(1)) {
  const t = card.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  k++;
  const want = k <= 4 || /RECRUITMENT OF (PROBATIONARY OFFICERS|JUNIOR ASSOCIATES|CIRCLE BASED OFFICERS?).*?ADVERTISEMENT NO\S* ?:? ?\S*202[56]-2[67]/i.test(t.slice(0, 330));
  if (!want) continue;
  const all = links(card).filter((x) => isPdf.test(x.href));
  const l = all.filter((x) => /english|advert/i.test(x.label));
  console.log(`CARD ${k} ${t.slice(0, 220)} :: ${all.map((x) => x.label.slice(0, 40)).join(' , ')}`);
  if (l[0]) await pdf(absolute(l[0].href, 'https://sbi.bank.in/'), 'SBI card ' + k, 900);
}
console.log('##### ISRO');
for (const p of ['ICRB_Recruitment13.html', 'SDSCRecruitment', 'LPSCRecruitment14.html', 'URSCRecruitment13.html', 'ICRB_Recruitment12.html', 'Careers.html']) {
  const u = `https://www.isro.gov.in/${p}`;
  const h = await page(u);
  const l = links(clean(h)).filter((x) => /\.pdf/i.test(x.href));
  console.log(`ISRO ${p} ${h.length} :: ${l.slice(0, 14).map((x) => `[${x.label.slice(0, 70)}] ${absolute(x.href, u)}`).join(' ; ')}`);
}
console.log('##### UPSC lists');
for (const u of ['https://www.upsc.gov.in/exam-notifications/', 'https://www.upsc.gov.in/examinations/active-exams/', 'https://www.upsc.gov.in/whats-new/', 'https://www.upsc.gov.in/exam-calendar/', 'https://www.upsc.gov.in/']) {
  const h = await page(u);
  const p = [...new Set([...h.matchAll(/[^"'\s\\<>()]*(?:Notif|Calendar|Cal-)[^"'\s\\<>()]*\.pdf/gi)].map((m) => m[0]))];
  console.log(`LIST ${u} ${h.length} :: ${p.slice(0, 40).join(' ; ')}`);
  console.log('   LINKS ' + links(clean(h)).map((l) => l.href).filter((x) => /notif|calend|examination/i.test(x)).slice(0, 40).join(' ; '));
}
