import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkPost, checkPosts, cycleOf, type Book, type EduOption, type Post, type Rule } from '../src/fit.ts';
import { ageOn, COURSES, EXPERIENCE_KINDS, isReady, LANGUAGES, makeDob, STATES, SUBJECTS_12, type Category, type Profile } from '../src/profile.ts';

const book = JSON.parse(readFileSync(new URL('../data/eligibility.json', import.meta.url), 'utf8')) as Book;
const today = '2026-12-28';
const rule = (id: string) => book.rules.find((r) => r.id === id) as Rule;
const post = (id: string, name: string) => rule(id).posts.find((p) => p.name.includes(name)) as Post;
const degree = { id: '1', level: 'degree' as const, course: 'ba', subjects: ['history'], pct: 62, done: true, on: '2024-06' };
const person = (x: Partial<Profile> = {}): Profile => ({
  dob: '2002-05-10', gender: 'male', category: 'UR', pwbd: false, marital: 'single', citizen: 'indian', class10: 'passed', class12: 'passed', subjects12: ['arts'], pct12: 70, education: [degree], experience: [], employer: 'none', exServiceman: false, ...x,
});
const age = (p: Post, x: Partial<Profile>, shift = 0) => checkPost(p, person(x), { today, shift, book }).checks.find((c) => c.label === 'Age');
const day = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// Dates of birth as printed in the notices: rule, post, category, earliest, latest.
const PRINTED: [string, string, Category, string, string?][] = [
  ['upsc-cse', 'Civil', 'UR', '1994-08-02', '2005-08-01'], ['upsc-ifos', 'Forest', 'UR', '1994-08-02', '2005-08-01'], ['upsc-ese', 'Engineering', 'UR', '1997-01-02', '2006-01-01'], ['upsc-geo', 'Geologist', 'UR', '1995-01-02', '2006-01-01'],
  ['upsc-capf', 'Commandant', 'UR', '2001-08-02', '2006-08-01'], ['upsc-cms', 'Railways', 'UR', '1994-08-02'], ['upsc-iesiss', 'Economic', 'UR', '1996-08-02', '2005-08-01'],
  ['upsc-cds1', 'Indian Military', 'UR', '2004-01-01', '2009-01-01'], ['upsc-cds1', 'Air Force', 'UR', '2004-01-01', '2008-01-01'], ['upsc-cds1', 'men', 'UR', '2003-01-01', '2009-01-01'], ['upsc-nda1', 'Army', 'UR', '2008-07-01', '2011-07-01'],
  ['ibps-po', 'Probationary', 'UR', '1996-07-02', '2006-07-01'], ['ibps-clerk', 'Customer', 'UR', '1998-08-02', '2006-08-01'], ['ibps-so', 'Law', 'UR', '1996-07-02', '2006-07-01'],
  ['ibps-rrb', 'Office Assistant', 'UR', '1998-09-02', '2008-09-01'], ['ibps-rrb', 'Scale I (', 'UR', '1996-09-02', '2008-09-01'], ['ibps-rrb', 'Scale II, General', 'UR', '1994-09-02', '2005-09-01'], ['ibps-rrb', 'Scale III', 'UR', '1986-09-02', '2005-09-01'],
  ['sbi-clerk', 'Junior', 'UR', '1998-04-02', '2006-04-01'], ['sbi-po', 'Probationary', 'UR', '1996-04-02', '2005-04-01'], ['sbi-cbo', 'Circle', 'UR', '1996-01-01', '2004-12-31'],
  ['rrb-alp', 'Loco', 'UR', '1996-07-02', '2008-07-01'], ['rrb-alp', 'Loco', 'OBC', '1993-07-02', '2008-07-01'], ['rrb-alp', 'Loco', 'SC', '1991-07-02', '2008-07-01'],
  ['rrb-technician', 'Grade I (', 'UR', '1993-07-02', '2008-07-01'], ['rrb-technician', 'Grade I (', 'OBC', '1990-07-02'], ['rrb-technician', 'Grade I (', 'ST', '1988-07-02'], ['rrb-technician', 'other trades', 'UR', '1996-07-02', '2008-07-01'],
  ['rrb-ntpc-graduate', 'Senior', 'UR', '1994-01-02', '2009-01-01'], ['rrb-ntpc-graduate', 'Senior', 'OBC', '1991-01-02'], ['rrb-ntpc-graduate', 'Senior', 'SC', '1989-01-02'],
  ['rrb-ntpc-ug', 'Ticket', 'UR', '1997-01-02', '2009-01-01'], ['rrb-ntpc-ug', 'Ticket', 'OBC', '1994-01-02'], ['rrb-ntpc-ug', 'Ticket', 'ST', '1992-01-02'], ['rrb-sm', 'Station', 'UR', '1994-01-02', '2007-01-01'], ['rrb-groupd', 'Track', 'UR', '1993-01-02', '2008-01-01'],
  ['ssc-cgl', 'Tax', 'UR', '1999-08-02', '2008-08-01'], ['ssc-cgl', 'Income', 'UR', '1996-08-02', '2008-08-01'], ['ssc-cgl', 'Section Officer', 'UR', '1996-08-02', '2006-08-01'], ['ssc-cgl', 'Junior Stat', 'UR', '1994-08-02', '2008-08-01'],
  ['ssc-chsl', 'Lower', 'UR', '1999-08-02', '2008-08-01'], ['ssc-cpo', 'Delhi', 'UR', '2001-08-02', '2006-08-01'], ['ssc-je', '(Civil) in CPWD', 'UR', '1994-08-02', '2008-08-01'], ['ssc-gd', 'Constable', 'UR', '2003-01-02', '2008-01-01'],
  ['rbi-gradeb', 'General', 'UR', '1996-04-02', '2005-04-01'], ['rbi-assistant', 'Assistant', 'UR', '1998-02-02', '2006-02-01'], ['nabard-a', 'General', 'UR', '1996-12-02', '2005-12-01'], ['nabard-a', 'Security', 'UR', '1986-12-02', '2001-12-01'],
  ['barc-ddfs-2027', 'Doctoral', 'UR', '1999-08-01'],
  ['nsc-2026', 'Agriculture or', 'UR', '2000-01-09', '2009-01-08'], ['nsc-2026', 'Junior Officer', 'UR', '1997-01-09', '2009-01-08'], ['nsc-2026', 'Management Trainee, HR', 'OBC', '1997-01-09'], ['dpa-2026', '(Civil)', 'UR', '1996-12-02'], ['dpa-2026', '(Civil)', 'OBC', '1993-12-02'],
  ['pb-senior-assistant', 'Senior', 'UR', '1989-01-02', '2008-01-01'], ['pb-clerk', 'Clerk', 'UR', '1989-01-02', '2008-01-01'], ['sainik-bank-2026', 'Junior', 'UR', '1991-12-01', '2004-11-30'],
  ['ssc-cgl', 'CBI', 'UR', '1996-08-02', '2006-08-01'], ['ssc-cgl', 'Sub-Inspector in the Central Bureau', 'UR', '1999-08-02', '2008-08-01'], ['ssc-cpo', 'Fire', 'UR', '1996-08-02', '2008-08-01'], ['ssc-je', 'Telecom', 'UR', '1996-08-02', '2008-08-01'],
  ['ssc-steno', 'Grade C', 'UR', '1996-08-02', '2008-08-01'], ['ssc-steno', 'Grade D', 'UR', '1999-08-02', '2008-08-01'], ['ssc-mts', 'most offices', 'UR', '2000-08-02', '2007-08-01'], ['ssc-mts', 'Havaldar', 'UR', '1998-08-02', '2007-08-01'],
  ['rrb-je', 'Civil', 'UR', '1994-01-02', '2009-01-01'], ['rrb-je', 'Civil', 'OBC', '1991-01-02'], ['rrb-je', 'Civil', 'SC', '1989-01-02'], ['rrb-sm', 'Station', 'OBC', '1991-01-02'], ['rrb-sm', 'Station', 'ST', '1989-01-02'],
];

