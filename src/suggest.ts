import { daysUntil, fromDay, toDay } from './dates.ts';
import { checkPosts, cycleOf, type Book, type Cycle, type PostResult, type Rule, type Verdict } from './fit.ts';
import { stillOpen } from './merge.ts';
import type { ReadPost } from './notice.ts';
import { isReady, type Profile } from './profile.ts';
import { sourceById } from './sources.ts';
import type { Job, State } from './store.ts';

/** What the app found by opening a notice itself. */
export interface Read {
  at: string;
  tries: number;
  title?: string;
  opens?: string;
  last?: string;
  posts?: ReadPost[];
  /** The notice had no clear layout, so its posts could not be told apart. */
  loose?: boolean;
  error?: string;
}

export interface Facts {
  rule?: Rule;
  /** Years between the round the rules were read from and this one. */
  shift: number;
  opens?: string;
  last?: string;
  /** Where the last date came from. */
  from?: 'site' | 'notice' | 'rules';
  read?: Read;
}

/** rules: checked by hand for this notice. earlier: the last round's rules. read: read by the app. loose: only parts could be read. */
export type Basis = 'rules' | 'earlier' | 'read' | 'loose';
export interface Fit { verdict: Verdict; posts: PostResult[]; basis: Basis; rule?: Rule; shift: number; read?: Read }

const cache = new Map<string, RegExp>();
function pattern(re: string): RegExp {
  let r = cache.get(re);
  if (!r) cache.set(re, (r = new RegExp(re, 'i')));
  return r;
}

export function ruleFor(job: Pick<Job, 'sourceId' | 'title' | 'ref' | 'url'>, book: Book): Rule | undefined {
  const hay = `${job.title} ${job.ref ?? ''} ${job.url}`;
  return book.rules.find((r) => r.match && r.src.includes(job.sourceId) && pattern(r.match).test(hay));
}

/** Which round of a yearly exam a notice is about, counted from the round the rules were read from. */
function shiftOf(job: Job, rule: Rule): number {
  if (rule.type === 'notice') return 0;
  const named = [...`${job.title} ${job.ref ?? ''}`.matchAll(/\b(20\d\d)\b/g)].map((m) => +m[1]);
  if (rule.year && named.length) return Math.max(0, named[0] - rule.year);
  const day = job.opens ?? job.posted ?? job.lastDate ?? job.firstSeen.slice(0, 10);
  return rule.opens ? Math.max(0, Math.round((fromDay(day).getTime() - fromDay(rule.opens).getTime()) / (365.25 * 86400000))) : 0;
}

export function factsOf(job: Job, state: Pick<State, 'reads'>, book: Book): Facts {
  // A result or a correction has the exam's name in it too, but the rules say nothing about it.
  const rule = job.kind === 'vacancy' ? ruleFor(job, book) : undefined;
  const read = state.reads?.[job.id];
  const shift = rule ? shiftOf(job, rule) : 0;
  const known = rule && shift === 0 ? rule : undefined;
  const last = job.lastDate ?? read?.last ?? known?.last;
  return { rule, shift, read, opens: job.opens ?? read?.opens ?? known?.opens, last, from: job.lastDate ? 'site' : read?.last ? 'notice' : last ? 'rules' : undefined };
}

/** Sites often title a notice "DPA Recruitment of AEE and ATM" or "Various posts". This says which posts, when that is known. */
export function titleOf(job: Job, facts: Facts): string {
  const { rule, shift, read } = facts;
  if (rule && ((rule.type === 'notice' && !shift) || job.title.length > 90 || /^(ibps|barc)$/.test(job.sourceId))) return rule.name;
  if (read?.title && read.title.length > job.title.length) return read.title;
  if (read?.posts?.length && !read.loose && /various posts|specialist cadre|\bposts?$/i.test(job.title)) {
    const names = read.posts.map((p) => p.name.replace(/ (?:in|under) (?:the )?[A-Z].*$/, ''));
    const some = names.slice(0, 4).join(', ') + (names.length > 4 ? ` and ${names.length - 4} more` : '');
    return `${/advertisement (\S+)$/i.exec(job.title) ? `Advertisement ${job.title.split(' ').pop()}` : 'Specialist officers'}: ${some}`;
  }
  return job.title;
}

/** The job as the lists show it: with a clear title, and the last date from wherever it is known. */
export function shown(job: Job, facts: Facts): Job {
  const title = titleOf(job, facts);
  return { ...job, title, alias: title === job.title ? undefined : job.title, lastDate: job.lastDate ?? facts.last, opens: job.opens ?? facts.opens };
}

/** One recruitment can be listed on two sites, such as SBI and IBPS. This keeps one entry, the one whose site gives a last date. */
export function once(jobs: Job[], known: Map<string, Facts>): Job[] {
  const kept = new Map<string, string>();
  const rule = (j: Job) => {
    const r = j.kind === 'vacancy' ? known.get(j.id)?.rule : undefined;
    return r?.type === 'notice' ? r.id : undefined;
  };
  for (const j of jobs) {
    const id = rule(j);
    if (id && (!kept.has(id) || (known.get(j.id)?.from === 'site' && known.get(kept.get(id)!)?.from !== 'site'))) kept.set(id, j.id);
  }
  return jobs.filter((j) => { const id = rule(j); return !id || kept.get(id) === j.id; });
}

