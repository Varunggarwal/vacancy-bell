import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysUntil, deadlineText, findDate, findDates } from '../src/dates.ts';
import { absolute } from '../src/html.ts';
import { kindOf, read, sourceById, type Source } from '../src/sources.ts';

// Trimmed copies of the markup these sites served on 28 Dec 2026.
const src = (id: string) => sourceById(id) as Source;

test('reads the date styles these sites use', () => {
  const cases: [string, string][] = [
    ['5 Jan 2027, 06:00 PM', '2027-01-05'], ['12-Jan-2027', '2027-01-12'], ['19-Dec-26', '2026-12-19'], ['24/12/2026', '2026-12-24'],
    ['21.03.2026', '2026-03-21'], ['Dec 04, 2026', '2026-12-04'], ['2026-12-24T17:08:50.597Z', '2026-12-24'], ['31st December 2026', '2026-12-31'],
  ];
  for (const [a, b] of cases) assert.equal(findDate(a), b, a);
  assert.deepEqual(findDates('22.12.2026 TO 11.01.2027'), ['2026-12-22', '2027-01-11']);
  for (const bad of ['NA', '31/02/2026', 'CRPD/SCO/2026-27/37', '45.13.2026']) assert.equal(findDate(bad), undefined, bad);
});

test('counts days to the deadline', () => {
  const now = new Date(2026, 11, 28, 23, 30);
  assert.equal(daysUntil('2027-01-12', now), 15);
  assert.equal(deadlineText('2026-12-28', now), 'Last day today');
  assert.equal(deadlineText('2026-12-29', now), 'Closes tomorrow');
  assert.equal(deadlineText('2026-12-27', now), 'Closed 27 Dec 2026');
});

test('resolves relative links', () => {
  assert.equal(absolute('../Scripts/a.aspx?Id=1', 'https://x.in/Scripts/V.aspx'), 'https://x.in/Scripts/a.aspx?Id=1');
  assert.equal(absolute('a b.pdf', 'https://x.in/c/r.html'), 'https://x.in/c/a%20b.pdf');
  assert.equal(absolute('/p?u=http://q/../r', 'https://x.in'), 'https://x.in/p?u=http://q/../r');
});

test('tells vacancies apart from results and exam notices', () => {
  const cases: [string, string][] = [
    ['Recruitment for the Post of Officers in Grade ‘A’', 'vacancy'],
    ["Selection Panel for the post of Scientist/ Engineer- 'SC'", 'result'],
    ['Computer Based Test (CBT) for recruitment of Technician B is scheduled on 31st December 2026', 'exam'],
    ['Extension of last date for submission of Application - Engagement of Part-time Consultant', 'update'],
    ['Declaration of Final Result.', 'result'],
    ['Public notice regarding recruitment to 75 posts of junior auditor group-b', 'vacancy'],
    ['Public notice regarding postponement of competitive examination for the posts of peon', 'exam'],
    ['Walk-in interview for Junior Research Fellowship', 'vacancy'],
    ['RECRUITMENT OF SPECIALIST CADRE OFFICER ON REGULAR BASIS (LIST OF CANDIDATES PROVISIONALLY SELECTED ANNOUNCED)', 'result'],
    ['RECRUITMENT OF PROBATIONARY OFFICERS (CIRCLE ALLOTMENT ANNOUNCED FOR SUCCESSFUL CANDIDATES)', 'result'],
    ["Schedule of Interview for the post of Sci/ Eng.- 'SC' (Industrial Engineering)", 'exam'],
    ['Advt No.ISTRAC:02:2026 dated 27.06.2026 - Download Skill Test Admit Card for shortlisted candidates', 'exam'],
    ['Addendum to the Notice of Grade C Stenographers Examination, 2026', 'update'],
    ['Identity Verification (IV) for the candidates shortlisted in FRTA of MTS', 'result'],
  ];
  for (const [t, k] of cases) assert.equal(kindOf(t), k, t);
});