test('age limits give the same dates of birth as the notices print', () => {
  for (const [id, name, category, from, to] of PRINTED) {
    const p = post(id, name);
    assert.ok(p, `${id} ${name}`);
    assert.equal(age(p, { category, dob: from })?.mark, 'yes', `${id} ${name} ${category} ${from}`);
    assert.equal(age(p, { category, dob: day(from, -1) })?.mark, 'no', `${id} ${name} ${category} before ${from}`);
    if (!to) continue;
    assert.equal(age(p, { category, dob: to })?.mark, 'yes', `${id} ${name} ${category} ${to}`);
    assert.equal(age(p, { category, dob: day(to, 1) })?.mark, 'no', `${id} ${name} ${category} after ${to}`);
  }
});

test('age relaxation: disability, military service, widows, serving staff', () => {
  const po = post('ibps-po', 'Probationary');
  assert.equal(age(po, { dob: '1986-07-02', pwbd: true })?.mark, 'yes');
  assert.equal(age(po, { dob: '1983-07-02', pwbd: true, category: 'OBC' })?.mark, 'yes');
  assert.equal(age(po, { dob: '1981-07-02', pwbd: true, category: 'SC' })?.mark, 'yes');
  assert.equal(age(po, { dob: '1981-07-01', pwbd: true, category: 'SC' })?.mark, 'no');
  // Officers' posts add five years after at least five years of service.
  assert.equal(age(po, { dob: '1991-07-02', exServiceman: true, serviceYears: 6 })?.mark, 'yes');
  assert.equal(age(po, { dob: '1991-07-02', exServiceman: true, serviceYears: 3 })?.mark, 'no');
  assert.equal(age(po, { dob: '1991-07-02', exServiceman: true })?.field, 'service');
  // National Seeds Corporation takes the years served off the age, but not for its quality control posts.
  const seeds = { exServiceman: true, serviceYears: 17 };
  assert.equal(age(post('nsc-2026', 'Agriculture or'), { ...seeds, dob: '1980-01-09' })?.mark, 'yes');
  assert.equal(age(post('nsc-2026', 'Agriculture or'), { ...seeds, dob: '1980-01-08' })?.mark, 'no');
  assert.equal(age(post('nsc-2026', 'Quality'), { ...seeds, dob: '1995-01-09' })?.mark, 'yes');
  assert.equal(age(post('nsc-2026', 'Quality'), { ...seeds, dob: '1995-01-08' })?.mark, 'no');
  // Port staff can apply up to 55. The form cannot say which public company a person works for, so this is a question.
  assert.equal(age(post('dpa-2026', '(Civil)'), { dob: '1980-01-01' })?.mark, 'no');
  assert.equal(age(post('dpa-2026', '(Civil)'), { dob: '1980-01-01', employer: 'psu' })?.mark, 'ask');
  // Clerks and railways take the service off the age and add three years.
  const clerk = post('ibps-clerk', 'Customer');
  assert.equal(age(clerk, { dob: '1980-08-02', exServiceman: true, serviceYears: 15 })?.mark, 'yes');
  assert.equal(age(clerk, { dob: '1980-08-02', exServiceman: true, serviceYears: 14 })?.mark, 'no');
  assert.equal(age(clerk, { dob: '1991-08-02', gender: 'female', marital: 'widowed' })?.mark, 'yes');
  assert.equal(age(clerk, { dob: '1988-08-02', gender: 'female', marital: 'widowed', category: 'OBC' })?.mark, 'yes');
  assert.equal(age(clerk, { dob: '1991-08-02', gender: 'male', marital: 'widowed' })?.mark, 'no');
  const ntpc = post('rrb-ntpc-graduate', 'Senior');
  assert.equal(age(ntpc, { dob: '1987-01-02', employer: 'railway', employerYears: 4 })?.mark, 'yes');
  assert.equal(age(ntpc, { dob: '1987-01-02', employer: 'central', employerYears: 4 })?.mark, 'no');
});

