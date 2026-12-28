import type { Book } from './fit.ts';
import { merge, wanted, type Alert } from './merge.ts';
import { fetchText, SiteError } from './net.ts';
import { notifyAlerts, planReminders } from './notify';
import { readJob, unread } from './reader';
import { refreshBook } from './rules';
import { read, request, SOURCES } from './sources.ts';
import { load, update, type Job, type State } from './store.ts';
import { factsOf, fitOf, ruledOut, shown } from './suggest.ts';

let running: Promise<State> | undefined;

/** Checks every source that is switched on. A second call while one is running joins it. */
export function sync(onStep?: (s: State) => void): Promise<State> {
  running ??= run(onStep).finally(() => { running = undefined; });
  return running;
}

/** New notices opened before their alert goes out, so that the alert can say whether the job fits. */
const READ_FIRST = 4;

async function run(onStep?: (s: State) => void): Promise<State> {
  const { settings } = await load();
  const rules = refreshBook();
  let reached = 0;
  await Promise.all(SOURCES.filter((s) => !settings.off.includes(s.id)).map(async (source) => {
    let next: State;
    let alerts: Alert[] = [];
    try {
      const found = read(source, await fetchText(request(source)));
      next = await update((s) => {
        const m = merge(s, source, found);
        alerts = m.alerts;
        return m.state;
      });
      reached++;
    } catch (e) {
      const error = e instanceof Error ? e.message : 'The site could not be read';
      const detail = e instanceof SiteError ? e.detail : undefined;
      next = await update((s) => ({ ...s, sources: { ...s.sources, [source.id]: { ...s.sources[source.id], error, detail } } }));
    }
    onStep?.(next);
    // Alerts go out as each site is read, so a slow site never delays the others.
    if (next.settings.alerts && alerts.length) {
      const book = await rules;
      const fresh = new Set(alerts.map((a) => a.job.id));
      for (const job of unread(next, book).filter((j) => fresh.has(j.id)).slice(0, READ_FIRST)) next = await look(job, next);
      const known = alerts.map((a) => {
        const facts = factsOf(a.job, next, book);
        return { ...a, job: shown(a.job, facts), fit: a.job.kind === 'vacancy' ? fitOf(facts, next.profile, book) : undefined };
      });
      await notifyAlerts(source.org, known.filter((a) => wanted(a, next, ruledOut(a.fit))).map((a) => ({ ...a, fit: a.fit?.verdict })));
      if (alerts.some((a) => next.saved[a.job.id])) await planReminders(next);
    }
  }));
  await rules;
  return update((s) => (reached ? { ...s, checkedAt: new Date().toISOString() } : s));
}

/** Opens one notice and keeps what was found, along with only those findings whose job is still listed. */
async function look(job: Job, state: State): Promise<State> {
  const start = Date.now();
  const found = await readJob(job, state.reads?.[job.id]);
  console.log(`Vacancy Bell: opened ${job.id.slice(0, 60)} in ${Date.now() - start} ms, ${found.error ?? `${found.posts?.length ?? 0} posts, last date ${found.last ?? 'not found'}`}`);
  return update((s) => {
    const listed = new Set([...s.jobs.map((j) => j.id), ...Object.keys(s.saved)]);
    return { ...s, reads: { ...Object.fromEntries(Object.entries(s.reads ?? {}).filter(([id]) => listed.has(id))), [job.id]: found } };
  });
}

let reading: Promise<void> | undefined;

/** Opens notices that have not been opened yet, a few at a time. */
export function readNotices(limit: number, onStep?: (s: State) => void): Promise<void> {
  reading ??= (async () => {
    const book: Book = await refreshBook();
    let state = await load();
    for (const job of unread(state, book).slice(0, limit)) {
      state = await look(job, state);
      onStep?.(state);
    }
  })().catch(() => undefined).finally(() => { reading = undefined; });
  return reading;
}
