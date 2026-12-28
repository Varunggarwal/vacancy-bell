import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkPosts, type Book } from '../src/fit.ts';
import { findPdf, readEducation, readNotice, readRegistration } from '../src/notice.ts';
import type { Profile } from '../src/profile.ts';

// Text of real notices, as the phone's PDF reader gives it.
const notice = (name: string, posted?: string) => readNotice(readFileSync(new URL(`fixtures/${name}.txt`, import.meta.url), 'utf8'), posted);
const book = JSON.parse(readFileSync(new URL('../data/eligibility.json', import.meta.url), 'utf8')) as Book;

test('UPSC direct recruitment: every post with its ages, qualification and experience', () => {
  const n = notice('upsc-16', '2026-12-24');
  assert.deepEqual([n.opens, n.last, n.loose, n.posts.length], ['2027-01-14', '2027-02-03', false, 2]);
  const [jso, vet] = n.posts;
  assert.match(jso.name, /^Junior Scientific Officer \(Psychology\)/);
  assert.deepEqual(jso.age, { by: { UR: 30 }, on: '2027-02-03', relax: 'advt' });
  assert.deepEqual(jso.edu?.any.map((o) => [o.level, o.in]), [['pg', ['psychology']]]);
  assert.equal(jso.needs?.[0].is === 'anyexp' && jso.needs[0].years, 2);
  assert.deepEqual(vet.age?.by, { UR: 35, EWS: 35, SC: 40 });
  assert.deepEqual(vet.edu?.any.map((o) => [o.level, o.course]), [['degree', ['bvsc']]]);
  assert.equal(vet.needs, undefined);
  const law = notice('upsc-15', '2026-12-11');
  assert.equal(law.last, '2027-01-01');
  assert.deepEqual(law.posts[0].age?.by, { UR: 40, EWS: 40, OBC: 43, SC: 45 });
  assert.ok(law.posts[0].edu?.any.some((o) => o.level === 'degree' && o.in?.includes('law')));
});

test('SBI adverts: the summary at the top', () => {
  const n = notice('sbi-37', '2026-12-22');
  assert.deepEqual([n.opens, n.last, n.posts.map((p) => p.name)], ['2026-12-22', '2027-01-11', ['Market Research Analyst', 'Process Analyst']]);
  for (const p of n.posts) {
    assert.deepEqual([p.age?.min, p.age?.max, p.age?.on], [27, 35, '2026-11-30']);
    assert.equal(p.edu?.any[0].level, 'pg');
    assert.equal(p.edu?.any[0].min, 60);
    assert.match(p.quotes.experience ?? '', /Minimum 3 years/);
  }
  assert.deepEqual(notice('sbi-33', '2026-12-10').posts.map((p) => p.age?.max), [60, 62]);
  const dgm = notice('sbi-35', '2026-12-10').posts[0];
  assert.deepEqual([dgm.age?.max, dgm.edu?.any[0].course, dgm.needs?.[0].is === 'anyexp' && dgm.needs[0].years], [50, ['btech'], 15]);
  const hindi = notice('sbi-32', '2026-11-30');
  assert.deepEqual([hindi.last, hindi.posts[0].age?.min, hindi.posts[0].age?.max, hindi.posts[0].age?.on], ['2026-12-20', 23, 32, '2026-10-31']);
});

test('bilingual notices with tables: dates and the widest age limit', () => {
  const lpsc = notice('isro-lpsc', '2026-09-26');
  assert.deepEqual([lpsc.loose, lpsc.last, lpsc.posts[0].age?.max], [true, '2026-10-13', 30]);
  assert.deepEqual([...new Set(lpsc.posts[0].edu?.any.flatMap((o) => o.course ?? []))], ['btech', 'mtech']);
  const sdsc = notice('isro-sdsc', '2026-10-19');
  assert.deepEqual([sdsc.last, sdsc.posts[0].age?.min, sdsc.posts[0].age?.max], ['2026-11-09', 18, 35]);
  const hsfc = notice('isro-hsfc', '2026-10-09');
  assert.equal(hsfc.last, '2026-11-08');
  assert.ok(hsfc.posts[0].edu?.any.some((o) => o.course?.includes('mbbs')));
  assert.deepEqual(notice('rcf-operator').posts[0].age?.by, { UR: 30, EWS: 30, SC: 35, ST: 35, OBC: 33 });
});