test('each notice gives its own age relaxation', () => {
  // ISRO names only central government staff, ex-servicemen and persons with disability. Nobody else gets more years.
  const isro = post('isro-sc', 'Electronics');
  for (const category of ['UR', 'OBC', 'SC', 'ST'] as const) {
    assert.equal(age(isro, { category, dob: '1998-09-17' })?.mark, 'yes', category);
    assert.equal(age(isro, { category, dob: '1998-09-16' })?.mark, 'no', category);
  }
  assert.equal(age(isro, { dob: '1995-01-01', employer: 'central', employerYears: 4 })?.mark, 'ask');
  assert.equal(age(isro, { dob: '1989-01-01', pwbd: true })?.mark, 'yes');
  const barc = post('barc-oces-2027', 'engineering');
  for (const [category, from] of [['UR', '2001-08-02'], ['OBC', '1998-08-02'], ['SC', '1996-08-02']] as const) {
    assert.equal(age(barc, { category, dob: from })?.mark, 'yes', category);
    assert.equal(age(barc, { category, dob: day(from, -1) })?.mark, 'no', category);
  }
  // RCF: five years for ex-servicemen for the operator post, but service and three years for the other posts.
  assert.equal(age(post('rcf-operator-2026', 'Operator'), { dob: '1985-01-01', exServiceman: true, serviceYears: 15 })?.mark, 'no');
  assert.equal(age(post('rcf-various-2026', 'Crane'), { dob: '1985-01-01', exServiceman: true, serviceYears: 15 })?.mark, 'yes');
});

