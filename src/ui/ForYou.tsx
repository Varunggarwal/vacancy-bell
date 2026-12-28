import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { toDay } from '../dates.ts';
import type { Book } from '../fit.ts';
import { ageOn, CATEGORIES, educationName, isReady, type Profile } from '../profile.ts';
import type { State } from '../store.ts';
import { missing, suggest, type Suggestion } from '../suggest.ts';
import { FitRow } from './Fit';
import { Button, Icon } from './parts';
import { C, F, T } from './theme';

/** How each missing detail is asked for. */
const ASK: Record<string, string> = {
  dob: 'your date of birth', gender: 'your gender', category: 'your category', marital: 'your marital status', citizen: 'your nationality', state: 'your home state', languages: 'your languages', school: 'your Class 12 subjects and marks',
  punjabi: 'whether you passed Punjabi in Class 10', education: 'the marks and dates of your courses', experience: 'your work experience', employer: 'your government service', service: 'your years of military service', skills: 'your skills and tests',
  licence: 'your driving licence', body: 'your height, chest, weight and eyesight',
};

const RANK = { iti: 1, diploma: 2, degree: 3, prof: 4, pg: 5, phd: 6 };

function about(p: Profile): string {
  const top = [...(p.education ?? [])].sort((a, b) => RANK[b.level] - RANK[a.level])[0];
  const study = top ? educationName(top) : p.class12 === 'passed' ? 'Class 12' : p.class12 === 'studying' ? 'in Class 12' : p.class10 === 'passed' ? 'Class 10' : 'in school';
  return [`${ageOn(p.dob as string, toDay(new Date())).years} years`, CATEGORIES.find(([c]) => c === p.category)?.[1].replace(/ \(.*/, ''), study].join(', ');
}

function Group({ title, note, list, saved, onOpen, closed }: { title: string; note?: string; list: Suggestion[]; saved: (x: Suggestion) => boolean; onOpen: (id: string) => void; closed?: boolean }) {
  const [open, setOpen] = useState(!closed);
  if (!list.length) return null;
  return (
    <View style={{ marginBottom: 10 }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${title}, ${list.length}`} style={s.group}>
        <View style={{ flex: 1 }}>
          <Text style={T.head}>{title}</Text>
          {note && open ? <Text style={T.small}>{note}</Text> : null}
        </View>
        <Text style={[T.head, { color: C.stamp }]}>{list.length}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={C.soft} />
      </Pressable>
      {open ? list.map((x) => <FitRow key={x.id} item={x} saved={saved(x)} onPress={() => onOpen(x.id)} />) : null}
    </View>
  );
}

export function ForYou({ state, book, reading, onOpen, onEdit, onJobs }: { state: State; book: Book; reading: boolean; onOpen: (id: string) => void; onEdit: (field?: string) => void; onJobs: () => void }) {
  const x = useMemo(() => suggest(state, book), [state, book]);
  const profile = state.profile;
  if (!isReady(profile)) {
    return (
      <View style={{ flex: 1, paddingHorizontal: 18, paddingTop: 10, gap: 16 }}>
        <Text style={T.title} accessibilityRole="header">For you</Text>
        <Text style={[T.body, { fontSize: 18, lineHeight: 27 }]}>Fill in your details once, and the app compares them with the rules of each post: age and its relaxation, education, marks, experience, height and more.</Text>
        <Text style={T.body}>You then see the posts you can apply for now, the exams coming up, and the reason when something does not suit you.</Text>
        <Text style={T.small}>Your details stay on this phone. The app has no account and sends them nowhere.</Text>
        <Button icon="edit-2" label={profile ? 'Finish my details' : 'Fill in my details'} onPress={() => onEdit()} />
      </View>
    );
  }
  const saved = (y: Suggestion) => !!y.job && !!state.saved[y.job.id];
  const ask = missing([...x.now, ...x.maybe, ...x.soon])[0];
  const nothing = !x.now.length && !x.maybe.length;
  return (
    <ScrollView>
      <View style={s.top}>
        <View style={{ flex: 1 }}>
          <Text style={T.title} accessibilityRole="header">For you</Text>
          <Text style={[T.small, { color: C.ink }]}>{about(profile)}</Text>
        </View>
        <Pressable onPress={() => onEdit()} accessibilityRole="button" accessibilityLabel="Edit my details" style={s.edit}>
          <Icon name="edit-2" size={16} color={C.stamp} /><Text style={{ fontFamily: F.semi, fontSize: 15, lineHeight: 21, color: C.stamp }}>Edit</Text>
        </Pressable>
      </View>
      {ask ? (
        <Pressable onPress={() => onEdit(ask.field)} accessibilityRole="button" style={s.ask}>
          <Icon name="plus-circle" size={18} color={C.stamp} />
          <Text style={[T.body, { flex: 1 }]}>Add {ASK[ask.field] ?? 'the missing details'}. {ask.count === 1 ? 'One job or exam below asks for this.' : `${ask.count} jobs and exams below ask for this.`}</Text>
          <Icon name="chevron-right" size={18} color={C.soft} />
        </Pressable>
      ) : null}
      {nothing ? (
        <View style={[s.group, { marginBottom: 10 }]}>
          <View style={{ flex: 1 }}>
            <Text style={T.head}>Nothing open suits you today</Text>
            <Text style={T.small}>The exams below are the next ones you can prepare for. With alerts on, the app tells you when something new opens.</Text>
          </View>
        </View>
      ) : null}
      <Group title="You can apply now" list={x.now} saved={saved} onOpen={onOpen} />
      <Group title="May suit you" note="Something is missing or could not be read. Open it to see what." list={x.maybe} saved={saved} onOpen={onOpen} />
      <Group title="Coming up" note="Exams you can take when they open. “About” means the app expects them at the time of the last round." list={x.soon} saved={saved} onOpen={onOpen} />
      <Group title="Not for you" note="With the reason for each." list={x.no} saved={saved} onOpen={onOpen} closed />
      {x.unread.length ? (
        <Pressable onPress={onJobs} accessibilityRole="button" style={[s.group, { marginBottom: 10 }]}>
          <Text style={[T.small, { flex: 1 }]}>{reading ? `The app is reading ${x.unread.length} more open notice${x.unread.length > 1 ? 's' : ''}.` : `${x.unread.length} open notice${x.unread.length > 1 ? 's' : ''} could not be checked. See ${x.unread.length > 1 ? 'them' : 'it'} in Jobs.`}</Text>
          <Icon name="chevron-right" size={18} color={C.soft} />
        </Pressable>
      ) : null}
      <Text style={[T.small, { paddingHorizontal: 18, paddingBottom: 28 }]}>This is a guide, last updated on {book.updated.slice(0, 10).split('-').reverse().join('-')}. Its rules come from official notices, or from copies and reports of them where the official file could not be opened. Each job’s page says which. The official notice always decides.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 14 },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 10 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.wash, paddingHorizontal: 18, paddingVertical: 14, marginBottom: 10 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.sheet, paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.rule },
});
