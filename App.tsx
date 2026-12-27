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
import { load, update, type State } from './src/store.ts';
import { sync } from './src/sync';
import { Alerts } from './src/ui/Alerts';
import { Detail } from './src/ui/Detail';
import { Jobs } from './src/ui/Jobs';
import { Button, Icon, Stamp, type IconName } from './src/ui/parts';
import { SavedList } from './src/ui/SavedList';
import { C, F, T } from './src/ui/theme';
import { toDay } from './src/dates.ts';

type Tab = 'jobs' | 'saved' | 'alerts';
const TABS: [Tab, string, IconName][] = [['jobs', 'Jobs', 'list'], ['saved', 'Saved', 'bookmark'], ['alerts', 'Alerts', 'bell']];

export default function App() {
  const [fonts, fontError] = useFonts({ Mukta_400Regular, Mukta_600SemiBold, Mukta_800ExtraBold });
  const [state, setState] = useState<State>();
  const [tab, setTab] = useState<Tab>('jobs');
  const [openId, setOpenId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const checked = useRef<string | undefined>(undefined);
  checked.current = state?.checkedAt;

  const refresh = useCallback(async () => {
    setBusy(true);
    try { setState(await sync(setState)); } finally { setBusy(false); }
  }, []);

  useEffect(() => {
    const checkBlocked = (s: State) => {
      if (s.settings.alerts) canNotify().then((ok) => setBlocked(!ok)).catch(() => undefined);
    };
    const stale = () => !checked.current || Date.now() - Date.parse(checked.current) > 30 * 60000;
    load().then((s) => {
      setState(s);
      checked.current = s.checkedAt;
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
      if (openId) { setOpenId(undefined); return true; }
      if (tab !== 'jobs') { setTab('jobs'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [openId, tab]);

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

  if (!state.welcomed) {
    return (
      <Shell color={C.inland}>
        <Welcome onStart={async (on) => { if (on) await setAlerts(true); else await change((s) => ({ ...s, welcomed: true })); refresh(); }} />
      </Shell>
    );
  }
  const detail = job ? (
    <Shell color={C.sheet} over>
      <Detail
        key={job.id} job={job} saved={state.saved[job.id]} alerts={state.settings.alerts} onBack={() => setOpenId(undefined)}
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
      <View style={{ flex: 1 }} aria-hidden={!!job}>
        <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: C.inland }}>
          <View style={{ flex: 1 }}>
            <View style={{ flex: 1 }} aria-hidden={tab !== 'jobs'}>
              <Jobs state={state} busy={busy} onRefresh={refresh} onOpen={setOpenId} onSources={() => setTab('alerts')} />
            </View>
            {tab !== 'jobs' ? (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: C.inland }]}>
                {tab === 'saved' ? <SavedList state={state} onOpen={setOpenId} />
                  : <Alerts state={state} blocked={blocked} onAlerts={setAlerts} onSettings={(p) => change((s) => ({ ...s, settings: { ...s.settings, ...p } }))} />}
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
