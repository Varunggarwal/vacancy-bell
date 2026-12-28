import { longDay, toDay } from './dates.ts';
import { ageOn, courseById, educationName, subjectsOf, type Category, type Education, type Employer, type Level, type Profile } from './profile.ts';

/** How far a notice raises its upper age limit, and for whom. */
export interface Relax {
  obc?: number;
  scst?: number;
  /** Years for a person with benchmark disability, on top of the category's own years. "ask" when the notice only says it will be considered. */
  pwbd?: number | 'ask';
  /** after: years allowed once military service is taken off the age. flat: years added, for at least `service` years served. */
  exsm?: { after?: number; flat?: number; service?: number; cap?: number; alone?: boolean };
  /** Upper age for widows, divorced and separated women who have not remarried: general, OBC, SC/ST. */
  widow?: [number, number, number];
  /** maybe: the years depend on a decision about the person's work, so the app can only say that they are possible. */
  govt?: { who: Employer[]; years: number; add?: number; upto?: [number, number, number]; maybe?: string };
  /** These years are only for people of this state. */
  state?: string;
  /** The years for disability already include those for the category. */
  alone?: boolean;
}

export interface Age {
  min?: number;
  max?: number;
  on?: string;
  /** Exact dates of birth allowed for the general category, both included, when the notice prints them. */
  born?: [string, string];
  /** Upper age by category, when the notice prints one for each. */
  by?: Partial<Record<Category, number>>;
  relax?: string;
  /** Categories that have reserved seats here. Others get no extra years. */
  seats?: Category[];
}

export interface EduOption {
  level: Level | 'x' | 'xii';
  course?: string[];
  /** Any one of these subjects. */
  in?: string[];
  /** Every one of these subjects. */
  all?: string[];
  min?: number;
  /** Lower marks for SC, ST and PwBD. 0 means pass marks. */
  minR?: number;
  minRFor?: ('SC' | 'ST' | 'OBC' | 'PwBD')[];
  /** Marks do not matter for ex-servicemen, or for people with a higher qualification. */
  waive?: ('exsm' | 'higher')[];
  /** Marks needed in Class 12 Maths. */
  maths?: number;
  with?: EduOption[];
  /** Only for ex-servicemen, with at least this many years of service. 0 when the notice sets no number. */
  exsm?: number;
  /** Counts, but the person should confirm it in the notice. */
  soft?: string;
  say: string;
}

export interface Edu {
  any: EduOption[];
  /** The result must be out by this date. */
  by?: string;
  /** People still studying may apply. A date is when they must show that they passed. */
  final?: boolean | string;
}

export type Need =
  | { is: 'gender'; of: 'male' | 'female' }
  | { is: 'single'; text?: string }
  | { is: 'citizen' }
  | { is: 'seats'; of: Category[]; pwbd?: boolean }
  | { is: 'state'; of: string }
  | { is: 'exp'; kinds: string[]; years: number; text: string; /** Not needed with this qualification, or replaced by what `then` says. */ unless?: EduOption; then?: string }
  | { is: 'anyexp'; years: number; text: string }
  | { is: 'lang'; of: string[]; text?: string }
  | { is: 'locallang' }
  | { is: 'punjabi10' }
  | { is: 'height'; m?: number; f?: number; st?: [number, number]; hill?: [number, number]; text?: string }
  | { is: 'chest'; m: number; st?: number; plus: number }
  | { is: 'weight'; m?: number; f?: number }
  | { is: 'licence'; of: 'lmv' | 'hmv'; men?: boolean }
  | { is: 'eyes'; of: 'noglasses' | 'nolasik' }
  | { is: 'typing'; en?: number; hi?: number; or?: boolean; text: string }
  | { is: 'steno'; wpm: number }
  | { is: 'computer'; text?: string }
  | { is: 'gate' }
  | { is: 'net' }
  /** pwbd: the number for persons with disability of any category, or 0 when it is not limited. */
  | { is: 'attempts'; of: 'cse' | 'rbi'; max: Partial<Record<Category, number>>; pwbd?: number }
  | { is: 'exsm'; text: string }
  | { is: 'nopwbd' }
  | { is: 'govt'; who: Employer[]; text: string }
  | { is: 'only'; text: string }
  | { is: 'ask'; label: string; text: string }
  | { is: 'note'; label?: string; text: string };

export interface Post { name: string; age?: Age; edu?: Edu; needs?: Need[] }