test('SSC gives serving staff and widows more years only for Group C posts', () => {
  const clerk = post('ssc-cgl', 'Tax Assistant');
  const inspector = post('ssc-cgl', 'Inspector of Income Tax');
  const staff = { dob: '1988-08-02', employer: 'central' as const, employerYears: 5 };
  assert.deepEqual([age(clerk, staff)?.mark, age(inspector, staff)?.mark], ['yes', 'no']);
  const widow = { dob: '1992-08-02', gender: 'female' as const, marital: 'widowed' as const };
  assert.deepEqual([age(clerk, widow)?.mark, age(inspector, widow)?.mark], ['yes', 'no']);
});

test('Punjab posts: years for people of the state, not added together', () => {
  const pcs = post('pb-pcs', 'Executive');
  const at = (years: number, x: Partial<Profile>) => age(pcs, { dob: `${2027 - years}-01-02`, state: 'Punjab', ...x }, 2)?.mark;
  assert.deepEqual([at(37, {}), at(38, {})], ['yes', 'no']);
  assert.deepEqual([at(42, { category: 'SC' }), at(43, { category: 'SC' }), at(40, { category: 'SC', state: 'Haryana' })], ['yes', 'no', 'no']);
  assert.deepEqual([at(47, { pwbd: true, category: 'SC' }), at(48, { pwbd: true, category: 'SC' })], ['yes', 'no']);
  assert.deepEqual([at(45, { employer: 'state', employerYears: 1 }), at(42, { gender: 'female', marital: 'widowed' })], ['yes', 'yes']);
  // Years of military service come off the age, and three more years are allowed.
  const served = { exServiceman: true, serviceYears: 17 };
  assert.deepEqual([at(57, served), at(58, served), at(45, { ...served, state: 'Haryana' })], ['yes', 'no', 'no']);
  const police = post('pb-pcs', 'Police');
  assert.equal(age(police, { dob: '1990-01-02', state: 'Punjab', employer: 'state', employerYears: 5 }, 2)?.mark, 'no');
  assert.equal(age(police, { dob: '1994-01-02', state: 'Punjab', category: 'OBC' }, 2)?.mark, 'yes');
});

test('the age line says whether the day has passed', () => {
  assert.match(age(post('nabard-a', 'General'), {})?.text ?? '', /^You were 24 years 6 months on 1 Dec 2026\./);
  assert.match(age(post('upsc-cse', 'Civil'), {}, 1)?.text ?? '', /^You will be 25 years 2 months on 1 Aug 2027\./);
});

test('category years count only where seats are reserved', () => {
  const jso = post('upsc-advt-16-2026', 'Psychology');
  assert.equal(age(jso, { dob: '1995-06-01', category: 'OBC' })?.mark, 'no');
  assert.equal(age(jso, { dob: '1997-06-01', category: 'OBC' })?.mark, 'yes');
  assert.equal(age(jso, { dob: '1988-06-01', pwbd: true })?.mark, 'yes');
  const vet = post('upsc-advt-16-2026', 'Veterinary');
  assert.equal(age(vet, { dob: '1988-06-01', category: 'SC' })?.mark, 'yes');
  assert.equal(age(vet, { dob: '1988-06-01', category: 'UR' })?.mark, 'no');
  // Punjab's extra years are for people of Punjab.
  const clerk = post('pb-clerk', 'Clerk');
  assert.equal(age(clerk, { dob: '1985-06-01', category: 'SC', state: 'Punjab' })?.mark, 'yes');
  assert.equal(age(clerk, { dob: '1985-06-01', category: 'SC', state: 'Haryana' })?.mark, 'no');
});

test('the next round of a yearly exam moves the dates by a year', () => {
  const cse = post('upsc-cse', 'Civil');
  assert.equal(age(cse, { dob: '1995-08-02' }, 1)?.mark, 'yes');
  assert.equal(age(cse, { dob: '1995-08-01' }, 1)?.mark, 'no');
  assert.equal(age(cse, { dob: '2006-08-01' }, 1)?.mark, 'yes');
  // NDA II 2027, two rounds after the notice that was read.
  assert.equal(age(post('upsc-nda2', 'Army'), { dob: '2009-01-01' }, 2)?.mark, 'yes');
  assert.equal(age(post('upsc-nda2', 'Army'), { dob: '2008-12-31' }, 2)?.mark, 'no');
});