export function isOpen(job: Job, facts: Facts, now = new Date()): boolean {
  if (facts.last) return daysUntil(facts.last, now) >= 0;
  return stillOpen(job, now);
}

/** Compares a notice with a person's details. Undefined when there is nothing to compare with yet. */
export function fitOf(facts: Facts, profile: Profile | undefined, book: Book, today = toDay(new Date())): Fit | undefined {
  if (!isReady(profile)) return undefined;
  const { rule, shift, read } = facts;
  if (rule) return { ...checkPosts(rule.posts, profile, { shift, today, last: facts.last, book }), basis: shift ? 'earlier' : 'rules', rule, shift, read };
  if (!read?.posts?.length) return undefined;
  const r = checkPosts(read.posts, profile, { today, last: facts.last, book });
  // The app may have misread something, so its own reading never says a flat yes.
  const posts = r.posts.map((p): PostResult => (p.verdict === 'yes' ? { ...p, verdict: 'check' } : p));
  return { posts, verdict: r.verdict === 'yes' ? 'check' : r.verdict, basis: read.loose ? 'loose' : 'read', shift: 0, read };
}

/**
 * True when the details clearly rule a job out. If only parts of a notice could be read, only the age limit counts:
 * a missed job is worse than one alert too many.
 */
export const ruledOut = (fit?: Fit) => fit?.verdict === 'no' && (fit.basis !== 'loose' || fit.posts.every((p) => p.checks.some((c) => c.label === 'Age' && c.mark === 'no')));

export interface Suggestion {
  id: string;
  job?: Job;
  rule?: Rule;
  org?: string;
  title: string;
  state: Cycle['state'];
  opens?: string;
  last?: string;
  /** False when the dates are only last year's dates moved forward. */
  sure: boolean;
  fit: Fit;
}

export interface Suggestions { now: Suggestion[]; maybe: Suggestion[]; soon: Suggestion[]; no: Suggestion[]; unread: Job[] }

/** Everything open or coming that can be compared with a person's details, sorted into what fits and what does not. */
export function suggest(state: State, book: Book, now = new Date()): Suggestions {
  const out: Suggestions = { now: [], maybe: [], soon: [], no: [], unread: [] };
  const today = toDay(now);
  const profile = state.profile;
  if (!isReady(profile)) return out;
  const off = new Set(state.settings.off);
  const all: Suggestion[] = [];
  const seen = new Map<string, Suggestion>();
  for (const job of state.jobs) {
    if (job.kind !== 'vacancy' || off.has(job.sourceId)) continue;
    const facts = factsOf(job, state, book);
    if (!isOpen(job, facts, now)) continue;
    const fit = fitOf(facts, profile, book, today);
    if (!fit) { out.unread.push(job); continue; }
    const s: Suggestion = { id: job.id, job, rule: facts.rule, title: titleOf(job, facts), org: facts.rule?.org ?? sourceById(job.sourceId)?.org, state: facts.opens && facts.opens > today ? 'soon' : 'open', opens: facts.opens, last: facts.last, sure: true, fit };
    // One recruitment can be listed on two sites. The entry with the site's own last date is kept.
    const twin = facts.rule && seen.get(facts.rule.id);
    if (twin) {
      if (!twin.job?.lastDate && job.lastDate) Object.assign(twin, s);
      continue;
    }
    if (facts.rule) seen.set(facts.rule.id, s);
    all.push(s);
  }
  for (const rule of book.rules) {
    if (seen.has(rule.id) || rule.src.every((x) => off.has(x))) continue;
    const c = cycleOf(rule, today);
    if (c.state === 'over') continue;
    const fit: Fit = { ...checkPosts(rule.posts, profile, { shift: c.shift, today, last: c.last, book }), basis: c.shift ? 'earlier' : 'rules', rule, shift: c.shift };
    all.push({ id: `rule:${rule.id}`, rule, title: rule.name, org: rule.org, state: c.state, opens: c.opens, last: c.last, sure: c.sure, fit });
  }
  for (const s of all) {
    if (s.fit.verdict === 'no') out.no.push(s);
    else if (s.state !== 'open') out.soon.push(s);
    else (s.fit.verdict === 'yes' ? out.now : out.maybe).push(s);
  }
  const by = (key: 'last' | 'opens') => (a: Suggestion, b: Suggestion) => (a[key] ?? '9').localeCompare(b[key] ?? '9') || Number(b.sure) - Number(a.sure);
  out.now.sort(by('last'));
  out.maybe.sort(by('last'));
  out.soon.sort(by('opens'));
  out.no.sort((a, b) => Number(a.state !== 'open') - Number(b.state !== 'open') || by('last')(a, b));
  return out;
}

/** Missing details that would settle the most posts, most useful first. */
export function missing(list: Suggestion[]): { field: string; count: number }[] {
  const count = new Map<string, number>();
  for (const s of list) {
    const fields = new Set(s.fit.posts.filter((p) => p.verdict === 'check').flatMap((p) => p.checks.flatMap((c) => (c.mark === 'ask' && c.field ? [c.field] : []))));
    for (const f of fields) count.set(f, (count.get(f) ?? 0) + 1);
  }
  return [...count].map(([field, n]) => ({ field, count: n })).sort((a, b) => b.count - a.count);
}