export interface Rule {
  id: string;
  /** Sites whose notices these rules belong to. */
  src: string[];
  org: string;
  name: string;
  /** An exam comes back every year. A notice is a single recruitment. */
  type: 'exam' | 'notice';
  year?: number;
  /** Where the rules were read. */
  link: string;
  /** "notice": read in the official notice. "copy": read in a copy of it on another site. "report": taken from published reports of it. The last two are for official files that could not be opened. */
  read: 'notice' | 'copy' | 'report';
  opens?: string;
  last?: string;
  next?: { shift?: number; opens?: string; last?: string; sure?: boolean; text?: string };
  match?: string;
  seats?: string;
  posts: Post[];
}

export interface Book { version: number; updated: string; relax: Record<string, Relax>; rules: Rule[] }

export type Verdict = 'yes' | 'check' | 'no';
export type Mark = 'yes' | 'no' | 'ask' | 'note';
export interface Check { mark: Mark; label: string; text: string; /** The part of the form that would settle it. */ field?: string }
export interface PostResult { post: Post; verdict: Verdict; checks: Check[] }
export interface Cycle { shift: number; state: 'open' | 'soon' | 'awaited' | 'over'; opens?: string; last?: string; sure: boolean }

const CATEGORY_NAME: Record<Category, string> = { UR: 'General', EWS: 'EWS', OBC: 'OBC', SC: 'SC', ST: 'ST' };
const reserved = (c?: Category) => c === 'SC' || c === 'ST';
const slot = (c?: Category) => (reserved(c) ? 2 : c === 'OBC' ? 1 : 0);

export function addYears(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(y + n, m, 0).getDate();
  return `${y + n}-${String(m).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
const later = (day: string | undefined, n: number) => day && (n ? addYears(day, n) : day);
const said = ({ years, months }: { years: number; months: number }) => `${years} years${months ? ` ${months} month${months > 1 ? 's' : ''}` : ''}`;
const list = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} or ${x[x.length - 1]}` : x[0] ?? '');

/** Where a recruitment stands today. For yearly exams this finds the next round when the last one is over. */
export function cycleOf(rule: Rule, today = toDay(new Date())): Cycle {
  const at = (opens: string | undefined, last: string | undefined, shift: number, sure: boolean): Cycle => ({ shift, state: opens && opens > today ? 'soon' : 'open', opens, last, sure });
  if (rule.last && rule.last >= today) return at(rule.opens, rule.last, 0, true);
  if (rule.type === 'notice') return { shift: 0, state: rule.last ? 'over' : 'open', opens: rule.opens, last: rule.last, sure: true };
  const n = rule.next;
  if (n?.last && n.last >= today) return at(n.opens, n.last, n.shift ?? 1, !!n.sure);
  if (n && !n.last && (!rule.last || addYears(rule.last, (n.shift ?? 1) + 1) >= today)) return { shift: n.shift ?? 1, state: 'awaited', sure: false };
  if (!rule.last) return { shift: 0, state: 'awaited', sure: false };
  let shift = 1;
  while (addYears(rule.last, shift) < today) shift++;
  return { shift, state: 'soon', opens: later(rule.opens, shift), last: addYears(rule.last, shift), sure: false };
}