const edu = (p: Post, x: Partial<Profile>, shift = 0) => checkPost(p, person(x), { today, shift, book }).checks.find((c) => c.label === 'Education');
const course = (level: any, id: string, subjects: string[] = [], x = {}) => ({ id: id + subjects, level, course: id, subjects, done: true, on: '2024-06', ...x });

test('education: level, subject and marks', () => {
  assert.equal(edu(post('ibps-po', 'Probationary'), {})?.mark, 'yes');
  assert.equal(edu(post('ibps-po', 'Probationary'), { education: [] })?.mark, 'no');
  assert.equal(edu(post('ibps-po', 'Probationary'), { education: undefined })?.mark, 'ask');
  assert.equal(edu(post('ibps-so', 'IT'), {})?.mark, 'no');
  assert.equal(edu(post('ibps-so', 'IT'), { education: [course('degree', 'btech', ['cse'])] })?.mark, 'yes');
  assert.equal(edu(post('ibps-so', 'IT'), { education: [course('degree', 'bca'), course('pg', 'mca')] })?.mark, 'yes');
  const nabard = post('nabard-a', 'General');
  assert.equal(edu(nabard, {})?.mark, 'yes');
  assert.match(edu(nabard, { education: [{ ...degree, pct: 59.99 }] })?.text ?? '', /59\.99%\. This needs 60%/);
  assert.equal(edu(nabard, { education: [{ ...degree, pct: 56 }], category: 'SC' })?.mark, 'yes');
  assert.equal(edu(nabard, { education: [{ ...degree, pct: undefined }] })?.field, 'education');
  // OBC candidates get no relaxation in marks here.
  assert.equal(edu(nabard, { education: [{ ...degree, pct: 56 }], category: 'OBC' })?.mark, 'no');
  const ntpc = post('rrb-ntpc-ug', 'Ticket');
  assert.equal(edu(ntpc, { pct12: 45, education: [] })?.mark, 'no');
  assert.equal(edu(ntpc, { pct12: 45, education: [], category: 'ST' })?.mark, 'yes');
  assert.equal(edu(ntpc, { pct12: 45 })?.mark, 'yes');
});

test('education: ex-servicemen who passed Class 10 can apply for clerical posts', () => {
  const clerk = post('ibps-clerk', 'Customer');
  const edu = (x: Partial<Profile>) => checkPost(clerk, person({ class12: 'no', education: [], ...x }), { today, book }).checks.find((c) => c.label === 'Education');
  assert.equal(edu({ exServiceman: true, serviceYears: 16 })?.mark, 'ask');
  assert.equal(edu({ exServiceman: true, serviceYears: 9 })?.mark, 'no');
  assert.equal(edu({ exServiceman: true })?.field, 'service');
  assert.deepEqual([edu({})?.mark, edu({})?.text], ['no', 'This needs a degree in any subject.']);
});

test('education: other marks for an M.Tech than for an M.Sc', () => {
  const maps = post('isro-nesac-2026', 'maps and GIS');
  const edu = (course: string, pct: number) => checkPost(maps, person({ education: [{ id: '1', level: 'pg', course, subjects: ['remote'], pct, done: true }] }), { today, book }).checks.find((c) => c.label === 'Education')?.mark;
  assert.deepEqual([edu('msc', 65), edu('msc', 62), edu('mtech', 62), edu('mtech', 59)], ['yes', 'no', 'yes', 'no']);
});

test('education: Class 12 subjects and marks', () => {
  const pcm = ['physics', 'chemistry', 'maths'];
  assert.equal(edu(post('upsc-nda1', 'Naval'), { subjects12: pcm, education: [] })?.mark, 'yes');
  assert.equal(edu(post('upsc-nda1', 'Naval'), { subjects12: ['physics', 'chemistry', 'biology'], education: [] })?.mark, 'no');
  assert.equal(edu(post('upsc-nda1', 'Army'), { education: [] })?.mark, 'yes');
  assert.equal(edu(post('upsc-cds1', 'Air Force'), { subjects12: pcm })?.mark, 'yes');
  assert.equal(edu(post('upsc-cds1', 'Air Force'), {})?.mark, 'no');
  const jso = post('ssc-cgl', 'Junior Stat');
  assert.equal(edu(jso, { subjects12: pcm, maths12: 65 })?.mark, 'yes');
  assert.equal(edu(jso, { subjects12: pcm, maths12: 55 })?.mark, 'no');
  assert.equal(edu(jso, { subjects12: pcm })?.field, 'school');
  assert.equal(edu(jso, { education: [course('degree', 'bsc', ['maths', 'stats'])] })?.mark, 'yes');
});

