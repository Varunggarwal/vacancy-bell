import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { daysUntil, fromDay, longDay } from './dates.ts';
import type { Verdict } from './fit.ts';
import type { Alert } from './merge.ts';
import { getBook } from './rules';
import { sourceById } from './sources.ts';
import type { State } from './store.ts';
import { factsOf } from './suggest.ts';

const native = Platform.OS !== 'web';

if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
  });
}

async function channels() {
  await Notifications.setNotificationChannelAsync('jobs', { name: 'New jobs', importance: Notifications.AndroidImportance.HIGH });
  await Notifications.setNotificationChannelAsync('deadlines', { name: 'Last date reminders', importance: Notifications.AndroidImportance.HIGH });
}

/** Asks once if needed. Returns whether alerts can be shown. */
export async function askPermission(): Promise<boolean> {
  if (!native) return true;
  await channels();
  const now = await Notifications.getPermissionsAsync();
  return now.granted || (await Notifications.requestPermissionsAsync()).granted;
}

export async function canNotify(): Promise<boolean> {
  return !native || (await Notifications.getPermissionsAsync()).granted;
}

export async function sendTest() {
  if (!native) return;
  await channels();
  await Notifications.scheduleNotificationAsync({ content: { title: 'Test alert', body: 'Alerts from Vacancy Bell work on this phone.' }, trigger: { channelId: 'jobs' } });
}

const org = (sourceId: string) => sourceById(sourceId)?.org ?? '';

/** Separate alerts per site and check; any more are counted in one line. */
const EACH = 3;

export async function notifyAlerts(from: string, alerts: (Alert & { fit?: Verdict })[]) {
  if (!native || !alerts.length) return;
  await channels();
  // The identifier makes a repeat replace the earlier alert instead of stacking up.
  const show = (title: string, body: string, id?: string) =>
    Notifications.scheduleNotificationAsync({ identifier: `new:${id ?? from}`, content: { title, body, data: id ? { id } : {} }, trigger: { channelId: 'jobs' } });
  // The ones that fit go first, because only the first few get an alert of their own.
  const rank = { yes: 0, check: 1, no: 3 };
  const sorted = alerts.map((a, i) => ({ a, i })).sort((x, y) => (x.a.fit ? rank[x.a.fit] : 2) - (y.a.fit ? rank[y.a.fit] : 2) || x.i - y.i).map((x) => x.a);
  for (const { job, reason, fit } of sorted.slice(0, EACH)) {
    const last = job.lastDate ? `Last date ${longDay(job.lastDate)}. ` : '';
    const what = reason === 'date' ? 'last date extended' : fit === 'yes' ? 'you can apply for this' : fit === 'check' ? 'this may suit you' : 'new notice';
    await show(`${from}: ${what}`, last + job.title, job.id);
  }
  const rest = alerts.length - EACH;
  if (rest > 0) await show(`${from}: ${rest} more new notices`, 'Open Vacancy Bell to see them.');
}

/** Rebuilds all last-date reminders: 9 am three days before, one day before and on the day. */
export async function planReminders(state: State) {
  if (!native) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!state.settings.alerts) return;
  await channels();
  for (const s of Object.values(state.saved)) {
    const day = s.job.lastDate ?? s.myDate ?? factsOf(s.job, state, getBook()).last;
    if (!day || s.applied || daysUntil(day) < 0) continue;
    for (const before of [3, 1, 0]) {
      const date = fromDay(day, 9);
      date.setDate(date.getDate() - before);
      if (date.getTime() <= Date.now()) continue;
      const title = before === 0 ? 'Last day to apply' : before === 1 ? 'Applications close tomorrow' : 'Applications close in 3 days';
      await Notifications.scheduleNotificationAsync({
        identifier: `last:${s.job.id}:${before}`,
        content: { title, body: `${org(s.job.sourceId)}: ${s.job.title}`, data: { id: s.job.id } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: 'deadlines' },
      });
    }
  }
}

export function onNotificationTap(open: (jobId: string) => void): () => void {
  if (!native) return () => {};
  const go = (r: Notifications.NotificationResponse | null) => {
    const id = r?.notification.request.content.data?.id;
    if (typeof id === 'string') open(id);
    if (r) Notifications.clearLastNotificationResponse();
  };
  go(Notifications.getLastNotificationResponse());
  const sub = Notifications.addNotificationResponseReceivedListener(go);
  return () => sub.remove();
}