function checkAge(age: Age, p: Profile, shift: number, today: string, book: Pick<Book, 'relax'>): Check {
  const label = 'Age';
  if (!p.dob) return { mark: 'ask', label, text: 'Add your date of birth to check this.', field: 'dob' };
  const relax = age.relax ? book.relax[age.relax] ?? {} : {};
  const cat = p.category ?? 'UR';
  const idx = slot(cat);
  const local = !relax.state || p.state === relax.state;
  const seated = !age.seats || age.seats.includes(cat);
  const catYears = local && seated && !age.by ? (cat === 'OBC' ? relax.obc ?? 0 : reserved(cat) ? relax.scst ?? 0 : 0) : 0;

  const on = later(age.on, shift) ?? toDay(new Date());
  const max = age.by ? age.by[cat] ?? age.by.UR ?? age.by.EWS : age.max;
  const oldest = (years: number) => (age.born ? addYears(later(age.born[0], shift) as string, -(years - (age.max ?? 0))) : addDays(addYears(on, -years), 1));
  const youngest = age.born ? later(age.born[1], shift) as string : age.min !== undefined ? addYears(on, -age.min) : undefined;
  // Notices often count age on a day that has passed.
  const old = `You ${on < today ? 'were' : on === today ? 'are' : 'will be'} ${said(ageOn(p.dob, on))} on ${longDay(on)}.`;

  if (youngest && p.dob > youngest) {
    return { mark: 'no', label, text: age.on && age.min !== undefined ? `${old} The minimum is ${age.min}.` : `You must be born on or before ${longDay(youngest)}.` };
  }
  if (max === undefined && !age.born) return { mark: 'yes', label, text: age.min !== undefined ? `${old} The minimum is ${age.min} and no upper limit is given.` : 'No age limit is given.' };

  // Each way this person could qualify, from the plain limit to the most generous relaxation.
  const base = age.born && age.max === undefined ? 0 : max as number;
  const ways: { limit: number; off?: number; cap?: number; why?: string; maybe?: string }[] = [{ limit: base }];
  if (catYears) ways.push({ limit: base + catYears, why: `${catYears} years more for ${CATEGORY_NAME[cat]}` });
  let ask: Check | undefined;
  if (local && p.pwbd && relax.pwbd) {
    if (relax.pwbd === 'ask') ask = { mark: 'ask', label, text: 'The notice says age relaxation for persons with disability will be considered. Ask before you apply.' };
    else {
      const extra = relax.pwbd + (relax.alone ? 0 : catYears);
      ways.push({ limit: base + extra, why: `${extra} years more for PwBD` });
    }
  }
  const ex = relax.exsm;
  if (ex && p.exServiceman && local) {
    if (p.serviceYears === undefined) ask ??= { mark: 'ask', label, text: 'Add your years of military service to check this.', field: 'service' };
    else if (ex.after !== undefined) ways.push({ limit: base + ex.after + (ex.alone ? 0 : catYears), off: p.serviceYears, cap: ex.cap, why: `${p.serviceYears} years of service taken off your age, and ${ex.after + (ex.alone ? 0 : catYears)} years more` });
    else if (ex.flat && p.serviceYears >= (ex.service ?? 0)) ways.push({ limit: base + ex.flat + (ex.alone ? 0 : catYears), why: `${ex.flat + (ex.alone ? 0 : catYears)} years more for ex-servicemen` });
  }
  if (relax.widow && p.gender === 'female' && p.marital === 'widowed' && relax.widow[idx] > base) ways.push({ limit: relax.widow[idx], why: 'the limit for widowed, divorced and separated women' });
  const g = relax.govt;
  if (g && p.employer && g.who.includes(p.employer)) {
    if (p.employerYears === undefined && g.years) ask ??= { mark: 'ask', label, text: 'Add your years in government service to check this.', field: 'employer' };
    else if ((p.employerYears ?? 0) >= g.years) ways.push({ limit: g.upto ? Math.max(g.upto[idx], base) : base + (g.add ?? 0) + catYears, why: 'the limit for serving government employees', maybe: g.maybe });
  }

  const fits = (w: (typeof ways)[number]) => {
    if (w.cap && (p.dob as string) < addDays(addYears(on, -w.cap), 1)) return false;
    return addYears(p.dob as string, w.off ?? 0) >= oldest(w.limit);
  };
  const way = ways.find(fits);
  const range = age.min !== undefined ? `${age.min} to ${max}` : `up to ${max}`;
  if (way?.maybe) return { mark: 'ask', label, text: `${old} The limit is ${max}. ${way.maybe}` };
  if (way) {
    if (age.born && age.max === undefined) return { mark: 'yes', label, text: `Your date of birth is within the allowed dates${way.why ? `, with ${way.why}` : ''}.` };
    return { mark: 'yes', label, text: way.why ? `${old} Your limit is ${way.limit} (${way.why}).` : `${old} The limit is ${range}.` };
  }
  if (ask) return ask;
  const best = ways[ways.length - 1];
  if (age.born && age.max === undefined) return { mark: 'no', label, text: `You must be born on or after ${longDay(oldest(best.limit))}.` };
  return { mark: 'no', label, text: `${old} ${best.why ? `Your limit is ${best.limit} (${best.why}).` : `The upper limit is ${max}.`}` };
}

interface Hit { mark: 'yes' | 'ask' | 'no'; text: string; field?: string; near: number }

/** The last day of a "YYYY-MM" month. */
const monthEnd = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return `${m}-${String(new Date(y, mo, 0).getDate()).padStart(2, '0')}`;
};
const monthName = (m: string) => longDay(`${m}-01`).slice(2);

