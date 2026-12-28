import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dayParts, daysUntil, deadlineText, longDay } from '../dates.ts';
import type { Verdict } from '../fit.ts';
import type { Kind } from '../sources.ts';
import { sourceById } from '../sources.ts';
import type { Job } from '../store.ts';
import { C, F, T } from './theme';

export type IconName = ComponentProps<typeof Feather>['name'];
export const Icon = ({ name, size = 22, color = C.ink }: { name: IconName; size?: number; color?: string }) => <Feather name={name} size={size} color={color} />;

export const KIND_LABEL: Record<Kind, string> = { vacancy: 'Vacancy', update: 'Update', exam: 'Exam or interview', result: 'Result' };

export const isUrgent = (day?: string) => !!day && daysUntil(day) >= 0 && daysUntil(day) <= 3;

/**
 * The last date, printed like an office date stamp. Red when three days or fewer are left. For something that has not
 * opened yet it shows the opening day, or only the month when that is an estimate.
 */
export function Stamp({ day, opens, about, big }: { day?: string; opens?: boolean; about?: string; big?: boolean }) {
  const over = !!day && !opens && daysUntil(day) < 0;
  const color = !day || over ? C.soft : opens ? C.ink : isUrgent(day) ? C.red : C.stamp;
  const p = day ? dayParts(day) : undefined;
  const month = about ? dayParts(about) : undefined;
  const label = p ? `${opens ? 'Opens' : 'Last date'} ${longDay(day as string)}` : month ? `Expected about ${month.mon} ${month.y}` : opens ? 'Date awaited' : 'Last date not stated';
  return (
    <View style={[s.stamp, big && s.stampBig, { borderColor: color }, !day && s.stampEmpty]} accessible accessibilityLabel={label}>
      {p ? (
        <>
          {opens ? <Text style={[s.opens, { color }]}>Opens</Text> : null}
          <Text style={[s.day, opens && s.dayOpens, big && s.dayBig, { color }]}>{p.d}</Text>
          <Text style={[s.mon, big && s.monBig, { color }]}>{big ? `${p.mon} ${p.y}` : p.mon}</Text>
        </>
      ) : month ? (
        <>
          <Text style={[s.opens, { color }]}>About</Text>
          <Text style={[s.mon, { color, fontSize: big ? 24 : 16, lineHeight: big ? 30 : 20 }]}>{month.mon}</Text>
          <Text style={[s.opens, { color }]}>{month.y}</Text>
        </>
      ) : (
        <Text style={s.none}>{opens ? 'Date awaited' : 'See notice'}</Text>
      )}
    </View>
  );
}

export function JobRow({ job, day, saved, isNew, fit, onPress }: { job: Job; day?: string; saved?: boolean; isNew?: boolean; fit?: Verdict; onPress: () => void }) {
  const last = day ?? job.lastDate;
  const facts = job.kind !== 'vacancy' ? [KIND_LABEL[job.kind], job.ref].filter(Boolean).join(', ') : last ? deadlineText(last) : job.posted ? `Posted ${longDay(job.posted)}` : job.opens ? `Opened ${longDay(job.opens)}` : 'Last date is in the notice';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" android_ripple={{ color: C.inland }} style={({ pressed }) => [s.row, pressed && { backgroundColor: C.wash }]}>
      {job.kind === 'vacancy' ? <Stamp day={last} /> : <View style={s.gutter}><Icon name={job.kind === 'result' ? 'award' : job.kind === 'exam' ? 'edit-3' : 'info'} color={C.soft} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={[T.small, { fontFamily: F.semi, color: C.ink }]}>
          {sourceById(job.sourceId)?.org}
          {isNew ? <Text style={{ color: C.stamp }}>   New</Text> : null}
        </Text>
        <Text style={T.job} numberOfLines={3}>{job.title}</Text>
        <Text style={[T.small, isUrgent(last) && job.kind === 'vacancy' && { color: C.red, fontFamily: F.semi }]}>
          {facts}
          {fit === 'yes' ? <Text style={{ color: C.stamp, fontFamily: F.semi }}>   You can apply</Text> : fit === 'check' ? <Text style={{ color: C.ink, fontFamily: F.semi }}>   May suit you</Text> : null}
        </Text>
      </View>
      {saved ? <Icon name="bookmark" size={18} color={C.stamp} /> : null}
    </Pressable>
  );
}

export function Button({ label, onPress, icon, quiet, disabled }: { label: string; onPress: () => void; icon?: IconName; quiet?: boolean; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => [s.btn, quiet ? s.btnQuiet : s.btnMain, (pressed || disabled) && { opacity: 0.65 }]}>
      {icon ? <Icon name={icon} size={18} color={quiet ? C.ink : C.sheet} /> : null}
      <Text style={[s.btnText, { color: quiet ? C.ink : C.sheet }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} hitSlop={4} style={[s.chip, on && { backgroundColor: C.ink, borderColor: C.ink }]}>
      <Text style={[s.chipText, on && { color: C.sheet }]}>{label}</Text>
    </Pressable>
  );
}

export function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={T.head} accessibilityRole="header">{title}</Text>
      {note ? <Text style={[T.small, { marginBottom: 6 }]}>{note}</Text> : null}
      {children}
    </View>
  );
}

export function Empty({ title, note, children }: { title: string; note: string; children?: ReactNode }) {
  return (
    <View style={{ paddingHorizontal: 20, paddingVertical: 44, gap: 8, alignItems: 'flex-start' }}>
      <Text style={T.head}>{title}</Text>
      <Text style={[T.body, { color: C.soft }]}>{note}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  stamp: { width: 58, height: 58, borderWidth: 2, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  stampBig: { width: 116, height: 104, borderWidth: 3, borderRadius: 10, transform: [{ rotate: '-4deg' }] },
  stampEmpty: { borderStyle: 'dashed', borderWidth: 1 },
  opens: { fontFamily: F.body, fontSize: 11.5, lineHeight: 14, includeFontPadding: false },
  day: { fontFamily: F.bold, fontSize: 25, lineHeight: 29, includeFontPadding: false },
  dayOpens: { fontSize: 20, lineHeight: 22 },
  dayBig: { fontSize: 50, lineHeight: 56 },
  mon: { fontFamily: F.semi, fontSize: 14, lineHeight: 17, includeFontPadding: false },
  monBig: { fontSize: 18, lineHeight: 24 },
  none: { fontFamily: F.body, fontSize: 13, lineHeight: 17, textAlign: 'center', color: C.soft },
  gutter: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 14, paddingHorizontal: 18, paddingVertical: 14, backgroundColor: C.sheet, borderBottomWidth: 1, borderBottomColor: C.rule },
  btn: { minHeight: 50, borderRadius: 8, paddingHorizontal: 18, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  btnMain: { backgroundColor: C.stamp },
  btnQuiet: { borderWidth: 1.5, borderColor: C.ink },
  btnText: { fontFamily: F.semi, fontSize: 16.5, lineHeight: 24 },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: '#9DB3C2', justifyContent: 'center' },
  chipText: { fontFamily: F.semi, fontSize: 15, lineHeight: 21, color: C.ink },
  section: { backgroundColor: C.sheet, paddingHorizontal: 18, paddingVertical: 18, marginBottom: 10 },
});