test('education: final-year students and cut-off dates', () => {
  const now = { ...degree, done: false, on: '2027-06' };
  assert.match(edu(post('upsc-cse', 'Civil'), { education: [now] }, 1)?.text ?? '', /can apply while still studying/);
  assert.equal(edu(post('upsc-cds1', 'Indian Military'), { education: [now] })?.mark, 'yes');
  assert.equal(edu(post('upsc-cds1', 'Air Force'), { education: [{ ...now, on: '2027-12' }], subjects12: ['physics', 'maths'] })?.mark, 'no');
  // Banks want the result before the last date, so this year's round is lost and the next one is open.
  assert.equal(edu(post('ibps-po', 'Probationary'), { education: [now] })?.mark, 'no');
  assert.equal(edu(post('ibps-po', 'Probationary'), { education: [now] }, 1)?.mark, 'yes');
  assert.equal(edu(post('ibps-po', 'Probationary'), { education: [{ ...now, on: '2027-08' }] }, 1)?.mark, 'no');
  // Passed this month, after NABARD's cut-off of 1 December 2026.
  assert.equal(edu(post('nabard-a', 'General'), { education: [{ ...degree, on: '2026-12' }] })?.mark, 'yes');
  assert.equal(edu(post('nabard-a', 'Computer'), { education: [course('degree', 'btech', ['cse'], { pct: 70, done: false, on: '2027-06' })] })?.mark, 'no');
});

test('education: without a date in the notice, the result must be out by the last date to apply', () => {
  const isro = post('isro-sc', 'Computer');
  const edu = (on: string, last?: string) => checkPost(isro, person({ education: [{ id: '1', level: 'degree', course: 'btech', subjects: ['cse'], pct: 80, done: false, on }] }), { today, shift: 1, last, book }).checks.find((c) => c.label === 'Education');
  assert.deepEqual([edu('2027-05', '2027-09-16')?.mark, edu('2027-05', '2027-09-16')?.text], ['yes', 'B.E. or B.Tech (Computer Science): your result must be out by 16 Sep 2027.']);
  assert.equal(edu('2027-11', '2027-09-16')?.mark, 'no');
  assert.equal(edu('2027-05')?.mark, 'no');
});

test('a master’s degree implies a bachelor’s degree, but not its marks or subject', () => {
  const ma = [course('pg', 'ma', ['economics'], { pct: 58 })];
  assert.equal(edu(post('ibps-po', 'Probationary'), { education: ma })?.mark, 'yes');
  assert.equal(edu(post('ibps-rrb', 'Scale II, General'), { education: ma })?.mark, 'ask');
  assert.equal(edu(post('upsc-iesiss', 'Economic'), { education: ma })?.mark, 'yes');
});

test('physical, gender, marital and other conditions', () => {
  const v = (p: Post, x: Partial<Profile>) => checkPost(p, person(x), { today, book });
  const capf = post('upsc-capf', 'Commandant');
  assert.equal(v(capf, { dob: '2003-05-10', height: 165, chest: 81, weight: 55 }).verdict, 'yes');
  assert.equal(v(capf, { dob: '2003-05-10', height: 164.9, chest: 81, weight: 55 }).verdict, 'no');
  assert.equal(v(capf, { dob: '2003-05-10' }).verdict, 'check');
  assert.equal(v(capf, { dob: '2003-05-10', gender: 'female', height: 157, weight: 46 }).verdict, 'yes');
  const gd = post('ssc-gd', 'Constable');
  const fit = { dob: '2006-05-10', chest: 82 };
  assert.equal(v(gd, { ...fit, height: 163, category: 'ST' }).verdict, 'yes');
  assert.equal(v(gd, { ...fit, height: 170 }).verdict, 'yes');
  assert.equal(v(gd, { ...fit, height: 163 }).verdict, 'check');
  assert.equal(v(gd, { ...fit, height: 156 }).verdict, 'no');
  assert.equal(v(post('upsc-cds1', 'women'), { gender: 'male', dob: '2004-05-10' }).verdict, 'no');
  assert.equal(v(post('upsc-cds1', 'Indian Military'), { dob: '2004-05-10', marital: 'married' }).verdict, 'no');
  assert.equal(v(post('rrb-alp', 'Loco'), { eyes: 'glasses', education: [course('iti', 'iti', ['fitter'])] }).verdict, 'no');
  assert.equal(v(post('rrb-alp', 'Loco'), { eyes: 'clear', education: [course('iti', 'iti', ['fitter'])] }).verdict, 'yes');
  assert.equal(v(post('rrb-alp', 'Loco'), { eyes: 'clear', pwbd: true, education: [course('iti', 'iti', ['fitter'])] }).verdict, 'no');
  assert.equal(v(post('upsc-cse', 'Civil'), { attemptsCse: 6 }).verdict, 'no');
  assert.equal(v(post('upsc-cse', 'Civil'), { attemptsCse: 6, category: 'OBC' }).verdict, 'yes');
  assert.equal(v(post('upsc-cse', 'Civil'), { attemptsCse: 15, category: 'SC' }).verdict, 'yes');
  assert.equal(v(post('dpa-2026', 'Traffic'), {}).verdict, 'no');
  assert.equal(v(post('dpa-2026', 'Traffic'), { category: 'OBC' }).verdict, 'yes');
  assert.equal(v(post('ippb-2026', 'Junior'), {}).verdict, 'no');
  assert.equal(v(post('ippb-2026', 'Junior'), { employer: 'state' }).verdict, 'check');
  assert.equal(v(post('upsc-ldce', 'CBI'), {}).verdict, 'no');
});

