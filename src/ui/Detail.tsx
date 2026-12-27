import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deadlineText, findDate, longDay } from '../dates.ts';
import { sourceById } from '../sources.ts';
import type { Job, Saved } from '../store.ts';
import { Button, Icon, KIND_LABEL, Stamp, isUrgent } from './parts';
import { C, F, T } from './theme';

export function Detail({ job, saved, alerts, onBack, onSave, onChange }: { job: Job; saved?: Saved; alerts: boolean; onBack: () => void; onSave: () => void; onChange: (s: Saved) => void }) {
  const { top } = useSafeAreaInsets();
  const src = sourceById(job.sourceId);
  const last = job.lastDate ?? saved?.myDate;
  const [typed, setTyped] = useState('');
  const [bad, setBad] = useState(false);
  const setDate = () => {
    const d = findDate(typed);
    setBad(!d);
    if (d && saved) { onChange({ ...saved, myDate: d }); setTyped(''); }
  };
  const facts: [string, string | undefined][] = [
    ['Type', KIND_LABEL[job.kind]], ['Advertisement', job.ref], ['Posted', job.posted && longDay(job.posted)], ['Applications opened', job.opens && longDay(job.opens)],
  ];
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={{ flex: 1, backgroundColor: C.sheet }}>
      <View style={s.bar}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={s.round}><Icon name="arrow-left" /></Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => Share.share({ message: `${job.title}\n${job.url}` }).catch(() => undefined)} accessibilityRole="button" accessibilityLabel="Share" style={s.round}><Icon name="share-2" size={20} /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 18 }} keyboardShouldPersistTaps="handled">
        <Text style={[T.body, { fontFamily: F.semi }]}>{src?.name}</Text>
        <Text style={[T.title, job.title.length > 90 && { fontSize: 21, lineHeight: 29 }]} accessibilityRole="header">{job.title}</Text>
        {last || job.kind === 'vacancy' ? (
          <View style={s.when}>
            <Stamp day={last} big />
            <View style={{ flex: 1 }}>
              <Text style={[T.head, isUrgent(last) && { color: C.red }]}>{last ? deadlineText(last) : 'Last date not listed'}</Text>
              <Text style={T.small}>{job.lastDate ? 'Last date to apply, from the official site' : saved?.myDate ? 'Last date you entered' : 'Check the notice for the last date.'}</Text>
            </View>
          </View>
        ) : null}
        <View>
          {facts.map(([k, v]) => v ? (
            <View key={k} style={s.fact}><Text style={[T.body, { color: C.soft, width: 160 }]}>{k}</Text><Text style={[T.body, { flex: 1 }]}>{v}</Text></View>
          ) : null)}
        </View>
        <Button label="Open official notice" icon="external-link" onPress={() => Linking.openURL(job.url).catch(() => Linking.openURL(src?.page ?? job.url))} />
        <Button quiet label={saved ? 'Remove from saved' : 'Save'} icon="bookmark" onPress={onSave} />
        {saved ? (
          <View style={{ gap: 12 }}>
            <Pressable onPress={() => onChange({ ...saved, applied: !saved.applied })} accessibilityRole="checkbox" accessibilityState={{ checked: saved.applied }} style={s.check}>
              <Icon name={saved.applied ? 'check-square' : 'square'} color={C.stamp} />
              <Text style={T.body}>I have applied</Text>
            </Pressable>
            {last && !saved.applied ? <Text style={T.small}>{alerts ? 'You will be reminded 3 days before, 1 day before and on the last date.' : 'Turn on alerts to be reminded before the last date.'}</Text> : null}
            {!job.lastDate && !saved.applied && job.kind === 'vacancy' ? (
              <View style={{ gap: 8 }}>
                <Text style={T.body}>Enter the last date from the notice to get reminders</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TextInput value={typed} onChangeText={(t) => { setTyped(t); setBad(false); }} placeholder="31-01-2027" placeholderTextColor={C.soft} style={s.input} accessibilityLabel="Last date, day month year" onSubmitEditing={setDate} />
                  <Button label="Set date" onPress={setDate} />
                </View>
                {bad ? <Text style={[T.small, { color: C.red }]}>Write the date as day-month-year, for example 31-01-2027.</Text> : null}
              </View>
            ) : null}
          </View>
        ) : null}
        <Text style={T.small}>Source: {src?.page}{'\n'}Vacancy Bell is a private app and does not represent any government body. Always confirm details in the official notice before you apply or pay a fee.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: C.rule },
  round: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  when: { flexDirection: 'row', gap: 20, alignItems: 'center', paddingVertical: 8 },
  fact: { flexDirection: 'row', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.rule },
  check: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 48 },
  input: { flex: 1, borderWidth: 1.5, borderColor: C.soft, borderRadius: 8, paddingHorizontal: 14, minHeight: 50, fontFamily: F.body, fontSize: 16, color: C.ink },
});