test('UPSC examinations', () => {
  const row = (n: string, slug: string, no: string, d: string, l: string) => `<tr class="exam-table-row clickable-row"><td><a class="text-decoration-none" aria-label="View details for ${n}" href="/active-examinations/${slug}/"><div class="text-secondary">${n}</div></a></td><td class="">${no}</td><td class="text-dark">${d}</td><td class="text-dark">${l}</td></tr>`;
  const out = read(src('upsc-exam'), `<table><tr><th scope="col">Examination Name</th><th>No.</th><th>Date</th><th>Last date</th></tr>${row('CBI (DSP) LDCE, 2027', 'cbi-dsp-ldce-3', '—', '27 Feb 2027', '5 Jan 2027, 06:00 PM')}${row('Civil Services (Main) Examination, 2026', 'csm', '4-2026', '24 Jul 2026', 'NA')}</table>`);
  assert.equal(out.length, 2);
  assert.deepEqual([out[0].title, out[0].lastDate, out[0].kind, out[0].ref], ['CBI (DSP) LDCE, 2027', '2027-01-05', 'vacancy', undefined]);
  assert.equal(out[0].url, 'https://www.upsc.gov.in/active-examinations/cbi-dsp-ldce-3/');
  assert.equal(out[1].kind, 'exam');
});

test('UPSC advertisements', () => {
  const out = read(src('upsc-advt'), '<script>{"u":"https://www.upsc.gov.in/uploads/2026/12/AdvtNo-16-2026-Engl-241226.pdf"}</script><table><tr><td>Advertisement No. - 16 - 2026</td><td>24/12/2026</td><td>797 KB</td><td><a href="https://upsconline.nic.in/">Apply Now</a></td><td>View</td></tr></table>');
  assert.equal(out[0].posted, '2026-12-24');
  assert.equal(out[0].url, 'https://www.upsc.gov.in/uploads/2026/12/AdvtNo-16-2026-Engl-241226.pdf');
});

test('SSC notice board', () => {
  const out = read(src('ssc'), JSON.stringify({ data: [
    { id: 1, headline: 'Uploading of Marks &amp; x', createdAt: '2026-12-23T10:00:00Z', redirectUrl: '' },
    { id: 2, headline: 'Notice of Combined Graduate Level Examination, 2027', createdAt: '2026-12-23T10:00:00Z' },
    { id: 3, headline: 'Junior Engineer Examination, 2027 – Notice', createdAt: '2026-12-23T10:00:00Z' },
    { id: 4, headline: "Important Notice - Grade 'C' Stenographers Limited Departmental Competitive Examination, 2026", createdAt: '2026-12-21T10:00:00Z' }] }));
  assert.equal(out[0].url, 'https://ssc.gov.in/home/notice-board');
  assert.deepEqual(out.map((o) => o.kind), ['result', 'vacancy', 'vacancy', 'update']);
  assert.throws(() => read(src('ssc'), '<html>'));
});

test('RRB feed, empty and filled', () => {
  assert.deepEqual(read(src('rrb'), '{"message":null,"error":null,"result":[],"success":true}'), []);
  const [a] = read(src('rrb'), JSON.stringify({ result: [{ description: 'CEN No. 09/26 - Recruitment for Isolated Categories 05.11.2026 (00:00) Hrs. to 04.12.2026 (23:59) Hrs.', advertisementNumber: 'CEN 09/2026', publishDate: '2026-11-05T00:00:00', documentUrl: null }] }));
  assert.deepEqual([a.kind, a.opens, a.lastDate, a.url], ['vacancy', '2026-11-05', '2026-12-04', 'https://www.rrbapply.gov.in/']);
});

