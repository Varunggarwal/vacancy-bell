import { merge, wanted, type Alert } from './merge.ts';
import { notifyAlerts, planReminders } from './notify';
import { read, request, SOURCES, type Source } from './sources.ts';
import { load, update, type State } from './store.ts';

class SiteError extends Error {
  detail?: string;
  constructor(message: string, cause?: unknown) {
    super(message);
    if (cause) this.detail = (cause instanceof Error ? cause.message : String(cause)).slice(0, 200);
  }
}

async function get(source: Source): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    const { url, headers } = request(source);
    const res = await fetch(url, { signal: ctl.signal, headers });
    if (!res.ok) throw new SiteError(`The site answered with error ${res.status}`);
    return await res.text();
  } catch (e) {
    if (e instanceof SiteError) throw e;
    throw new SiteError(ctl.signal.aborted ? 'The site took too long to answer' : 'The site could not be reached', e);
  } finally {
    clearTimeout(timer);
  }
}

let running: Promise<State> | undefined;

/** Checks every source that is switched on. A second call while one is running joins it. */
export function sync(onStep?: (s: State) => void): Promise<State> {
  running ??= run(onStep).finally(() => { running = undefined; });
  return running;
}

async function run(onStep?: (s: State) => void): Promise<State> {
  const { settings } = await load();
  const alerts: Alert[] = [];
  let reached = 0;
  await Promise.all(SOURCES.filter((s) => !settings.off.includes(s.id)).map(async (source) => {
    let next: State;
    try {
      const found = read(source, await get(source));
      next = await update((s) => {
        const m = merge(s, source, found);
        alerts.push(...m.alerts);
        return m.state;
      });
      reached++;
    } catch (e) {
      const error = e instanceof Error ? e.message : 'The site could not be read';
      const detail = e instanceof SiteError ? e.detail : undefined;
      next = await update((s) => ({ ...s, sources: { ...s.sources, [source.id]: { ...s.sources[source.id], error, detail } } }));
    }
    onStep?.(next);
  }));
  const state = await update((s) => (reached ? { ...s, checkedAt: new Date().toISOString() } : s));
  if (state.settings.alerts) {
    await notifyAlerts(alerts.filter((a) => wanted(a, state)));
    if (alerts.some((a) => state.saved[a.job.id])) await planReminders(state);
  }
  return state;
}
