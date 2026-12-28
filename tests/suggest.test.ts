import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Book } from '../src/fit.ts';
import type { Profile } from '../src/profile.ts';
import type { Job, State } from '../src/store.ts';
import { readNotice } from '../src/notice.ts';
import { factsOf, fitOf, missing, once, ruledOut, ruleFor, suggest, titleOf } from '../src/suggest.ts';

const book = JSON.parse(readFileSync(new URL('../data/eligibility.json', import.meta.url), 'utf8')) as Book;
const now = new Date(2026, 11, 28, 10);
const job = (sourceId: string, title: string, x: Partial<Job> = {}): Job => ({ id: `${sourceId}:${title}`, key: title, sourceId, title, url: 'https://example.gov.in/', kind: 'vacancy', firstSeen: '2026-12-28T04:00:00Z', lastSeen: '2026-12-28T04:00:00Z', ...x });
const me: Profile = { dob: '2001-05-10', gender: 'male', category: 'OBC', pwbd: false, marital: 'single', citizen: 'indian', class10: 'passed', class12: 'passed', subjects12: ['physics', 'chemistry', 'maths'], pct12: 78, maths12: 81, education: [{ id: 'a', level: 'degree', course: 'btech', subjects: ['civil'], pct: 66, done: true, on: '2023-06' }], experience: [], employer: 'none', exServiceman: false };
const state = (jobs: Job[], profile: Profile | undefined = me, x: Partial<State> = {}): State => ({ jobs, saved: {}, sources: {}, settings: { alerts: true, off: [], kinds: ['vacancy'], only: [], skip: [] }, profile, ...x });
const has = (list: { rule?: { id: string } }[], id: string) => list.some((s) => s.rule?.id === id);

test('titles as the sites write them find their rules', () => {
  const find = (s: string, t: string, x: Partial<Job> = {}) => ruleFor(job(s, t, x), book)?.id;
  assert.equal(find('upsc-exam', 'Civil Services (Preliminary) Examination, 2027'), 'upsc-cse');
  assert.equal(find('upsc-exam', 'Indian Forest Service (Preliminary) Examination, 2027'), 'upsc-ifos');
  assert.equal(find('upsc-exam', 'Combined Defence Services Examination (I), 2027'), 'upsc-cds1');
  assert.equal(find('upsc-exam', 'Combined Defence Services Examination (II), 2027'), 'upsc-cds2');
  assert.equal(find('upsc-exam', 'National Defence Academy and Naval Academy Examination (II), 2027'), 'upsc-nda2');
  assert.equal(find('upsc-exam', 'CBI (DSP) LDCE, 2027'), 'upsc-ldce');
  assert.equal(find('upsc-advt', 'Direct recruitment to various posts, Advertisement 16/2026', { ref: '16/2026' }), 'upsc-advt-16-2026');
  assert.equal(find('upsc-advt', 'Direct recruitment to various posts, Advertisement 01/2027', { ref: '01/2027' }), undefined);
  assert.equal(find('ssc', 'Notice of Combined Graduate Level Examination, 2027'), 'ssc-cgl');
  assert.equal(find('ssc', 'Notice of Constable (GD) in Central Armed Police Forces and SSF, Rifleman (GD) in Assam Rifles Examination, 2027'), 'ssc-gd');
  assert.equal(find('rrb', 'CEN 07/2026 NTPC (Under Graduate) Categories', { ref: 'CEN 07/2026' }), 'rrb-ntpc-ug');
  assert.equal(find('rrb', 'CEN 06/2026 NTPC (Graduate) Categories', { ref: 'CEN 06/2026' }), 'rrb-ntpc-graduate');
  assert.equal(find('ibps', 'NABARD Recruitment to the post of Assistant Manager'), 'nabard-a');
  assert.equal(find('ibps', 'RCF Recruitment for the post of Officer (Finance) E1 Grade'), 'rcf-finance-2026');
  assert.equal(find('ibps', 'RCF Recruitment of Operator (Chemical) Trainee'), 'rcf-operator-2026');
  assert.equal(find('ibps', 'RCF Recruitment of Various Posts'), 'rcf-various-2026');
  assert.equal(find('ibps', 'BOM Recruitment of Generalist Officers in Scale II'), 'bom-go-2026');
  assert.equal(find('ibps', 'IPPBL Recruitment of Junior Associate (No Scale) and Assistant Manager (Scale-I)'), 'ippb-2026');
  assert.equal(find('ibps', 'NSEL Direct Recruitment of Various Posts'), 'nsc-2026');
  assert.equal(find('ibps', 'DPA Recruitment of AEE and ATM'), 'dpa-2026');
  assert.equal(find('ibps', 'CRNSSBL Recruitment of Junior Officers (Clerical Grade)'), 'sainik-bank-2026');
  assert.equal(find('ibps', 'Canara Bank Engagement to the posts of Internal Ombudsman and Chief Digital Officer on Contract Basis'), 'canara-2026');
  assert.equal(find('ibps', 'SBI Recruitment of SCO (Rajbhasha Adhikari (JMGS-I))'), 'sbi-sco-32');
  assert.equal(find('sbi', 'ENGAGEMENT OF SPECIALIST CADRE OFFICER ON FIXED TERM EMPLOYMENT BASIS (FTE)', { ref: 'CRPD/SCO/2026-27/37' }), 'sbi-sco-37');
  assert.equal(find('sbi', 'RECRUITMENT OF PROBATIONARY OFFICERS', { ref: 'CRPD/PO/2027-28/07' }), 'sbi-po');
  assert.equal(find('barc', 'Bhabha Atomic Research Centre (BARC) Training Schools Invite Engineering Graduates and Science Postgraduates'), 'barc-oces-2027');
  assert.equal(find('isro', "Recruitment to the post of Scientist / Engineer 'SC'", { ref: 'LPSC/03/2026' }), undefined);
  assert.equal(find('punjab', 'PSSSB Advertisement No. 06 of 2027 for the post of Senior Assistant'), 'pb-senior-assistant');
  assert.equal(find('punjab', 'Subordinate Services Selection Board Punjab: Clerk, Advt. No. 04/2027'), 'pb-clerk');
  // Legal, accounts and IT clerks need their own degrees.
  assert.equal(find('punjab', 'PSSSB Advt. No. 12/2026, Clerk (Legal)'), undefined);
  assert.equal(find('punjab', 'PSSSB Advt. No. 12/2026, Clerk (I.T.)'), undefined);
  assert.equal(find('punjab', 'PSSSB Advt. No. 12/2026, Clerk Accounts'), undefined);
});

