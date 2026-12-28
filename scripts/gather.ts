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


console.log('##### UPSC list');
const lists: string[] = [];
for (const u of ['https://www.upsc.gov.in/exam-notification/', 'https://www.upsc.gov.in/exam-notification/page/2/', 'https://www.upsc.gov.in/exam-notification/page/3/']) {
  const h = await page(u);
  const p = [...new Set([...h.matchAll(/[^"'\s\\<>()]*\.pdf/gi)].map((m) => m[0]))];
  console.log(`LIST ${u} ${h.length} :: ${p.slice(0, 90).join(' ; ')}`);
  lists.push(...p);
}
const wantPdf = (re: RegExp) => [...new Set(lists.filter((x) => re.test(x) && !/hindi|hin/i.test(x)))].map((x) => absolute(x, 'https://www.upsc.gov.in/'));
for (const [tag, re] of [['UPSC-CSE', /CSP|CSE|IFSP|IFoS/i], ['UPSC-CMS', /CMS/i], ['UPSC-CAPF', /CAPF/i], ['UPSC-IESISS', /IES|ISS/i], ['UPSC-CDS2', /CDSE?-?II/i], ['UPSC-NDA2', /NDA.*II/i], ['UPSC-LDCE', /LDCE|SO-?Steno/i]] as [string, RegExp][]) {
  const l = wantPdf(re); console.log(`WANT ${tag} :: ${l.join(' ; ')}`);
  for (const u of l.slice(0, 3)) await pdf(u, tag, 1500);
}
await pdf('https://www.upsc.gov.in/uploads/2026/06/Calendar-Year-2027-Engl-200526_0.pdf', 'UPSC-CAL-2027', 200);
for (const [t, u] of [
  ['ISRO-SC-EMC', 'https://www.isro.gov.in/media_isro/pdf/recruitmentNotice/2026/August/Bilingual_Advertisement_27082026.pdf'],
  ['ISRO-LPSC', 'https://www.isro.gov.in/media_isro/pdf/recruitmentNotice/2026/Sept/03_2026_Detailed_Bilingual29092026.pdf'],
  ['ISRO-URSC', 'https://www.isro.gov.in/media_isro/pdf/recruitmentNotice/2026/Oct/URSClAdvt2410_24102026.pdf'],
] as [string, string][]) await pdf(u, t, 900);
console.log('##### others');
for (const u of ['https://www.nabard.org/careers-notices1.aspx?cid=693&id=26', 'https://www.nabard.org/Careers-Notices.aspx?cid=693&id=26', 'https://www.nabard.org/careers.aspx',
  'https://bankofmaharashtra.bank.in/current-openings', 'https://www.rcfltd.com/hrrecruitment/recruitment-1', 'https://www.indiaseeds.com/career.html', 'https://www.indiaseeds.com/', 'https://www.deendayalport.gov.in/en/recruitment/', 'https://www.canarabank.bank.in/pages/Recruitment', 'https://canarabank.com/pages/Recruitment',
  'https://www.ippbonline.bank.in/web/ippb/current-openings', 'https://www.drdo.gov.in/drdo/careers', 'https://www.rbi.org.in/', 'https://indianrailways.gov.in/', 'https://www.rrbcdg.gov.in/', 'https://rpsc.rajasthan.gov.in/', 'https://hpsc.gov.in/', 'https://www.hssc.gov.in/', 'https://sssb.punjab.gov.in/', 'https://ppsc.gov.in/', 'https://ssc.gov.in/', 'https://www.fci.gov.in/', 'https://www.epfindia.gov.in/', 'https://www.licindia.in/', 'https://licindia.in/web/guest/careers', 'https://www.lichousing.com/', 'https://www.aai.aero/en/careers/recruitment', 'https://www.ncs.gov.in/']) {
  const h = await page(u);
  const p = links(clean(h)).filter((x) => /\.pdf|advert|notif|recruit/i.test(x.href)).slice(0, 12);
  console.log(`SITE ${u} ${h.length} :: ${p.map((x) => `[${x.label.slice(0, 80)}] ${absolute(x.href, u)}`).join(' ; ')}`.slice(0, 2600));
}