test('qualifications in words', () => {
  const q = (s: string) => readEducation(s).map((o) => [o.level, o.course?.join(), o.in?.join(), o.min]);
  assert.deepEqual(q('Graduate in any discipline from a recognised University'), [['degree', undefined, undefined, undefined]]);
  assert.deepEqual(q('Post Graduate Degree in Economics with 55% marks'), [['pg', undefined, 'economics,agrieco', 55]]);
  assert.deepEqual(q('B.Com with minimum 60% marks or CA'), [['degree', 'bcom', undefined, 60]]);
  assert.deepEqual(q('Diploma in Civil Engineering'), [['diploma', undefined, 'civil', undefined]]);
  assert.deepEqual(q('10th pass'), [['x', undefined, undefined, undefined]]);
  assert.deepEqual(q('Desirable: knowledge of Punjabi'), []);
});

test('a notice the app read is compared like any other', () => {
  const p: Profile = { dob: '1998-05-10', gender: 'female', category: 'UR', class10: 'passed', class12: 'passed', education: [{ id: 'a', level: 'degree', course: 'ba', subjects: ['psychology'], done: true, on: '2020-06' }, { id: 'b', level: 'pg', course: 'ma', subjects: ['psychology'], done: true, on: '2022-06' }], experience: [{ kind: 'hr', years: 3 }] };
  const r = checkPosts(notice('upsc-16', '2026-12-24').posts, p, { today: '2026-12-28', book });
  assert.match(r.posts[0].post.name, /Psychology/);
  assert.equal(r.verdict, 'check');
  assert.equal(r.posts[1].verdict, 'no');
  // Without the experience it asks for, the post is ruled out.
  assert.equal(checkPosts(notice('upsc-16', '2026-12-24').posts, { ...p, experience: [] }, { today: '2026-12-28', book }).verdict, 'no');
});

test('IBPS registration pages and links to the notice file', () => {
  const t = "Recruitment to the post of Assistant Manager in Grade 'A' (RDBS / Rajbhasha) Recruitment to the post of Assistant Manager in Grade 'A' (RDBS / Rajbhasha) Important Events Dates Commencement of online registration of application 23/12/2026 Closure of registration of application 11/01/2027 05:00 PM Closure for editing application details 11/01/2027";
  assert.deepEqual(readRegistration(t), { title: "Recruitment to the post of Assistant Manager in Grade 'A' (RDBS / Rajbhasha)", opens: '2026-12-23', last: '2027-01-11' });
  const isro = '<a href="/x/2026/Dec/Extension_02122026.pdf">Extension: Circular</a><a href="/x/2026/Oct/Accounts_26102026.pdf">Bilingual Advertisement</a><a href="/x/BIODATA.pdf">Bio-data format</a>';
  assert.equal(findPdf(isro, 'https://www.isro.gov.in/DOSRecruitment11.html'), 'https://www.isro.gov.in/x/2026/Oct/Accounts_26102026.pdf');
  const upsc = '<script>{"u":"https://www.upsc.gov.in/uploads/2026/11/Notif-CSP-2027-Hindi-1.pdf","v":"https://www.upsc.gov.in/uploads/2026/11/Notif-CSP-2027-Engl-1.pdf"}</script>';
  assert.equal(findPdf(upsc, 'https://www.upsc.gov.in/x/'), 'https://www.upsc.gov.in/uploads/2026/11/Notif-CSP-2027-Engl-1.pdf');
  assert.equal(findPdf('<p>none</p>', 'https://x.in/'), undefined);
});