test('last dates come from the site, then the notice, then the checked rules', () => {
  const j = job('ibps', 'NABARD Recruitment to the post of Assistant Manager', { opens: '2026-12-23' });
  assert.deepEqual([factsOf(j, {}, book).last, factsOf(j, {}, book).from], ['2027-01-11', 'rules']);
  const reads = { [j.id]: { at: '', tries: 1, last: '2027-01-15' } };
  assert.deepEqual([factsOf(j, { reads }, book).last, factsOf(j, { reads }, book).from], ['2027-01-15', 'notice']);
  assert.equal(factsOf({ ...j, lastDate: '2027-01-20' }, { reads }, book).last, '2027-01-20');
  // Next year's notice must not borrow this year's last date.
  const next = job('sbi', 'RECRUITMENT OF PROBATIONARY OFFICERS', { ref: 'CRPD/PO/2027-28/07', opens: '2027-06-18' });
  assert.deepEqual([factsOf(next, {}, book).shift, factsOf(next, {}, book).last], [1, undefined]);
});

test('open, coming and ruled-out recruitments are kept apart', () => {
  const s = suggest(state([
    job('ibps', 'NABARD Recruitment to the post of Assistant Manager', { opens: '2026-12-23' }),
    job('ibps', 'DPA Recruitment of AEE and ATM', { opens: '2026-12-05' }),
    job('ibps', 'SBI Recruitment of SCO (Rajbhasha Adhikari (JMGS-I))', { opens: '2026-11-30' }),
    job('sbi', 'RECRUITMENT OF SPECIALIST CADRE OFFICER ON REGULAR BASIS', { ref: 'CRPD/SCO/2026-27/32', lastDate: '2026-12-30' }),
    job('upsc-advt', 'Direct recruitment to various posts, Advertisement 16/2026', { ref: '16/2026', posted: '2026-12-24' }),
    job('isro', 'Something new', { posted: '2026-12-20' }),
    job('sbi', 'An old result', { kind: 'result' }),
  ]), book, now);
  assert.ok(has(s.now, 'nabard-a') && has(s.now, 'dpa-2026'));
  assert.deepEqual(s.now.find((x) => x.rule?.id === 'dpa-2026')?.fit.posts.filter((p) => p.verdict === 'yes').map((p) => p.post.name.slice(0, 40)), ['Assistant Executive Engineer (Civil) (2 ', 'Assistant Traffic Manager Grade I (1 pos']);
  // The same recruitment on two sites is shown once, from the site that states the last date.
  assert.equal(s.no.filter((x) => x.rule?.id === 'sbi-sco-32').length, 1);
  assert.equal(s.no.find((x) => x.rule?.id === 'sbi-sco-32')?.last, '2026-12-30');
  assert.ok(has(s.no, 'upsc-advt-16-2026'));
  // Exams with a published calendar come with their dates, the others with last year's moved forward.
  const cse = s.soon.find((x) => x.rule?.id === 'upsc-cse');
  assert.deepEqual([cse?.opens, cse?.last, cse?.sure, cse?.fit.basis], ['2027-01-13', '2027-02-02', true, 'earlier']);
  assert.equal(s.soon.find((x) => x.rule?.id === 'ssc-cgl')?.sure, false);
  assert.equal(s.soon.find((x) => x.rule?.id === 'ssc-gd')?.state, 'awaited');
  assert.ok(has(s.no, 'upsc-nda2') && !has(s.soon, 'upsc-nda2'));
  assert.deepEqual(s.unread.map((j) => j.title), ['Something new']);
  assert.deepEqual([...s.soon].map((x) => x.opens ?? '9').sort(), s.soon.map((x) => x.opens ?? '9'));
});