function marks(o: EduOption, have: number | undefined, p: Profile, name: string): Hit | undefined {
  if (o.min === undefined) return undefined;
  const low = o.minR !== undefined && ((p.category !== undefined && (o.minRFor ?? ['SC', 'ST', 'PwBD']).includes(p.category as 'SC')) || (!!p.pwbd && (o.minRFor ?? ['PwBD']).includes('PwBD')));
  const waived = (o.waive?.includes('exsm') && p.exServiceman) || (o.waive?.includes('higher') && (p.education ?? []).some((e) => e.done && ['degree', 'pg', 'phd', 'prof'].includes(e.level)));
  const need = waived ? 0 : low ? o.minR as number : o.min;
  if (!need) return undefined;
  if (have === undefined) return { mark: 'ask', text: `${name}: add your marks. This needs ${need}%.`, field: 'education', near: 3 };
  // Notices do not round up: 59.99% is less than 60%.
  if (have < need) return { mark: 'no', text: `${name} with ${have}%. This needs ${need}%.`, near: 3 };
  return undefined;
}

/** Whether a result that is out, or expected, is in time. */
function timing(done: boolean, on: string | undefined, name: string, edu: Edu, shift: number, today: string): Hit | undefined {
  const by = later(edu.by, shift);
  if (done) {
    // An old result is always in time. Only a recent one, or one with no date against a recent cut-off, can miss it.
    if (by && on && `${on}-01` > by) return { mark: 'no', text: `${name}: your result came after ${longDay(by)}, the last date for it.`, near: 4 };
    if (by && !on && by < today && addYears(by, 1) > today) return { mark: 'ask', text: `${name}: add when you passed. The result must be from ${longDay(by)} or earlier.`, field: 'education', near: 4 };
    return undefined;
  }
  const proof = typeof edu.final === 'string' ? later(edu.final, shift) : undefined;
  if (edu.final) {
    if (proof && on && monthEnd(on) > monthEnd(proof.slice(0, 7))) return { mark: 'no', text: `${name}: you must show that you have passed by ${longDay(proof)}.`, near: 4 };
    if (proof && !on) return { mark: 'ask', text: `${name}: add when your result is expected. You must show that you have passed by ${longDay(proof)}.`, field: 'education', near: 4 };
    return { mark: 'yes', text: `${name}: you can apply while still studying.${proof ? ` You must show that you have passed by ${longDay(proof)}.` : ' You must show that you have passed when the notice asks for it.'}`, near: 5 };
  }
  if (by && by >= today) {
    if (!on) return { mark: 'ask', text: `${name}: add when your result is expected. It must be out by ${longDay(by)}.`, field: 'education', near: 4 };
    if (`${on}-01` <= by) return { mark: monthEnd(on) <= by ? 'yes' : 'ask', text: `${name}: your result must be out by ${longDay(by)}.`, near: 5 };
    return { mark: 'no', text: `${name}: your result is expected in ${monthName(on)}. It must be out by ${longDay(by)}.`, near: 4 };
  }
  return { mark: 'no', text: `${name}: you must have passed before you apply.`, near: 4 };
}

function school(o: EduOption, p: Profile, edu: Edu, shift: number, today: string): Hit {
  if (o.level === 'x') {
    if (!p.class10) return { mark: 'ask', text: 'Add whether you have passed Class 10.', field: 'school', near: 1 };
    return p.class10 === 'passed' ? { mark: 'yes', text: 'You have passed Class 10.', near: 5 } : { mark: 'no', text: `This needs ${o.say}.`, near: 1 };
  }
  if (!p.class12 && p.class10 !== 'no' && p.class10 !== 'studying') return { mark: 'ask', text: 'Add whether you have passed Class 12.', field: 'school', near: 1 };
  if (p.class12 !== 'passed' && p.class12 !== 'studying') return { mark: 'no', text: `This needs ${o.say}.`, near: 1 };
  if (o.all?.length || o.in?.length) {
    const have = p.subjects12;
    if (!have?.length) return { mark: 'ask', text: `Add your Class 12 subjects. This needs ${o.say}.`, field: 'school', near: 2 };
    if (!(o.all ?? []).every((s) => have.includes(s)) || (o.in && !o.in.some((s) => have.includes(s)))) return { mark: 'no', text: `This needs ${o.say}.`, near: 2 };
  }
  if (o.maths !== undefined) {
    if (p.maths12 === undefined) return { mark: 'ask', text: `Add your Class 12 Maths marks. This needs ${o.maths}%.`, field: 'school', near: 3 };
    if (p.maths12 < o.maths) return { mark: 'no', text: `Class 12 Maths with ${p.maths12}%. This needs ${o.maths}%.`, near: 3 };
  }
  const wait = p.class12 === 'studying' ? timing(false, p.on12, 'Class 12', edu, shift, today) : undefined;
  return marks(o, p.pct12, p, 'Class 12') ?? wait ?? { mark: 'yes', text: 'You have passed Class 12.', near: 5 };
}

