import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Profile } from './profile.ts';
import type { Found, Kind } from './sources.ts';
import type { Read } from './suggest.ts';

export interface Job extends Found {
  id: string;
  sourceId: string;
  firstSeen: string;
  lastSeen: string;
  /** Appeared after the first read of its site. */
  fresh?: boolean;
  /** The site's own title, when a clearer one is shown. Only set for display. */
  alias?: string;
}

export interface Saved {
  job: Job;
  applied: boolean;
  /** Last date typed in by the person, for notices that do not state one on the site. */
  myDate?: string;
}

export interface SourceState { okAt?: string; error?: string; detail?: string; baselined?: boolean }

export interface Settings {
  alerts: boolean;
  off: string[];
  kinds: Kind[];
  only: string[];
  skip: string[];
  /** Alert only for vacancies that may suit the person's details. */
  fit?: boolean;
}

export interface State {
  jobs: Job[];
  saved: Record<string, Saved>;
  sources: Record<string, SourceState>;
  settings: Settings;
  /** The person's own details. They stay in this phone's storage. */
  profile?: Profile;
  /** What the app found inside notices it opened itself, by job. */
  reads?: Record<string, Read>;
  checkedAt?: string;
  /** When Android last ran the check by itself, with the app closed. */
  autoAt?: string;
  welcomed?: boolean;
}

export const EMPTY: State = {
  jobs: [], saved: {}, sources: {},
  settings: { alerts: false, off: [], kinds: ['vacancy'], only: [], skip: [] },
};

const KEY = 'vacancy-bell/v1';

export async function load(): Promise<State> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const s = JSON.parse(raw);
    return { ...EMPTY, ...s, settings: { ...EMPTY.settings, ...s.settings } };
  } catch {
    return EMPTY;
  }
}

/** Changes are applied one at a time to what is stored now, so a check and a tap cannot undo each other. */
let queue: Promise<unknown> = Promise.resolve();
export function update(change: (s: State) => State): Promise<State> {
  const run = queue.then(async () => {
    const next = change(await load());
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    return next;
  });
  queue = run.catch(() => undefined);
  return run;
}
