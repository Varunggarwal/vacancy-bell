import { FlatList, Text, View } from 'react-native';
import type { Book } from '../fit.ts';
import type { State } from '../store.ts';
import { factsOf, shown } from '../suggest.ts';
import { Empty, JobRow } from './parts';
import { C, T } from './theme';

export function SavedList({ state, book, onOpen }: { state: State; book: Book; onOpen: (id: string) => void }) {
  const see = (s: State['saved'][string]) => shown(s.job, factsOf(s.job, state, book));
  const last = (s: State['saved'][string]) => s.job.lastDate ?? s.myDate ?? see(s).lastDate;
  const day = (s: State['saved'][string]) => last(s) ?? '9';
  const list = Object.values(state.saved).sort((a, b) => Number(a.applied) - Number(b.applied) || day(a).localeCompare(day(b)));
  const applied = list.findIndex((x) => x.applied);
  return (
    <View style={{ flex: 1 }}>
      <Text style={[T.title, { paddingHorizontal: 18, paddingVertical: 10 }]} accessibilityRole="header">Saved</Text>
      <FlatList
        style={{ backgroundColor: C.sheet }}
        data={list}
        keyExtractor={(x) => x.job.id}
        renderItem={({ item, index }) => (
          <>
            {index === applied ? <Text style={[T.head, { paddingHorizontal: 18, paddingTop: 20, paddingBottom: 6 }]}>Applied</Text> : null}
            <JobRow job={see(item)} day={last(item)} onPress={() => onOpen(item.job.id)} />
          </>
        )}
        ListEmptyComponent={<Empty title="Nothing saved" note="Save a job to be reminded before its last date and to mark when you have applied." />}
      />
    </View>
  );
}
