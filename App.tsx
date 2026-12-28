import { Mukta_400Regular } from '@expo-google-fonts/mukta/400Regular';
import { Mukta_600SemiBold } from '@expo-google-fonts/mukta/600SemiBold';
import { Mukta_800ExtraBold } from '@expo-google-fonts/mukta/800ExtraBold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { setBackground } from './src/background';
import { askPermission, canNotify, onNotificationTap, planReminders } from './src/notify';
import { isReady } from './src/profile.ts';
import { getBook, loadBook } from './src/rules';
import { load, update, type State } from './src/store.ts';
import { factsOf, fitOf, suggest, type Suggestion } from './src/suggest.ts';
import { readNotices, sync } from './src/sync';
import { Alerts } from './src/ui/Alerts';
import { Detail } from './src/ui/Detail';
import { RuleDetail } from './src/ui/Fit';
import { ForYou } from './src/ui/ForYou';
import { Jobs } from './src/ui/Jobs';
import { Button, Icon, Stamp, type IconName } from './src/ui/parts';
import { ProfileForm } from './src/ui/ProfileForm';
import { SavedList } from './src/ui/SavedList';
import { C, F, T } from './src/ui/theme';
import { toDay } from './src/dates.ts';

type Tab = 'you' | 'jobs' | 'saved' | 'alerts';
const TABS: [Tab, string, IconName][] = [['you', 'For you', 'user-check'], ['jobs', 'Jobs', 'list'], ['saved', 'Saved', 'bookmark'], ['alerts', 'Alerts', 'bell']];

export default function App() {
  const [fonts, fontError] = useFonts({ Mukta_400Regular, Mukta_600SemiBold, Mukta_800ExtraBold });
  const [state, setState] = useState<State>();
  const [tab, setTab] = useState<Tab>('jobs');
  const [openId, setOpenId] = useState<string>();
  /** The details form, and the part of it to show first. */
  const [form, setForm] = useState<{ focus?: string }>();
  const [book, setBook] = useState(getBook);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const checked = useRef<string | undefined>(undefined);
  checked.current = state?.checkedAt;
  const home: Tab = isReady(state?.profile) ? 'you' : 'jobs';

  const refresh = useCallback(async () => {
    setBusy(true);
    try { setState(await sync(setState)); } finally { setBusy(false); setBook(getBook()); }
    // Opening the notices one by one takes longer than the check itself, so it goes on behind the finished list.
    setReading(true);
    await readNotices(12, setState);
    setReading(false);
  }, []);

  useEffect(() => {
    const checkBlocked = (s: State) => {
      if (s.settings.alerts) canNotify().then((ok) => setBlocked(!ok)).catch(() => undefined);
    };
    const stale = () => !checked.current || Date.now() - Date.parse(checked.current) > 30 * 60000;
    loadBook().then(setBook);
    load().then((s) => {
      setState(s);
      checked.current = s.checkedAt;
      if (isReady(s.profile)) setTab((t) => (t === 'jobs' ? 'you' : t));
      if (s.welcomed) {
        if (s.settings.alerts) setBackground(true).catch(() => undefined);
        checkBlocked(s);
        if (stale()) refresh();
      }
    });
    const sub = AppState.addEventListener('change', (x) => {
      if (x !== 'active') return;
      load().then((s) => {
        setState(s);
        checked.current = s.checkedAt;
        checkBlocked(s);
        if (s.welcomed && stale()) refresh();
      });
    });
    const off = onNotificationTap(setOpenId);
    return () => { sub.remove(); off(); };
  }, [refresh]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (form) return false;
      if (openId) { setOpenId(undefined); return true; }
      if (tab !== home) { setTab(home); return true; }
      return false;
    });
    return () => sub.remove();
  }, [openId, tab, form, home]);

  const change = async (f: (s: State) => State) => {
    const next = await update(f);
    setState(next);
    return next;
  };

  const setAlerts = async (on: boolean) => {
    const ok = on ? await askPermission() : false;
    setBlocked(on && !ok);
    const next = await change((s) => ({ ...s, welcomed: true, settings: { ...s.settings, alerts: ok } }));
    await setBackground(ok).catch(() => undefined);
    await planReminders(next);
  };

  if (!state || (!fonts && !fontError)) return <View style={{ flex: 1, backgroundColor: C.inland }} />;

  const job = openId ? state.jobs.find((j) => j.id === openId) ?? state.saved[openId]?.job : undefined;
  const edit = (focus?: string) => setForm({ focus });
  // Something the app knows from its rules but has not seen on a site: an exam that is coming, for example.
  const all = openId?.startsWith('rule:') ? suggest(state, book) : undefined;
  const item = all && [...all.now, ...all.maybe, ...all.soon, ...all.no].find((x) => x.id === openId);

  if (!state.welcomed) {
    return (
      <Shell color={C.inland}>
        <Welcome onStart={async (on) => { if (on) await setAlerts(true); else await change((s) => ({ ...s, welcomed: true })); setTab('you'); refresh(); }} />
      </Shell>
    );
  }
  const facts = job && factsOf(job, state, book);
  const detail = form ? (
    <Shell color={C.sheet} over>
      <ProfileForm
        profile={state.profile} focus={form.focus}
        onSave={(profile) => { change((s) => ({ ...s, profile })); setForm(undefined); if (!openId) setTab('you'); }}
        onDelete={() => { change((s) => ({ ...s, profile: undefined, settings: { ...s.settings, fit: false } })); setForm(undefined); }}
      />
    </Shell>
  ) : item?.rule ? (
    <Shell color={C.sheet} over><RuleDetail item={item as Suggestion & { rule: NonNullable<Suggestion['rule']> }} onBack={() => setOpenId(undefined)} onEdit={edit} /></Shell>
  ) : job && facts ? (
    <Shell color={C.sheet} over>
      <Detail
        key={job.id} job={job} facts={facts} fit={job.kind === 'vacancy' ? fitOf(facts, state.profile, book) : undefined} ready={isReady(state.profile)} onEdit={edit}
        saved={state.saved[job.id]} alerts={state.settings.alerts} onBack={() => setOpenId(undefined)}
        onSave={() => change((s) => {
          const saved = { ...s.saved };
          if (saved[job.id]) delete saved[job.id];
          else saved[job.id] = { job, applied: false };
          return { ...s, saved };
        }).then(planReminders)}
        onChange={(x) => change((s) => ({ ...s, saved: { ...s.saved, [job.id]: x } })).then(planReminders)}
      />
    </Shell>
  ) : null;
  // Jobs stays mounted underneath, so its search, filters and scroll position survive opening a job or another tab.
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }} aria-hidden={!!detail}>
        <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: C.inland }}>
          <View style={{ flex: 1 }}>
            <View style={{ flex: 1 }} aria-hidden={tab !== 'jobs'}>
              <Jobs state={state} book={book} busy={busy} onRefresh={refresh} onOpen={setOpenId} onSources={() => setTab('alerts')} onDetails={() => edit()} />
            </View>
            {tab !== 'jobs' ? (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: C.inland }]}>
                {tab === 'you' ? <ForYou state={state} book={book} reading={reading || busy} onOpen={setOpenId} onEdit={edit} onJobs={() => setTab('jobs')} />
                  : tab === 'saved' ? <SavedList state={state} book={book} onOpen={setOpenId} />
                  : <Alerts state={state} blocked={blocked} onAlerts={setAlerts} onDetails={() => edit()} onSettings={(p) => change((s) => ({ ...s, settings: { ...s.settings, ...p } }))} />}
              </View>
            ) : null}
          </View>
          <SafeAreaView edges={['bottom']} style={s.nav} accessibilityRole="tablist">
            {TABS.map(([k, label, icon]) => (
              <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} style={s.navItem}>
                <Icon name={icon} color={tab === k ? C.stamp : C.soft} />
                <Text style={{ fontFamily: F.semi, fontSize: 13, lineHeight: 18, color: tab === k ? C.stamp : C.soft }}>{label}</Text>
              </Pressable>
            ))}
          </SafeAreaView>
        </SafeAreaView>
      </View>
      {detail}
    </SafeAreaProvider>
  );
}