test('sites that were switched off are left out, and nothing is suggested without details', () => {
  const off = state([], me, { settings: { alerts: true, off: ['upsc-exam'], kinds: ['vacancy'], only: [], skip: [] } });
  const s = suggest(off, book, now);
  assert.ok(![...s.now, ...s.maybe, ...s.soon, ...s.no].some((x) => x.rule?.src.includes('upsc-exam')));
  const none = suggest(state([], undefined, { profile: undefined }), book, now);
  assert.equal(none.now.length + none.soon.length + none.no.length, 0);
});

test('the app’s own reading never says a flat yes, and a loose one rules out only by age', () => {
  const j = job('isro', 'Something new', { posted: '2026-12-20' });
  const read = (max: number, loose: boolean) => ({ reads: { [j.id]: { at: '', tries: 1, loose, posts: [{ name: 'All posts', quotes: {}, age: { max, on: '2027-01-10', relax: 'plain' }, edu: { any: [{ level: 'pg' as const, course: ['mtech'], say: 'M.Tech' }] } }] } } });
  const fit = (max: number, loose: boolean, p = me) => fitOf(factsOf(j, read(max, loose), book), p, book, '2026-12-28');
  const mtech: Profile = { ...me, education: [...(me.education ?? []), { id: 'b', level: 'pg', course: 'mtech', subjects: ['civil'], done: true, on: '2025-06' }] };
  assert.equal(fit(30, false, mtech)?.verdict, 'check');
  assert.deepEqual(fit(30, false, mtech)?.posts.map((p) => p.verdict), ['check']);
  assert.equal(ruledOut(fit(30, false)), true);
  assert.equal(ruledOut(fit(30, true)), false);
  assert.equal(ruledOut(fit(21, true)), true);
});

test('a recruitment listed on two sites is shown once, from the site that gives the last date', () => {
  const ibps = job('ibps', 'SBI Recruitment of Rajbhasha Adhikari', { url: 'https://ibpsreg.ibps.in/sbirajmoct26' });
  const sbi = job('sbi', 'RECRUITMENT OF SPECIALIST CADRE OFFICER ON REGULAR BASIS', { ref: 'CRPD/SCO/2026-27/32', lastDate: '2026-12-30' });
  const other = job('isro', 'Recruitment to the post of Director');
  const jobs = [ibps, other, sbi];
  const known = new Map(jobs.map((j) => [j.id, factsOf(j, {}, book)]));
  assert.deepEqual([known.get(ibps.id)?.rule?.id, known.get(sbi.id)?.rule?.id], ['sbi-sco-32', 'sbi-sco-32']);
  assert.deepEqual(once(jobs, known).map((j) => j.id), [other.id, sbi.id]);
  assert.deepEqual(once([ibps, other], known).map((j) => j.id), [ibps.id, other.id]);
});

test('missing details are counted by how many posts they would settle', () => {
  const s = suggest(state([], { ...me, citizen: undefined, experience: undefined }), book, now);
  const m = missing([...s.now, ...s.maybe, ...s.soon]);
  assert.ok(m.length && m.every((x, i) => !i || m[i - 1].count >= x.count));
});

test('cryptic titles are replaced by the posts they are about', () => {
  const dpa = job('ibps', 'DPA Recruitment of AEE and ATM', { opens: '2026-12-05' });
  assert.match(titleOf(dpa, factsOf(dpa, {}, book)), /^Deendayal Port Authority: Assistant Executive Engineer/);
  const advt = job('upsc-advt', 'Direct recruitment to various posts, Advertisement 01/2027', { ref: '01/2027' });
  assert.equal(titleOf(advt, factsOf(advt, {}, book)), advt.title);
  const text = readFileSync(new URL('fixtures/upsc-16.txt', import.meta.url), 'utf8');
  const reads = { [advt.id]: { at: '', tries: 1, ...readNotice(text, '2026-12-24') } };
  assert.equal(titleOf(advt, factsOf(advt, { reads }, book)), 'Advertisement 01/2027: Junior Scientific Officer (Psychology), Veterinary Officer');
  const cse = job('upsc-exam', 'Civil Services (Preliminary) Examination, 2027', { lastDate: '2027-02-02' });
  assert.equal(titleOf(cse, factsOf(cse, {}, book)), cse.title);
  // A result keeps its own title and gets no last date from the exam's rules.
  const result = job('ssc', 'Combined Graduate Level Examination, 2026 - Declaration of Result of Tier-I', { kind: 'result' });
  assert.deepEqual([titleOf(result, factsOf(result, {}, book)), factsOf(result, {}, book).last], [result.title, undefined]);
});