test('IBPS registrations and exam notices', () => {
  const item = '<div class="item"><a href="https://ibpsreg.ibps.in/rcffodec26/" target="_blank"><h4 class="heading">RCF</h4><p class="sub-heading mb-0">Recruitment for the post of Officer (Finance) E1 Grade</p><p>Registration From</p><p><strong>24-Dec-2026</strong></p></a></div>';
  const card = (href: string, head: string, day: string, line: string) => `<div class="custom-card"> <div class="title-description"> <div class="heading"><a href="${href}" ><h3 class="heading-details">${head}</h3></a> <span class="crpdate">Posted on ${day}</span> </div> <a href="${href}" ><p class="sub-heading">${line}</p></a> </div></div>`;
  const nav = '<ul><li><a href="https://www.ibps.in/index.php/clerical-cadre/">CRP CSA(Customer Service Associates)</a></li></ul>';
  const out = read(src('ibps'), nav + card('https://www.ibps.in/index.php/management-trainees-xvi/', 'CRP-PO/MTs-XVI', '24 Dec, 2026', 'Corrigendum dated 24.12.2026 in connection with CRP-PO/MTs-XVI')
    + card('https://www.ibps.in/a.pdf', 'CRP-CSA-XVI', '23 Dec, 2026', 'Updated Vacancies as on 23.12.2026 for Common Recruitment Process for CRP-CSA-XVI')
    + card('https://www.ibps.in/b.pdf', 'CRP-RRBs-XVII', '01 Dec, 2026', 'Common Recruitment Process for Recruitment of Officers in RRBs (CRP RRBs XVII)') + item + item);
  assert.deepEqual(out.map((o) => [o.title.slice(0, 32), o.kind, o.posted ?? o.opens]), [
    ['RCF Recruitment for the post of ', 'vacancy', '2026-12-24'],
    ['Corrigendum dated 24.12.2026 in ', 'update', '2026-12-24'],
    ['Updated Vacancies as on 23.12.20', 'update', '2026-12-23'],
    ['Common Recruitment Process for R', 'vacancy', '2026-12-01'],
  ]);
  assert.equal(out[1].ref, 'CRP-PO/MTs-XVI');
});

test('SBI cards', () => {
  const [a] = read(src('sbi'), '<div id="jobLinks"><div class="card"><div>ENGAGEMENT OF SPECIALIST CADRE OFFICER ON FIXED TERM EMPLOYMENT BASIS (FTE) (Apply Online from 22.12.2026 TO 11.01.2027)</div><p>ADVERTISEMENT NO: CRPD/SCO/2026-27/37 LAST DATE TO APPLY : 11-01-2027</p><div class="accordion-content collapse"><ul><li><a href="/documents/a.pdf">DOWNLOAD ADVERTISEMENT</a></li><li><a href="https://recruitment.sbi.bank.in/crpd-sco-2026-27-37/apply">APPLY ONLINE (22.12.2026 TO 11.01.2027)</a></li></ul></div></div></div>');
  assert.deepEqual([a.title, a.ref, a.opens, a.lastDate], ['ENGAGEMENT OF SPECIALIST CADRE OFFICER ON FIXED TERM EMPLOYMENT BASIS (FTE)', 'CRPD/SCO/2026-27/37', '2026-12-22', '2027-01-11']);
});

test('an SBI entry with no last date is not offered as open', () => {
  const [a] = read(src('sbi'), '<div class="card">RECRUITMENT OF SPECIALIST CADRE OFFICER ON REGULAR BASIS ADVERTISEMENT NO: CRPD/SCO/2025-26/99 DOWNLOAD</div>');
  assert.equal(a.kind, 'update');
});

test('an extended SBI registration is still a job to apply for', () => {
  const card = (t: string, no: string) => `<div class="card">${t} ADVERTISEMENT NO: ${no} LAST DATE TO APPLY : 30-12-2026</div>`;
  const out = read(src('sbi'), card('RECRUITMENT OF SPECIALIST CADRE OFFICER ON REGULAR BASIS (Online Registration Extended till 30.12.2026)', 'CRPD/SCO/2026-27/32') + card('RECRUITMENT OF OFFICERS (RECRUITMENT CANCELLED)', 'CRPD/SCO/2026-27/30'));
  assert.deepEqual(out.map((o) => o.kind), ['vacancy', 'update']);
  assert.equal(out[0].lastDate, '2026-12-30');
});

test('RBI takes the posting date from the heading above', () => {
  const [a, b] = read(src('rbi'), '<table><tr><td class="tableheader" align="left"><b>Dec 04, 2026</b></td></tr><tr><td><a href="bs_viewcontent.aspx?Id=5241">Recruitment for the Post of Officers</a></td></tr><tr><td class="tableheader"><b>Dec 01, 2026</b></td></tr><tr><td><a href="bs_viewcontent.aspx?Id=5234">Engagement of Consultant</a></td></tr></table>');
  assert.deepEqual([a.posted, b.posted, a.url], ['2026-12-04', '2026-12-01', 'https://opportunities.rbi.org.in/Scripts/bs_viewcontent.aspx?Id=5241']);
});

