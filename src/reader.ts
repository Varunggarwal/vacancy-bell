import { toDay } from './dates.ts';
import type { Book } from './fit.ts';
import { clean, text } from './html.ts';
import { fetchText, pageRequest } from './net.ts';
import { findPdf, isPdf, readNotice, readRegistration } from './notice.ts';
import { canReadPdf, readPdf } from './pdf';
import type { Job, State } from './store.ts';
import { factsOf, isOpen, type Read } from './suggest.ts';

const MAX_TRIES = 3;

/** Opens a notice and takes out its dates, ages and qualifications. */
async function open(job: Job): Promise<Omit<Read, 'at' | 'tries'>> {
  if (/^https:\/\/ibpsreg\.ibps\.in\//i.test(job.url)) {
    // IBPS gives each recruitment a page with its dates. The notice itself is on the employer's own site.
    const r = readRegistration(text(clean(await fetchText(pageRequest(`${job.url.replace(/\/$/, '')}/`)))));
    if (!r.last) throw new Error('The page has no dates');
    return r;
  }
  if (!canReadPdf) throw new Error('Notices can be read only on a phone');
  let url = job.pdf ?? job.url;
  if (!isPdf(url)) {
    const found = findPdf(await fetchText(pageRequest(url)), url);
    if (!found) throw new Error('No notice file was found');
    url = found;
  }
  const facts = readNotice(await readPdf(url), job.posted ?? job.opens);
  if (!facts.posts.length && !facts.last) throw new Error('The notice has no text to read, it may be a scan');
  return { opens: facts.opens, last: facts.last, posts: facts.posts, loose: facts.loose };
}

/** Notices worth opening: still open, and not already covered by checked rules with a last date. */
export function unread(state: State, book: Book, now = new Date()): Job[] {
  return state.jobs.filter((j) => {
    if (j.kind !== 'vacancy' || state.settings.off.includes(j.sourceId)) return false;
    const facts = factsOf(j, state, book);
    if (!isOpen(j, facts, now)) return false;
    const r = facts.read;
    if (r && (!r.error || r.tries >= MAX_TRIES || toDay(new Date(r.at)) === toDay(now))) return false;
    return !facts.rule || facts.shift > 0 || !facts.last;
  });
}

export async function readJob(job: Job, before?: Read): Promise<Read> {
  const at = new Date().toISOString();
  const tries = (before?.tries ?? 0) + 1;
  try {
    return { at, tries, ...(await open(job)) };
  } catch (e) {
    return { at, tries, error: e instanceof Error ? e.message : 'The notice could not be read' };
  }
}