function Shell({ color, over, children }: { color: string; over?: boolean; children: ReactNode }) {
  const inner = <SafeAreaView style={over ? [StyleSheet.absoluteFill, { backgroundColor: color }] : { flex: 1, backgroundColor: color }}>{children}</SafeAreaView>;
  return over ? inner : <SafeAreaProvider><StatusBar style="dark" />{inner}</SafeAreaProvider>;
}

function Welcome({ onStart }: { onStart: (alerts: boolean) => void }) {
  const soon = new Date();
  soon.setDate(soon.getDate() + 14);
  return (
    <View style={{ flex: 1, padding: 24, justifyContent: 'space-between' }}>
      <View style={{ gap: 18, paddingTop: 48 }}>
        <Stamp day={toDay(soon)} big />
        <Text style={[T.title, { fontSize: 36, lineHeight: 44, marginTop: 14 }]}>Hear about government jobs before the last date</Text>
        <Text style={[T.body, { fontSize: 17, lineHeight: 26 }]}>Vacancy Bell checks UPSC, SSC, railway, bank, ISRO, BARC and Punjab recruitment sites from your phone and tells you what is new.</Text>
        <Text style={T.small}>This is a private app. It does not represent any government body.</Text>
      </View>
      <View style={{ gap: 12 }}>
        <Button label="Turn on alerts" icon="bell" onPress={() => onStart(true)} />
        <Button quiet label="Just show the jobs" onPress={() => onStart(false)} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  nav: { flexDirection: 'row', backgroundColor: C.sheet, borderTopWidth: 1, borderTopColor: C.rule },
  navItem: { flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
