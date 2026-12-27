import { merge, wanted, type Alert } from './merge.ts';
import { notifyAlerts, planReminders } from './notify';
import { read, request, SOURCES, type Source } from './sources.ts';
import { load, update, type State } from './store.ts';

const LIMIT_SECONDS = 25;

class SiteError extends Error {
  detail?: string;
  /** A connection that broke at once is worth another try; a slow or refusing site is not. */
  broken: boolean;
  constructor(message: string, detail?: string, broken = false) {
    super(message);
    this.detail = detail?.slice(0, 200) || undefined;
    this.broken = broken;
  }
}

/**
 * Reads one address. XMLHttpRequest is used because its time limit is kept by Android itself. A limit kept with
 * setTimeout depends on JavaScript timers, which may not run while the app is closed, and then one site that never
 * answers would hold up the whole background check.
 */
function get(source: Source): Promise<string> {
  const { url, headers } = request(source);
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('GET', url);
    x.timeout = LIMIT_SECONDS * 1000;
    for (const [name, value] of Object.entries(headers)) x.setRequestHeader(name, value);
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve(x.responseText) : reject(new SiteError(`The site answered with error ${x.status}`)));
    const slow = () => reject(new SiteError('The site took too long to answer'));
    x.ontimeout = slow;
    x.onerror = () => {
      // React Native leaves the technical reason in this private field. Android also reports its time limit this way.
      const reason = String((x as { _response?: string })._response ?? '');
      if (/^timeout$/i.test(reason)) slow();
      else reject(new SiteError('The site could not be reached', reason, true));
    };
    x.send();
  });
}

/** Some sites (IBPS is one) drop a share of connections at random and answer the next one. */
async function getWithRetry(source: Source, tries = 3): Promise<string> {
  try {
    return await get(source);
  } catch (e) {
    if (tries > 1 && e instanceof SiteError && e.broken) return getWithRetry(source, tries - 1);
    throw e;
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
  let reached = 0;
  await Promise.all(SOURCES.filter((s) => !settings.off.includes(s.id)).map(async (source) => {
    let next: State;
    let alerts: Alert[] = [];
    try {
      const found = read(source, await getWithRetry(source));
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
    if (next.settings.alerts) {
      await notifyAlerts(source.org, alerts.filter((a) => wanted(a, next)));
      if (alerts.some((a) => next.saved[a.job.id])) await planReminders(next);
    }
  }));
  return update((s) => (reached ? { ...s, checkedAt: new Date().toISOString() } : s));
}
