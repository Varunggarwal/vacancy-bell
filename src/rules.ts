import AsyncStorage from '@react-native-async-storage/async-storage';
import data from '../data/eligibility.json';
import type { Book } from './fit.ts';
import { fetchText } from './net.ts';

const BUILT_IN = data as unknown as Book;
const KEY = 'vacancy-bell/rules';
export const RULES_URL = 'https://raw.githubusercontent.com/Varunggarwal/vacancy-bell/main/data/eligibility.json';

let book = BUILT_IN;
let askedAt = 0;
export const getBook = () => book;

/** A rules file is used only if every rule in it has the parts the app reads. */
export function parseBook(raw: string): Book | undefined {
  try {
    const b = JSON.parse(raw) as Book;
    if (b.version !== BUILT_IN.version || typeof b.updated !== 'string' || !b.relax || !Array.isArray(b.rules) || b.rules.length < 10) return undefined;
    for (const r of b.rules) {
      if (!r.id || !r.name || !r.org || !Array.isArray(r.src) || !Array.isArray(r.posts) || !r.posts.length || !/^https:/.test(r.link)) return undefined;
      if (r.match) new RegExp(r.match, 'i');
      if (r.posts.some((p) => !p.name || (p.edu && !p.edu.any?.length))) return undefined;
    }
    return b;
  } catch {
    return undefined;
  }
}

/** The newest rules this phone has: the ones built into the app, or a later file fetched since. */
export async function loadBook(): Promise<Book> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  const stored = raw ? parseBook(raw) : undefined;
  if (stored && stored.updated > book.updated) book = stored;
  return book;
}

/** Looks for newer rules, at most every six hours. Nothing about the person is sent. */
export async function refreshBook(): Promise<Book> {
  await loadBook();
  if (Date.now() - askedAt < 6 * 3600000) return book;
  try {
    const raw = await fetchText({ url: RULES_URL, headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' } }, 2);
    askedAt = Date.now();
    const fresh = parseBook(raw);
    if (fresh && fresh.updated > book.updated) {
      await AsyncStorage.setItem(KEY, raw);
      book = fresh;
    }
  } catch {
    // The rules already on the phone keep working.
  }
  return book;
}