const matches = (o: EduOption, e: Education): boolean => {
  if (o.course && !o.course.includes(e.course)) return false;
  const have = subjectsOf(e);
  return (!o.in || o.in.some((s) => have.includes(s))) && (!o.all || o.all.every((s) => have.includes(s)));
};

const ORDER = { yes: 2, ask: 1, no: 0 };
const better = (a: Hit, b: Hit) => (ORDER[b.mark] - ORDER[a.mark] || b.near - a.near) > 0 ? b : a;

function option(o: EduOption, p: Profile, edu: Edu, shift: number, today: string): Hit {
  let hit: Hit;
  if (o.exsm) {
    if (p.serviceYears === undefined) return { mark: 'ask', text: 'Add your years of military service to check this.', field: 'service', near: 1 };
    if (p.serviceYears < o.exsm) return { mark: 'no', text: `This needs ${o.say}.`, near: 1 };
  }
  if (o.level === 'x' || o.level === 'xii') hit = school(o, p, edu, shift, today);
  else if (!p.education) hit = { mark: 'ask', text: 'Add your education to check this.', field: 'education', near: 0 };
  else {
    const same = p.education.filter((e) => e.level === o.level);
    const hits = same.filter((e) => matches(o, e)).map((e): Hit => {
      const name = educationName(e);
      return marks(o, e.pct, p, name) ?? timing(e.done, e.on, name, edu, shift, today) ?? { mark: 'yes', text: `${name}${e.pct !== undefined ? ` with ${e.pct}%` : ''}.`, near: 5 };
    });
    // Someone with a master's degree has a bachelor's degree too, even if only the higher one was entered.
    const higher = o.level === 'degree' && !o.course && !o.in && !o.all && o.min === undefined && p.education.find((e) => e.level === 'pg' || e.level === 'phd');
    if (higher) hits.push({ mark: 'yes', text: `${educationName(higher)}.`, near: 5 });
    // The branch was left out, so the app cannot tell whether it is the right one.
    const vague = same.find((e) => !e.subjects.length && courseById(e.course)?.subjects && (!o.course || o.course.includes(e.course)));
    if (!hits.length && vague) hits.push({ mark: 'ask', text: `Add the subject of your ${educationName(vague)}. This needs ${o.say}.`, field: 'education', near: 2 });
    // A master's was entered without the bachelor's before it, and this post looks at the bachelor's.
    const gap = o.level === 'degree' && !same.length && p.education.find((e) => e.level === 'pg' || e.level === 'phd');
    if (!hits.length && gap) hits.push({ mark: 'ask', text: `Add your bachelor’s degree too. This needs ${o.say}.`, field: 'education', near: 2 });
    hit = hits.length ? hits.reduce(better) : { mark: 'no', text: `This needs ${o.say}.`, near: same.length ? 1 : 0 };
  }
  for (const w of o.with ?? []) {
    if (hit.mark === 'no') break;
    const extra = option(w, p, edu, shift, today);
    if (extra.mark !== 'yes') hit = { ...extra, near: Math.max(extra.near, 2) };
  }
  if (o.soft && hit.mark === 'yes') return { mark: 'ask', text: `${hit.text} ${o.soft}`, near: 4 };
  return hit;
}

function checkEdu(edu: Edu, p: Profile, shift: number, today: string): Check {
  const label = 'Education';
  const open = edu.any.filter((o) => o.exsm === undefined || p.exServiceman);
  if (!open.length) return { mark: 'no', label, text: `This needs ${list(edu.any.map((o) => o.say))}.` };
  const hits = open.map((o) => option(o, p, edu, shift, today));
  const hit = hits.reduce(better);
  // When nothing comes close, the whole requirement says more than the reason one option failed.
  const text = hit.mark === 'no' && hit.near < 3 ? `This needs ${list([...new Set(open.map((o) => o.say))])}.` : hit.text;
  return { mark: hit.mark, label, text, field: hit.field };
}

const cm = (n: number) => `${n} cm`;

