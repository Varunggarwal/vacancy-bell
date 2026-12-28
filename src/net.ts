const LIMIT_SECONDS = 25;

export class SiteError extends Error {
  detail?: string;
  /** A connection that broke at once is worth another try; a slow or refusing site is not. */
  broken: boolean;
  constructor(message: string, detail?: string, broken = false) {
    super(message);
    this.detail = detail?.slice(0, 200) || undefined;
    this.broken = broken;
  }
}

export interface Request { url: string; headers: Record<string, string> }

export const pageRequest = (url: string): Request => ({ url, headers: { Accept: 'text/html', 'Cache-Control': 'no-cache', 'User-Agent': 'VacancyBell/1.0 (Android app)' } });

/**
 * Reads one address. XMLHttpRequest is used because its time limit is kept by Android itself. A limit kept with
 * setTimeout depends on JavaScript timers, which may not run while the app is closed, and then one site that never
 * answers would hold up the whole background check.
 */
function get({ url, headers }: Request): Promise<string> {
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
export async function fetchText(request: Request, tries = 3): Promise<string> {
  try {
    return await get(request);
  } catch (e) {
    if (tries > 1 && e instanceof SiteError && e.broken) return fetchText(request, tries - 1);
    throw e;
  }
}
