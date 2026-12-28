import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EVERY_HOURS } from '../background';
import { moment } from '../dates.ts';
import { sendTest } from '../notify';
import { isReady } from '../profile.ts';
import { BROWSER_ONLY, SOURCES, type Kind } from '../sources.ts';
import type { Settings, State } from '../store.ts';
import { Button, Icon, Section } from './parts';
import { C, F, T } from './theme';

export const PRIVACY = 'Vacancy Bell has no account, no ads and no tracking. Your personal details, saved jobs, keywords and settings stay on this phone and are deleted when you uninstall the app. They are never sent anywhere: the phone itself compares them with the rules of each post. To look for jobs, your phone connects straight to the official sites listed above, and it fetches the list of eligibility rules from the app’s page on GitHub. Those sites can see your internet address, as they would if you opened them in a browser.';

const KINDS: [Kind, string][] = [['vacancy', 'New vacancies'], ['update', 'Corrections and extensions'], ['exam', 'Exam dates, admit cards and interviews'], ['result', 'Results and shortlists']];

function Toggle({ label, note, bad, on, onChange }: { label: string; note?: string; bad?: boolean; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={s.toggle}>
      <Pressable onPress={() => onChange(!on)} accessible={false} style={{ flex: 1 }}>
        <Text style={T.body}>{label}</Text>
        {note ? <Text style={[T.small, bad && { color: C.red }]}>{note}</Text> : null}
      </Pressable>
      <Switch value={on} onValueChange={onChange} accessibilityLabel={label} trackColor={{ true: C.stamp, false: C.rule }} thumbColor={C.sheet} />
    </View>
  );
}

function Words({ label, hint, words, onChange }: { label: string; hint: string; words: string[]; onChange: (w: string[]) => void }) {
  const [typed, setTyped] = useState('');
  const add = () => {
    const more = typed.split(',').map((w) => w.trim()).filter((w) => w && !words.some((x) => x.toLowerCase() === w.toLowerCase()));
    if (more.length) onChange([...words, ...more]);
    setTyped('');
  };
  return (
    <View style={{ gap: 8, marginTop: 10 }}>
      <Text style={T.body}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput value={typed} onChangeText={setTyped} onSubmitEditing={add} placeholder={hint} placeholderTextColor={C.soft} style={s.input} accessibilityLabel={label} />
        <Button quiet label="Add" onPress={add} />
      </View>
      {words.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {words.map((w) => (
            <Pressable key={w} onPress={() => onChange(words.filter((x) => x !== w))} accessibilityRole="button" accessibilityLabel={`Remove ${w}`} style={s.word}>
              <Text style={[T.body, { color: C.stamp }]}>{w}</Text><Icon name="x" size={16} color={C.stamp} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function Alerts({ state, blocked, onAlerts, onSettings, onDetails }: { state: State; blocked: boolean; onAlerts: (on: boolean) => void; onSettings: (p: Partial<Settings>) => void; onDetails: () => void }) {
  const { settings } = state;
  const { top } = useSafeAreaInsets();
  const flip = <X,>(list: X[], x: X) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={{ flex: 1 }}>
    <ScrollView keyboardShouldPersistTaps="handled">
      <Text style={[T.title, { paddingHorizontal: 18, paddingVertical: 10 }]} accessibilityRole="header">Alerts</Text>
      <Section title="Notify me">
        <Toggle label="Alerts on this phone" note={`Checks about every ${EVERY_HOURS} hours. Android may delay a check to save battery.`} on={settings.alerts} onChange={onAlerts} />
        {blocked ? <View style={{ gap: 10, marginTop: 6 }}><Text style={[T.small, { color: C.red }]}>Notifications are blocked for this app in Android settings.</Text><Button quiet label="Open settings" onPress={() => Linking.openSettings()} /></View> : null}
        {settings.alerts ? (
          <>
            {KINDS.map(([k, label]) => <Toggle key={k} label={label} on={settings.kinds.includes(k)} onChange={() => onSettings({ kinds: flip(settings.kinds, k) })} />)}
            <Toggle label="Only vacancies that may suit me" note={isReady(state.profile) ? 'Skips a vacancy when your age, education or another detail rules it out. Notices the app cannot read still alert you.' : 'This needs your details first.'} on={!!settings.fit} onChange={(fit) => (isReady(state.profile) ? onSettings({ fit }) : onDetails())} />
            <View style={{ gap: 10, marginTop: 10 }}>
              <Text style={T.small}>
                {state.autoAt ? `Last automatic check: ${moment(state.autoAt)}.` : `No automatic check yet. The first one runs about ${EVERY_HOURS} hours after you turn alerts on.`} If automatic checks stop, set battery use for this app to Unrestricted in Android settings.
              </Text>
              <Button quiet label="Send a test alert" icon="bell" onPress={() => sendTest().catch(() => undefined)} />
              <Button quiet label="Open Android settings" icon="settings" onPress={() => Linking.openSettings()} />
            </View>
          </>
        ) : null}
      </Section>
      <Section title="Keywords" note="These affect alerts only. The Jobs list always shows everything.">
        <Words label="Alert only if the title has any of these" hint="officer, scientist" words={settings.only} onChange={(only) => onSettings({ only })} />
        <Words label="Never alert if the title has any of these" hint="retired, medical" words={settings.skip} onChange={(skip) => onSettings({ skip })} />
      </Section>
      <Section title="Official sites" note="Jobs come straight from these sites. Tap a name to open the site.">
        {SOURCES.map((x) => {
          const st = state.sources[x.id];
          const on = !settings.off.includes(x.id);
          return (
            <View key={x.id} style={s.toggle}>
              <Pressable style={{ flex: 1 }} onPress={() => Linking.openURL(x.page)} accessibilityRole="link">
                <Text style={T.body}>{x.name}</Text>
                <Text style={T.small}>{x.page.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')}</Text>
                {on && st?.error === BROWSER_ONLY ? <Text style={[T.small, { color: C.ink }]}>{st.error}. Tap here to see its jobs.</Text>
                  : on && st?.error ? <Text style={[T.small, { color: C.red }]}>{st.error}. The next check will try again.{st.detail ? ` Details: ${st.detail}` : ''}</Text> : null}
              </Pressable>
              <Switch value={on} onValueChange={() => onSettings({ off: flip(settings.off, x.id) })} accessibilityLabel={x.name} trackColor={{ true: C.stamp, false: C.rule }} thumbColor={C.sheet} />
            </View>
          );
        })}
      </Section>
      <Section title="About">
        <Text style={T.body}>Vacancy Bell is a private app. It does not represent, and is not approved by, any government body. The official notice is always the final word on dates, eligibility and fees.</Text>
        <Text style={[T.body, { marginTop: 12 }]}>{PRIVACY}</Text>
      </Section>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  toggle: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 10, minHeight: 56 },
  input: { flex: 1, borderWidth: 1.5, borderColor: C.soft, borderRadius: 8, paddingHorizontal: 14, minHeight: 50, fontFamily: F.body, fontSize: 16, color: C.ink },
  word: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.wash, borderRadius: 6, paddingHorizontal: 12, minHeight: 44 },
});