function checkNeed(n: Need, p: Profile, ctx: { shift: number; today: string }): Check | undefined {
  const missing = (label: string, text: string, field: string): Check => ({ mark: 'ask', label, text, field });
  const judge = (ok: boolean, label: string, yes: string, no: string): Check => ({ mark: ok ? 'yes' : 'no', label, text: ok ? yes : no });
  const cat = p.category ?? 'UR';
  switch (n.is) {
    case 'gender':
      if (!p.gender) return missing('Gender', `Only ${n.of === 'male' ? 'men' : 'women'} can apply.`, 'gender');
      return judge(p.gender === n.of, 'Gender', `Open to ${n.of === 'male' ? 'men' : 'women'}.`, `Only ${n.of === 'male' ? 'men' : 'women'} can apply.`);
    case 'single':
      if (!p.marital) return missing('Marital status', n.text ?? 'Only unmarried people can apply. Add your marital status.', 'marital');
      if (n.text && p.marital === 'widowed') return { mark: 'ask', label: 'Marital status', text: n.text };
      return judge(p.marital === 'single', 'Marital status', 'Unmarried, as this needs.', 'Only unmarried people can apply.');
    case 'citizen':
      if (!p.citizen) return missing('Nationality', 'Only Indian citizens can apply. Add your nationality.', 'citizen');
      return judge(p.citizen === 'indian', 'Nationality', 'Indian citizen.', 'Only Indian citizens can apply.');
    case 'seats': {
      if (!p.category) return missing('Reservation', `The vacancies are for ${list(n.of.map((c) => CATEGORY_NAME[c]))}.`, 'category');
      // Everyone may compete for unreserved vacancies; reserved ones are only for their own category.
      const ok = n.of.includes('UR') || n.of.includes(cat) || (!!n.pwbd && !!p.pwbd);
      return ok ? undefined : { mark: 'no', label: 'Reservation', text: `The vacancies are only for ${list(n.of.map((c) => CATEGORY_NAME[c]))}.` };
    }
    case 'state':
      if (!p.state) return missing('Home state', `This is for people of ${n.of}. Add your home state.`, 'state');
      return judge(p.state === n.of, 'Home state', `Your home state is ${n.of}.`, `This is for people of ${n.of}.`);
    case 'exp': {
      if (n.unless && option(n.unless, p, { any: [n.unless] }, ctx.shift, ctx.today).mark === 'yes') return n.then ? { mark: 'ask', label: 'Experience', text: n.then } : undefined;
      if (!p.experience) return missing('Experience', `This needs ${n.text}. Add your work experience.`, 'experience');
      const years = p.experience.filter((e) => n.kinds.includes(e.kind)).reduce((sum, e) => sum + e.years, 0);
      if (years >= n.years) return { mark: 'yes', label: 'Experience', text: `This needs ${n.text}. You have ${years} year${years === 1 ? '' : 's'}; check that it is the same kind of work.` };
      return { mark: 'no', label: 'Experience', text: `This needs ${n.text}.${years ? ` You have ${years} year${years === 1 ? '' : 's'}.` : ''}` };
    }
    case 'anyexp': {
      if (!p.experience) return missing('Experience', `${n.text} Add your work experience.`, 'experience');
      const years = p.experience.reduce((sum, e) => sum + e.years, 0);
      return { mark: years >= n.years ? 'ask' : 'no', label: 'Experience', text: n.text };
    }
    case 'lang': {
      if (!p.languages?.length) return missing('Languages', n.text ?? `You must know ${list(n.of)}. Add your languages.`, 'languages');
      const lack = n.of.filter((x) => !p.languages?.includes(x));
      return judge(!lack.length, 'Languages', `You know ${n.of.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`, n.text ?? `You must know ${lack.join(', ')}.`);
    }
    case 'locallang':
      return { mark: 'note', label: 'Language', text: `You must read, write and speak the local language of the state you apply for.${p.languages?.length ? ` You know ${p.languages.join(', ')}.` : ''}` };
    case 'punjabi10':
      if (p.punjabi10 === undefined) return missing('Punjabi', 'You must have passed Punjabi in Class 10 or an equal exam. Add this to your details.', 'punjabi');
      return judge(p.punjabi10, 'Punjabi', 'You passed Punjabi in Class 10.', 'You must have passed Punjabi in Class 10 or an equal exam.');
    case 'height': {
      const need = p.gender === 'female' ? n.f : n.m;
      if (need === undefined) return undefined;
      const least = cat === 'ST' && n.st ? n.st[p.gender === 'female' ? 1 : 0] : need;
      const hill = n.hill?.[p.gender === 'female' ? 1 : 0];
      const full = `This needs ${cm(least)}.${n.text ? ` ${n.text}` : ''}`;
      if (p.height === undefined) return missing('Height', `${full} Add your height.`, 'body');
      if (p.height >= least) return { mark: 'yes', label: 'Height', text: `${cm(p.height)}. ${full}` };
      if (hill !== undefined && p.height >= hill) return { mark: 'ask', label: 'Height', text: `${cm(p.height)}. ${full} Some hill and north-eastern areas, and communities such as Gorkhas and Garhwalis, need less, down to ${cm(hill)}. Check the notice.` };
      return { mark: 'no', label: 'Height', text: `${cm(p.height)}. ${full}` };
    }
    case 'chest': {
      if (p.gender === 'female') return undefined;
      const least = cat === 'ST' && n.st ? n.st : n.m;
      const full = `Men need ${cm(least)}, and ${n.plus} cm more when expanded.`;
      if (p.chest === undefined) return missing('Chest', `${full} Add your chest measurement.`, 'body');
      return judge(p.chest >= least, 'Chest', `${cm(p.chest)}. ${full}`, `${cm(p.chest)}. ${full}`);
    }
    case 'weight': {
      const need = p.gender === 'female' ? n.f : n.m;
      if (need === undefined) return undefined;
      if (p.weight === undefined) return missing('Weight', `This needs ${need} kg. Add your weight.`, 'body');
      return judge(p.weight >= need, 'Weight', `${p.weight} kg. This needs ${need} kg.`, `${p.weight} kg. This needs ${need} kg.`);
    }
    case 'licence': {
      if (n.men && p.gender === 'female') return undefined;
      const name = n.of === 'hmv' ? 'a heavy vehicle (HMV) licence' : 'a car and motorcycle (LMV) licence';
      if (!p.licence) return missing('Driving licence', `This needs ${name}. Add your licence.`, 'licence');
      return judge(p.licence === 'hmv' || p.licence === n.of, 'Driving licence', 'You have the licence this needs.', `This needs ${name}.`);
    }
    case 'eyes': {
      const need = n.of === 'noglasses' ? 'This needs clear eyesight without glasses, and no LASIK or similar surgery.' : 'People who have had LASIK or similar surgery cannot apply.';
      if (!p.eyes) return missing('Eyesight', `${need} Add your eyesight.`, 'body');
      return judge(p.eyes === 'clear' || (n.of === 'nolasik' && p.eyes === 'glasses'), 'Eyesight', `${need} A medical test decides.`, need);
    }
    case 'typing': {
      const en = n.en === undefined || (p.typingEn ?? 0) >= n.en;
      const hi = n.hi === undefined || (p.typingHi ?? 0) >= n.hi;
      if (n.or ? (n.en !== undefined && en) || (n.hi !== undefined && hi) : en && hi) return { mark: 'yes', label: 'Typing', text: n.text };
      // Speed can be built up before the test, so a low speed is a thing to prepare for and not a bar.
      return { mark: 'note', label: 'Typing', text: n.text };
    }
    case 'steno':
      if (p.steno === undefined) return missing('Shorthand', `The skill test needs ${n.wpm} words a minute. Add your shorthand speed.`, 'skills');
      return judge(p.steno >= n.wpm, 'Shorthand', `${p.steno} words a minute. The skill test needs ${n.wpm}.`, p.steno ? `${p.steno} words a minute. The skill test needs ${n.wpm}.` : `The skill test needs shorthand at ${n.wpm} words a minute.`);
    case 'computer': {
      const text = n.text ?? 'You must have a computer certificate, or have studied computers at school or college.';
      if (p.computer === undefined) return missing('Computer', `${text} Add this to your details.`, 'skills');
      return judge(p.computer, 'Computer', text, text);
    }
    case 'gate':
      if (p.gate === undefined) return missing('GATE', 'This needs a valid GATE score. Add this to your details.', 'skills');
      return judge(p.gate, 'GATE', 'You have a valid GATE score.', 'This needs a valid GATE score.');
    case 'net':
      if (p.net === undefined && p.gate === undefined) return missing('NET or GATE', 'This needs NET, GATE or an equal test. Add this to your details.', 'skills');
      return judge(!!p.net || !!p.gate, 'NET or GATE', 'You have cleared NET or GATE.', 'This needs NET, GATE or an equal test.');
    case 'attempts': {
      if (p.pwbd && n.pwbd === 0) return undefined;
      const max = p.pwbd && !reserved(cat) && n.pwbd ? Math.max(n.pwbd, n.max[cat] ?? 0) : n.max[cat];
      if (max === undefined) return undefined;
      const used = n.of === 'cse' ? p.attemptsCse : p.attemptsRbi;
      if (used === undefined) return { mark: 'note', label: 'Attempts', text: `You may take this exam ${max} times.` };
      return judge(used < max, 'Attempts', `You have used ${used} of ${max} attempts.`, `You have used all ${max} attempts.`);
    }
    case 'exsm':
      if (p.exServiceman === undefined) return missing('Military service', `${n.text} Add this to your details.`, 'service');
      return p.exServiceman ? { mark: 'ask', label: 'Military service', text: n.text } : { mark: 'no', label: 'Military service', text: n.text };
    case 'nopwbd':
      return p.pwbd ? { mark: 'no', label: 'Disability', text: 'This post is not listed as suitable for persons with benchmark disability.' } : undefined;
    case 'govt':
      if (!p.employer) return missing('Government service', `${n.text} Add this to your details.`, 'employer');
      return n.who.includes(p.employer) ? { mark: 'ask', label: 'Government service', text: n.text } : { mark: 'no', label: 'Government service', text: n.text };
    case 'only':
      return { mark: 'no', label: 'Who can apply', text: n.text };
    case 'ask':
      return { mark: 'ask', label: n.label, text: n.text };
    case 'note':
      return { mark: 'note', label: n.label ?? 'Also', text: n.text };
    default:
      // A newer rules file can hold a condition this version of the app does not know.
      return { mark: 'ask', label: 'Another condition', text: (n as { text?: string }).text ?? 'See the notice.' };
  }
}

