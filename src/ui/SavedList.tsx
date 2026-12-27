import { FlatList, Text, View } from 'react-native';
import type { State } from '../store.ts';
import { Empty, JobRow } from './parts';
import { C, T } from './theme';

export function SavedList({ state, onOpen }: { state: State; onOpen: (id: string) => void }) {
  const day = (s: State['saved'][string]) => s.job.lastDate ?? s.myDate ?? '9';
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
            <JobRow job={item.job} day={item.myDate} onPress={() => onOpen(item.job.id)} />
          </>
        )}
        ListEmptyComponent={<Empty title="Nothing saved" note="Save a job to be reminded before its last date and to mark when you have applied." />}
      />
    </View>
  );
}
