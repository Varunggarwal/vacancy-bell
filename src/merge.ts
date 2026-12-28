import { daysUntil } from './dates.ts';
import type { Found, Source } from './sources.ts';
import type { Job, Settings, State } from './store.ts';

export interface Alert { job: Job; reason: 'new' | 'date' }

const KEEP_DAYS = 90;

/** Adds one source's latest list to the state and says what is worth an alert. */
export function merge(state: State, source: Source, found: Found[], now = new Date()): { state: State; alerts: Alert[] } {
  const at = now.toISOString();
  const byId = new Map(state.jobs.map((j) => [j.id, j]));
  const first = !state.sources[source.id]?.baselined;
  const alerts: Alert[] = [];
  const saved = { ...state.saved };
  for (const f of found) {
    const id = `${source.id}:${f.key}`;
    const old = byId.get(id) ?? saved[id]?.job;
    const job: Job = { ...f, id, sourceId: source.id, firstSeen: old?.firstSeen ?? at, lastSeen: at, fresh: old ? old.fresh : !first || undefined };
    byId.set(id, job);
    if (saved[id]) saved[id] = { ...saved[id], job };
    // The first read of a site fills the list quietly; otherwise dozens of old notices would ring at once.
    if (!old && !first) alerts.push({ job, reason: 'new' });
    else if (old?.lastDate && job.lastDate && job.lastDate > old.lastDate) alerts.push({ job, reason: 'date' });
  }
  const jobs = [...byId.values()].filter((j) => (now.getTime() - Date.parse(j.lastSeen)) / 86400000 < KEEP_DAYS);
  return { state: { ...state, jobs, saved, sources: { ...state.sources, [source.id]: { okAt: at, baselined: true } } }, alerts };
}

/** Whole-word match at the start of words, so "je" does not match "subject" and "clerk" matches "clerks". */
export function hasWord(title: string, words: string[]): boolean {
  const t = ` ${title.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')} `;
  return words.some((w) => {
    const q = w.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
    return !!q && t.includes(q.length <= 3 ? ` ${q} ` : ` ${q}`);
  });
}

/** `out` is true when the person's details rule the job out. It counts only if they asked for alerts that fit them. */
export function wanted(a: Alert, state: State, out = false, now = new Date()): boolean {
  const s: Settings = state.settings;
  if (a.job.lastDate && daysUntil(a.job.lastDate, now) < 0) return false;
  if (state.saved[a.job.id]) return true;
  if (!s.kinds.includes(a.job.kind)) return false;
  const title = `${a.job.title} ${a.job.alias ?? ''}`;
  if (hasWord(title, s.skip)) return false;
  if (s.fit && out) return false;
  return !s.only.length || hasWord(title, s.only);
}

export type View = 'open' | 'all';

/** Marked "New" and listed first for two days, so the jobs behind a bundle of alerts are easy to find. */
export const isNew = (j: Job, now = new Date()) => !!j.fresh && now.getTime() - Date.parse(j.firstSeen) < 2 * 86400000;

export function visible(state: State, opt: { view: View; sector?: string; query: string }, sectorOf: (sourceId: string) => string | undefined, now = new Date()): Job[] {
  const words = opt.query.toLowerCase().split(/\s+/).filter(Boolean);
  const off = new Set(state.settings.off);
  const list = state.jobs.filter((j) => {
    if (off.has(j.sourceId)) return false;
    if (opt.sector && sectorOf(j.sourceId) !== opt.sector) return false;
    if (opt.view === 'open' && (j.kind !== 'vacancy' || !stillOpen(j, now))) return false;
    const hay = `${j.title} ${j.alias ?? ''} ${j.ref ?? ''} ${sectorOf(j.sourceId) ?? ''} ${j.sourceId}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  // A notice with no posting date goes by its last date, or by when the app first saw it if it is new.
  // Undated notices that were already on a site at the first read could be years old, so they go last.
  const recent = (j: Job) => {
    const seen = j.firstSeen.slice(0, 10);
    if (j.posted ?? j.opens) return (j.posted ?? j.opens) as string;
    if (j.lastDate) return j.lastDate < seen ? j.lastDate : seen;
    return j.fresh ? seen : '';
  };
  if (opt.view === 'all') return list.sort((a, b) => recent(b).localeCompare(recent(a)));
  return list.sort((a, b) => {
    if (isNew(a, now) !== isNew(b, now)) return isNew(a, now) ? -1 : 1;
    if (a.lastDate && b.lastDate) return a.lastDate.localeCompare(b.lastDate);
    if (a.lastDate || b.lastDate) return a.lastDate ? -1 : 1;
    return recent(b).localeCompare(recent(a));
  });
}

/** Without a stated last date, a notice counts as open for 45 days after it was posted. */
export function stillOpen(j: Job, now = new Date()): boolean {
  if (j.lastDate) return daysUntil(j.lastDate, now) >= 0;
  const since = j.posted ?? j.opens;
  return !since || daysUntil(since, now) > -45;
}