/** shift: how many years to move the rule's dates by. last: the last date to apply, when it is known. */
export interface Context { shift?: number; today?: string; last?: string; book: Pick<Book, 'relax'> }

/** Compares one post with a person's details. */
export function checkPost(post: Post, p: Profile, ctx: Context): PostResult {
  const shift = ctx.shift ?? 0;
  const today = ctx.today ?? toDay(new Date());
  const checks: Check[] = [];
  if (post.age) checks.push(checkAge(post.age, p, shift, today, ctx.book));
  // When the notice sets no date for the qualification, it must be complete by the last date to apply.
  if (post.edu) checks.push(checkEdu(post.edu.by || post.edu.final || !ctx.last ? post.edu : { ...post.edu, by: addYears(ctx.last, -shift) }, p, shift, today));
  for (const n of post.needs ?? []) {
    const c = checkNeed(n, p, { shift, today });
    if (c) checks.push(c);
  }
  // The form only asks whether there is a disability. Notices list the types that each post is open to.
  if (p.pwbd && !post.needs?.some((n) => n.is === 'nopwbd')) checks.push({ mark: 'note', label: 'Disability', text: 'Each post is open to some types of disability only. Check yours in the notice.' });
  const verdict = checks.some((c) => c.mark === 'no') ? 'no' : checks.some((c) => c.mark === 'ask') ? 'check' : 'yes';
  return { post, verdict, checks };
}

const RANK: Record<Verdict, number> = { yes: 2, check: 1, no: 0 };

/** All posts of a recruitment, best first, and the best verdict among them. */
export function checkPosts(posts: Post[], p: Profile, ctx: Context): { verdict: Verdict; posts: PostResult[] } {
  const results = posts.map((x) => checkPost(x, p, ctx));
  const order = results.map((r, i) => ({ r, i })).sort((a, b) => RANK[b.r.verdict] - RANK[a.r.verdict] || a.i - b.i).map((x) => x.r);
  return { verdict: order[0]?.verdict ?? 'check', posts: order };
}

/** One line on why nothing fits, taken from the post that came closest. */
export function whyNot(posts: PostResult[]): string {
  const fails = (r: PostResult) => r.checks.filter((c) => c.mark === 'no');
  // "This needs a law degree" says less than a reason that names the person's own course.
  const plain = (r: PostResult) => Number(/^This needs/.test(fails(r)[0]?.text ?? ''));
  const near = [...posts].sort((a, b) => fails(a).length - fails(b).length || plain(a) - plain(b))[0];
  const c = near && fails(near)[0];
  return c ? c.text : '';
}