test('persons with disability are told to check the types a post is open to', () => {
  const said = (id: string, name: string, x: Partial<Profile>) => checkPost(post(id, name), person(x), { today, book }).checks.filter((c) => c.label === 'Disability').map((c) => c.mark);
  assert.deepEqual(said('ibps-po', 'Probationary', { pwbd: true }), ['note']);
  assert.deepEqual(said('rrb-alp', 'Loco', { pwbd: true }), ['no']);
  assert.deepEqual(said('ibps-po', 'Probationary', {}), []);
});

test('what ex-servicemen need instead', () => {
  const served = { dob: '1983-05-10', exServiceman: true, serviceYears: 16 };
  const school = { ...served, class12: 'no' as const, education: [] };
  assert.equal(checkPost(post('rbi-assistant', 'Assistant'), person(school), { today, book }).checks.find((c) => c.label === 'Education')?.mark, 'yes');
  assert.equal(checkPost(post('rbi-assistant', 'Assistant'), person({ ...school, serviceYears: 14 }), { today, book }).checks.find((c) => c.label === 'Education')?.mark, 'no');
  // Sainik bank: up to 45 years old and 50% marks, however long the service was.
  const bank = post('sainik-bank-2026', 'Junior');
  const half = { education: [{ ...degree, pct: 52 }] };
  const marks = (x: Partial<Profile>) => { const f = checkPost(bank, person({ ...half, ...x }), { today, book }); return ['Age', 'Education'].map((l) => f.checks.find((c) => c.label === l)?.mark); };
  assert.deepEqual(marks({}), ['yes', 'no']);
  assert.deepEqual(marks(served), ['yes', 'yes']);
  assert.deepEqual(marks({ ...served, serviceYears: undefined })[1], 'yes');
  assert.deepEqual(marks({ ...served, dob: '1981-11-30' }), ['no', 'yes']);
});

test('experience', () => {
  const cbo = post('sbi-cbo', 'Circle');
  const v = (x: Partial<Profile>) => checkPost(cbo, person({ dob: '1999-05-10', ...x }), { today, book });
  assert.equal(v({ experience: [{ kind: 'bank', years: 2 }] }).verdict, 'yes');
  assert.equal(v({ experience: [{ kind: 'bank', years: 1 }] }).verdict, 'no');
  assert.equal(v({ experience: [{ kind: 'teaching', years: 5 }] }).verdict, 'no');
  assert.equal(v({ experience: undefined }).verdict, 'check');
  // Military Engineer Services asks for two years only from diploma holders.
  const mes = post('ssc-je', '(Civil) in Military');
  assert.equal(checkPost(mes, person({ education: [course('degree', 'btech', ['civil'])] }), { today, book }).verdict, 'yes');
  assert.equal(checkPost(mes, person({ education: [course('diploma', 'dipengg', ['civil'])] }), { today, book }).verdict, 'no');
});

