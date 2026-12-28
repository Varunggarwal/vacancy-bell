import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deadlineText, findDate, longDay, toDay } from '../dates.ts';
import { isPdf } from '../notice.ts';
import { sourceById } from '../sources.ts';
import type { Job, Saved } from '../store.ts';
import { titleOf, type Facts, type Fit } from '../suggest.ts';
import { FitPanel } from './Fit';
import { Button, Icon, KIND_LABEL, Stamp, isUrgent } from './parts';
import { C, F, T } from './theme';

const FROM = { site: 'Last date to apply, from the official site', notice: 'Last date the app read in the notice. Check it there.', rules: 'Last date to apply, from the notice', copy: 'Last date to apply, from a copy of the notice', report: 'Last date to apply, from published reports. Check it in the notice.' };

export function Detail({ job, facts: known, fit, ready, saved, alerts, onBack, onSave, onChange, onEdit }: { job: Job; facts: Facts; fit?: Fit; ready: boolean; saved?: Saved; alerts: boolean; onBack: () => void; onSave: () => void; onChange: (s: Saved) => void; onEdit: (field?: string) => void }) {
  const { top } = useSafeAreaInsets();
  const src = sourceById(job.sourceId);
  const last = job.lastDate ?? saved?.myDate ?? known.last;
  const opens = job.opens ?? known.opens;
  const title = titleOf(job, known);
  // IBPS links only to the application form. The checked rules know where the notice itself is.
  const pdf = job.pdf ?? (known.rule && !known.shift && isPdf(known.rule.link) && known.rule.link !== job.url ? known.rule.link : undefined);
  const [typed, setTyped] = useState('');
  const [bad, setBad] = useState(false);
  const setDate = () => {
    const d = findDate(typed);
    setBad(!d);
    if (d && saved) { onChange({ ...saved, myDate: d }); setTyped(''); }
  };
  const facts: [string, string | undefined][] = [
    ['Type', KIND_LABEL[job.kind]], ['On the site', title !== job.title ? job.title : undefined], ['Advertisement', job.ref], ['Posted', job.posted && longDay(job.posted)], [opens && opens > toDay(new Date()) ? 'Applications open' : 'Applications opened', opens && longDay(opens)],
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
        <Text style={[T.title, title.length > 90 && { fontSize: 21, lineHeight: 29 }]} accessibilityRole="header">{title}</Text>
        {last || job.kind === 'vacancy' ? (
          <View style={s.when}>
            <Stamp day={last} big />
            <View style={{ flex: 1 }}>
              <Text style={[T.head, isUrgent(last) && { color: C.red }]}>{last ? deadlineText(last) : 'Last date not listed'}</Text>
              <Text style={T.small}>{!job.lastDate && saved?.myDate ? 'Last date you entered' : known.from ? FROM[known.from === 'rules' && known.rule && known.rule.read !== 'notice' ? known.rule.read : known.from] : 'Check the notice for the last date.'}</Text>
            </View>
          </View>
        ) : null}
        <View>
          {facts.map(([k, v]) => v ? (
            <View key={k} style={s.fact}><Text style={[T.body, { color: C.soft, width: 160 }]}>{k}</Text><Text style={[T.body, { flex: 1 }]}>{v}</Text></View>
          ) : null)}
        </View>
        {fit ? <FitPanel fit={fit} onEdit={onEdit} />
          : job.kind === 'vacancy' ? (
            <View style={s.hint}>
              <Text style={T.body}>{ready ? `The app could not compare this notice with your details.${known.read?.error ? ` ${known.read.error}.` : ''} Open it to see who can apply.` : 'Add your details once, and the app shows here whether you can apply.'}</Text>
              {ready ? null : <Button quiet icon="edit-2" label="Add my details" onPress={() => onEdit()} />}
            </View>
          ) : null}
        <Button label={pdf ? 'Open official page' : 'Open official notice'} icon="external-link" onPress={() => Linking.openURL(job.url).catch(() => Linking.openURL(src?.page ?? job.url))} />
        {pdf ? <Button quiet label="Read the notice (PDF)" icon="file-text" onPress={() => Linking.openURL(pdf).catch(() => undefined)} /> : null}
        <Button quiet label={saved ? 'Remove from saved' : 'Save'} icon="bookmark" onPress={onSave} />
        {saved ? (
          <View style={{ gap: 12 }}>
            <Pressable onPress={() => onChange({ ...saved, applied: !saved.applied })} accessibilityRole="checkbox" accessibilityState={{ checked: saved.applied }} style={s.check}>
              <Icon name={saved.applied ? 'check-square' : 'square'} color={C.stamp} />
              <Text style={T.body}>I have applied</Text>
            </Pressable>
            {last && !saved.applied ? <Text style={T.small}>{alerts ? 'You will be reminded 3 days before, 1 day before and on the last date.' : 'Turn on alerts to be reminded before the last date.'}</Text> : null}
            {!last && !saved.applied && job.kind === 'vacancy' ? (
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
  hint: { gap: 12, backgroundColor: C.wash, borderRadius: 10, padding: 16 },
  input: { flex: 1, borderWidth: 1.5, borderColor: C.soft, borderRadius: 8, paddingHorizontal: 14, minHeight: 50, fontFamily: F.body, fontSize: 16, color: C.ink },
});