test('ISRO, BARC, Punjab and PPSC', () => {
  const [i] = read(src('isro'), '<table><tr><td>Advt No. NESAC/RMT-TEMP/WI-03/2026 Dated: 15.12.2026: Recruitment to the temporary positions of Project Scientist-C <a href="NESACRecruitment25.html">Read More</a></td></tr></table>');
  assert.deepEqual([i.title, i.kind, i.posted, i.ref], ['Recruitment to the temporary positions of Project Scientist-C', 'vacancy', '2026-12-15', 'NESAC/RMT-TEMP/WI-03/2026']);
  const isro = (t: string) => read(src('isro'), `<table><tr><td>${t} <a href="XRecruitment1.html">Read More</a></td></tr></table>`)[0];
  const titles: [string, string, string | undefined][] = [
    ['ADVT NO. A.26012/1/2023-I (Vol.II) DATED 26.10.2026: - Inviting online applications for the post of Accounts Officer (Finance).', 'Inviting online applications for the post of Accounts Officer (Finance).', 'A.26012/1/2023-I (Vol.II)'],
    ['Advt. No. HSFC:02:RMT:2026, Dated:09.10.2026 - Inviting applications for the post GROUP ‘A’ Medical Officer - SD', 'Inviting applications for the post GROUP ‘A’ Medical Officer - SD', 'HSFC:02:RMT:2026'],
    ['Revised: Advt. No. DS_8C-12012/1/2026-Sec.VIII dated 30/09/2026 - Inviting applications for the post of Director.', 'Revised: Inviting applications for the post of Director.', 'DS_8C-12012/1/2026-Sec.VIII'],
    ['Advt No.ISTRAC:02:2026 dated 27.06.2026,Date of conducting the Skill Test: 07-16 December 2026.', 'Date of conducting the Skill Test: 07-16 December 2026.', 'ISTRAC:02:2026'],
    ["Selection Panel for the post of Scientist/ Engineer- 'SC' against Advertisement No. URSC:01:2026 dated 21.03.2026", "Selection Panel for the post of Scientist/ Engineer- 'SC' against Advertisement No. URSC:01:2026 dated 21.03.2026", 'URSC:01:2026'],
  ];
  for (const [full, title, ref] of titles) assert.deepEqual([isro(full).title, isro(full).ref], [title, ref]);
  const [b] = read(src('barc'), '<tr><th>Advertisement No.</th><th>Title</th><th>Last Date</th><th>Details</th></tr><tr><td>HRDD</td><td>BARC Training Schools OCES-2027 and DGFS-2027<a href="https://www.barcocesexam.in">Click Here to Apply Online</a></td><td>12-Jan-2027</td><td><a href="vacancy30.pdf"><img></a></td></tr>');
  assert.deepEqual([b.title, b.lastDate, b.url], ['BARC Training Schools OCES-2027 and DGFS-2027', '2027-01-12', 'https://www.barc.gov.in/careers/vacancy30.pdf']);
  const [p] = read(src('punjab'), '<ul class="list"><li><span>1</span><span class="tender-title"><a href="https://punjab.gov.in/a.pdf">Recruitment of Senior Pilot</a> File Size: 495.59 KB</span><span>Civil Aviation</span><span></span><span>31-12-2026</span></li></ul>');
  assert.equal(p.lastDate, '2026-12-31');
  const [q] = read(src('ppsc'), '<li><a href="/index.aspx?page=2797&amp;tabid=10">public notice regarding recruitment to 75 posts of junior auditor uploaded on 01-10-2026</a></li>');
  assert.deepEqual([q.posted, q.kind, q.url], ['2026-10-01', 'vacancy', 'https://ppsc.gov.in/index.aspx?page=2797&tabid=10']);
});

test('a page with nothing recognisable is an error, not an empty list', () => {
  assert.throws(() => read(src('rbi'), '<html><head><script>window["bobcmn"] = "1";</script></head></html>'), /only to web browsers/);
  assert.throws(() => read(src('sbi'), '<html>maintenance</html>'));
});