test('rounds: open now, dates known, dates estimated, awaited, over', () => {
  assert.deepEqual(cycleOf(rule('nabard-a'), today), { shift: 0, state: 'open', opens: '2026-12-23', last: '2027-01-11', sure: true });
  assert.deepEqual(cycleOf(rule('upsc-cse'), today), { shift: 1, state: 'soon', opens: '2027-01-13', last: '2027-02-02', sure: true });
  assert.equal(cycleOf(rule('upsc-cse'), '2027-01-20').state, 'open');
  assert.deepEqual(cycleOf(rule('upsc-cse'), '2027-03-01'), { shift: 2, state: 'soon', opens: '2028-02-04', last: '2028-02-24', sure: false });
  assert.deepEqual(cycleOf(rule('ibps-po'), today), { shift: 1, state: 'soon', opens: '2027-07-01', last: '2027-07-21', sure: false });
  assert.equal(cycleOf(rule('ssc-gd'), today).state, 'awaited');
  assert.equal(cycleOf(rule('upsc-nda2'), today).shift, 2);
  assert.equal(cycleOf(rule('sbi-sco-33'), '2027-01-02').state, 'over');
  assert.equal(cycleOf(rule('upsc-advt-16-2026'), today).state, 'soon');
});

test('the best post decides, and every rule can be worked out for anyone', () => {
  const r = checkPosts(rule('nabard-a').posts, person(), { today, book });
  assert.equal(r.verdict, 'yes');
  assert.match(r.posts[0].post.name, /General/);
  const people = [person(), person({ gender: 'female', category: 'ST', pwbd: true }), { dob: '2010-01-01', gender: 'male', category: 'OBC', class10: 'studying' } as Profile, person({ education: undefined, experience: undefined, employer: undefined })];
  for (const x of book.rules) {
    assert.ok(x.link.startsWith('https://'), x.id);
    for (const p of people) for (const shift of [0, 1]) for (const c of checkPosts(x.posts, p, { today, shift, book }).posts.flatMap((q) => q.checks)) {
      assert.ok(c.text && c.label, `${x.id}`);
      assert.doesNotMatch(c.text, /undefined|NaN|\.\.(?!\.)|\s\./, `${x.id}: ${c.text}`);
    }
  }
});

test('rules use only the names the details form has', () => {
  const subjects = new Set(COURSES.flatMap((c) => [...(c.fixed ?? []), ...(c.subjects ?? []).map(([id]) => id)]));
  const school = new Set(SUBJECTS_12.map(([id]) => id));
  const kinds = new Set(EXPERIENCE_KINDS.map(([id]) => id));
  const option = (o: EduOption, at: string) => {
    for (const c of o.course ?? []) assert.equal(COURSES.find((x) => x.id === c)?.level, o.level, `${at}: course ${c}`);
    for (const x of [...(o.in ?? []), ...(o.all ?? [])]) assert.ok((o.level === 'xii' ? school : subjects).has(x), `${at}: subject ${x}`);
    // A subject that none of the named courses can have would rule everyone out.
    if (o.course && o.in) for (const x of o.in) assert.ok(o.course.some((c) => { const k = COURSES.find((y) => y.id === c); return k?.fixed?.includes(x) || k?.subjects?.some(([id]) => id === x); }), `${at}: ${x} in ${o.course}`);
    for (const w of o.with ?? []) option(w, at);
  };
  for (const r of book.rules) for (const p of r.posts) {
    const at = `${r.id}, ${p.name}`;
    if (p.age?.relax) assert.ok(book.relax[p.age.relax], `${at}: relax ${p.age.relax}`);
    for (const o of p.edu?.any ?? []) option(o, at);
    for (const n of p.needs ?? []) {
      if (n.is === 'exp') { for (const k of n.kinds) assert.ok(kinds.has(k), `${at}: work ${k}`); if (n.unless) option(n.unless, at); }
      if (n.is === 'lang') for (const l of n.of) assert.ok((LANGUAGES as readonly string[]).includes(l), `${at}: ${l}`);
    }
  }
  const used = new Set(book.rules.flatMap((r) => r.posts.map((p) => p.age?.relax)));
  assert.deepEqual(Object.keys(book.relax).filter((k) => !used.has(k)), ['plain'].filter((k) => !used.has(k)));
  for (const x of Object.values(book.relax)) if (x.state) assert.ok((STATES as readonly string[]).includes(x.state));
});

test('details form helpers', () => {
  assert.equal(makeDob('10', '5', '2002', today), '2002-05-10');
  assert.equal(makeDob('31', '2', '2002', today), undefined);
  assert.equal(makeDob('1', '1', '2024', today), undefined);
  assert.deepEqual(ageOn('2002-05-10', '2026-05-09'), { years: 23, months: 11 });
  assert.equal(isReady(person()), true);
  assert.equal(isReady({ dob: '2002-05-10' }), false);
});
