import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { visible, type View as ListView } from '../merge.ts';
import { SECTORS, SOURCES, sourceById, type Sector } from '../sources.ts';
import type { Job, State } from '../store.ts';
import { Button, Chip, Empty, Icon, JobRow } from './parts';
import { C, F, T } from './theme';

function ago(iso?: string): string {
  if (!iso) return 'Not checked yet';
  const min = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (min < 1) return 'Checked just now';
  if (min < 60) return `Checked ${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 24 ? `Checked ${h} hr ago` : `Checked ${Math.floor(h / 24)} days ago`;
}

export function Jobs({ state, busy, onRefresh, onOpen, onSources }: { state: State; busy: boolean; onRefresh: () => void; onOpen: (id: string) => void; onSources: () => void }) {
  const [view, setView] = useState<ListView>('open');
  const [sector, setSector] = useState<Sector>();
  const [query, setQuery] = useState('');
  const jobs = useMemo(() => visible(state, { view, sector, query }, (id) => sourceById(id)?.sector), [state, view, sector, query]);
  const failed = SOURCES.filter((x) => !state.settings.off.includes(x.id) && state.sources[x.id]?.error);
  const isNew = (j: Job) => !!j.fresh && Date.now() - Date.parse(j.firstSeen) < 2 * 86400000;

  return (
    <View style={{ flex: 1 }}>
      <View style={s.top}>
        <View style={s.line}>
          <View style={{ flex: 1 }}>
            <Text style={T.title} accessibilityRole="header">Vacancy Bell</Text>
            <Text style={T.small}>{busy ? 'Checking official sites' : ago(state.checkedAt)}</Text>
          </View>
          <Pressable onPress={onRefresh} disabled={busy} accessibilityRole="button" accessibilityLabel="Check now" style={[s.round, busy && { opacity: 0.4 }]}>
            <Icon name="refresh-cw" size={20} />
          </Pressable>
        </View>
        <View style={s.search}>
          <Icon name="search" size={18} color={C.soft} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Post, exam or advertisement number" placeholderTextColor={C.soft} style={s.input} returnKeyType="search" accessibilityLabel="Search jobs" />
          {query ? <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={12}><Icon name="x" size={18} /></Pressable> : null}
        </View>
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
          <Chip label="All" on={!sector} onPress={() => setSector(undefined)} />
          {SECTORS.map((x) => <Chip key={x} label={x} on={sector === x} onPress={() => setSector(sector === x ? undefined : x)} />)}
        </ScrollView>
      </View>
      <View style={s.tabs}>
        {([['open', 'Open to apply'], ['all', 'All notices']] as const).map(([k, label]) => (
          <Pressable key={k} onPress={() => setView(k)} accessibilityRole="tab" accessibilityState={{ selected: view === k }} style={[s.tab, view === k && s.tabOn]}>
            <Text style={[T.job, { color: view === k ? C.ink : C.soft }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        style={{ backgroundColor: C.sheet }}
        data={jobs}
        keyExtractor={(j) => j.id}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={busy} onRefresh={onRefresh} colors={[C.stamp]} />}
        ListHeaderComponent={failed.length ? (
          <Pressable onPress={onSources} accessibilityRole="button" style={s.warn}>
            <Icon name="alert-circle" size={18} />
            <Text style={[T.small, { flex: 1, color: C.ink }]}>{failed.length === 1 ? `${failed[0].name} could not be checked.` : `${failed.length} sites could not be checked.`} Tap to see why.</Text>
          </Pressable>
        ) : undefined}
        renderItem={({ item }) => <JobRow job={item} day={state.saved[item.id]?.myDate} saved={!!state.saved[item.id]} isNew={isNew(item)} onPress={() => onOpen(item.id)} />}
        ListEmptyComponent={busy ? (
          <Empty title="Checking official sites" note="The first check takes up to half a minute." />
        ) : state.jobs.length ? (
          <Empty title="No match" note={query ? 'Try fewer words, or look in All notices.' : 'Nothing is open here right now. Results and exam dates are in All notices.'} />
        ) : (
          <Empty title="No jobs yet" note="Connect to the internet, then check the official sites."><Button label="Check now" onPress={onRefresh} /></Empty>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  top: { paddingHorizontal: 18, paddingTop: 10, gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center' },
  round: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.sheet, borderRadius: 8, paddingHorizontal: 14, minHeight: 50 },
  input: { flex: 1, fontFamily: F.body, fontSize: 16, color: C.ink, paddingVertical: 10 },
  chips: { gap: 8, paddingHorizontal: 18, paddingVertical: 12 },
  tabs: { flexDirection: 'row', backgroundColor: C.sheet, paddingHorizontal: 18, gap: 24, borderBottomWidth: 1, borderBottomColor: C.rule },
  tab: { minHeight: 48, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: C.stamp },
  warn: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.wash, paddingHorizontal: 18, paddingVertical: 12 },
});
