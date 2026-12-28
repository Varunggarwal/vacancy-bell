import { useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { daysUntil, longDay } from '../dates.ts';
import { addYears, whyNot, type Mark, type PostResult, type Rule, type Verdict } from '../fit.ts';
import { isPdf } from '../notice.ts';
import type { Fit, Suggestion } from '../suggest.ts';
import { Button, Icon, Stamp, type IconName } from './parts';
import { C, F, T } from './theme';

const MARKS: Record<Mark, [IconName, string, string]> = { yes: ['check', C.stamp, 'Meets'], no: ['x', C.red, 'Does not meet'], ask: ['help-circle', C.ink, 'Not known'], note: ['info', C.soft, 'Note'] };
export const VERDICTS: Record<Verdict, { icon: IconName; color: string; label: string }> = {
  yes: { icon: 'check-circle', color: C.stamp, label: 'You can apply' }, check: { icon: 'help-circle', color: C.ink, label: 'May suit you' }, no: { icon: 'x-circle', color: C.red, label: 'Not for you' },
};

function PostFit({ result, open, onPress }: { result: PostResult; open: boolean; onPress: () => void }) {
  const v = VERDICTS[result.verdict];
  return (
    <View style={s.post}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${result.post.name}. ${v.label}`} style={s.postHead}>
        <Icon name={v.icon} color={v.color} size={20} />
        <Text style={[T.body, { flex: 1, fontFamily: F.semi }]}>{result.post.name}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={C.soft} size={18} />
      </Pressable>
      {open ? (
        <View style={{ gap: 10, paddingBottom: 14 }}>
          {result.checks.map((c, i) => {
            const [icon, color, word] = MARKS[c.mark];
            return (
              <View key={i} style={s.check} accessible accessibilityLabel={`${word}. ${c.label}: ${c.text}`}>
                <View style={{ width: 20, paddingTop: 3 }}><Icon name={icon} size={16} color={color} /></View>
                <Text style={[T.small, { flex: 1, color: C.ink }]}><Text style={{ fontFamily: F.semi }}>{c.label}. </Text>{c.text}</Text>
              </View>
            );
          })}
          {result.checks.length ? null : <Text style={T.small}>No conditions were found.</Text>}
        </View>
      ) : null}
    </View>
  );
}

const HOW: Record<Rule['read'], string> = {
  notice: 'These rules were read from the official notice.',
  copy: 'These rules were read from a copy of the notice on another site, because the official file could not be opened. Check them in the notice.',
  report: 'These rules come from published reports of the notice, because the official file could not be opened. Check them in the notice.',
};

/** Where the rules came from, in words a reader can weigh. */
function basisText(fit: Fit): string {
  if (fit.basis === 'loose') return 'The app opened this notice by itself, but its layout is not clear, so it could read only parts of it. Check your post in the notice.';
  if (fit.basis === 'read') return 'The app read this notice by itself and can make mistakes. Check the notice before you apply.';
  const how = HOW[fit.rule?.read ?? 'notice'];
  if (fit.basis === 'rules') return how;
  return `${how} They are from the last round, moved forward by ${fit.shift === 1 ? 'a year' : `${fit.shift} years`}. The new notice can change them.`;
}

export function FitPanel({ fit, onEdit }: { fit: Fit; onEdit: (field?: string) => void }) {
  const good = fit.posts.filter((p) => p.verdict !== 'no');
  const [open, setOpen] = useState<number[]>(fit.posts.length === 1 || good.length ? [0] : []);
  const [all, setAll] = useState(false);
  const yes = fit.posts.filter((p) => p.verdict === 'yes').length;
  const total = fit.posts.length;
  // One line of an exam's rules often covers several posts with the same conditions.
  const kinds = fit.rule?.type === 'exam' ? 'kinds of post' : 'posts';
  const head = fit.verdict === 'no' ? (fit.basis === 'loose' ? 'This may not suit you' : 'This does not suit your details') : yes ? (total === 1 ? 'You can apply' : `You can apply for ${yes} of ${total} ${kinds}`) : total === 1 ? 'This may suit you' : `${good.length} of ${total} ${kinds} may suit you`;
  const shown = all ? fit.posts : fit.posts.slice(0, Math.max(good.length, 1));
  const ask = fit.posts.flatMap((p) => (p.verdict === 'check' ? p.checks : [])).find((c) => c.mark === 'ask' && c.field);
  const quotes = fit.read?.posts?.filter((p) => p.quotes.age || p.quotes.education || p.quotes.experience) ?? [];
  return (
    <View style={s.panel}>
      <Text style={T.head} accessibilityRole="header">{head}</Text>
      <View>
        {shown.map((r, i) => <PostFit key={i} result={r} open={open.includes(i)} onPress={() => setOpen(open.includes(i) ? open.filter((x) => x !== i) : [...open, i])} />)}
      </View>
      {shown.length < total ? <Button quiet label={`Show ${total - shown.length} other post${total - shown.length > 1 ? 's' : ''}`} onPress={() => setAll(true)} /> : null}
      {ask ? <Button quiet icon="edit-2" label="Add missing details" onPress={() => onEdit(ask.field)} /> : null}
      {fit.basis === 'read' || fit.basis === 'loose' ? quotes.map((p, i) => (
        <View key={i} style={{ gap: 4 }}>
          <Text style={[T.small, { fontFamily: F.semi, color: C.ink }]}>{quotes.length > 1 ? `What the notice says: ${p.name}` : 'What the notice says'}</Text>
          {[p.quotes.age, p.quotes.education, p.quotes.experience].map((q, k) => (q ? <Text key={k} style={T.small}>{q}</Text> : null))}
        </View>
      )) : null}
      <Text style={T.small}>{basisText(fit)}</Text>
    </View>
  );
}

const range = (opens?: string, last?: string) => (opens && last ? `${longDay(opens)} to ${longDay(last)}` : last ? `until ${longDay(last)}` : '');
const month = (day: string) => longDay(day).replace(/^\d+ /, '');

/** When applications open or close, in one line. */
export function whenText(x: Pick<Suggestion, 'state' | 'opens' | 'last' | 'sure' | 'rule'>): string {
  if (x.state === 'awaited') return 'New notice awaited';
  if (x.state === 'soon') return x.opens ? (x.sure ? `Opens ${longDay(x.opens)}` : `Expected about ${month(x.opens)}`) : 'Dates awaited';
  if (!x.last) return 'Open. See the notice for the last date';
  const n = daysUntil(x.last);
  return n === 0 ? 'Last day today' : n === 1 ? 'Closes tomorrow' : `${n} days left`;
}

/** A yearly exam or a recruitment that the app knows from its rules but has not seen on a site. */
export function RuleDetail({ item, onBack, onEdit }: { item: Suggestion & { rule: Rule }; onBack: () => void; onEdit: (field?: string) => void }) {
  const { rule, fit } = item;
  const before = rule.opens && rule.last ? range(rule.opens, rule.last) : '';
  const facts: [string, ReactNode][] = [
    ['Applications', item.state === 'awaited' ? 'Not announced' : item.sure ? range(item.opens, item.last) : `About ${month(item.opens ?? item.last ?? addYears('2026-01-01', 1))}`],
    ['Last round', fit.shift && before ? before : undefined],
  ];
  const note = item.state === 'awaited' ? rule.next?.text ?? 'The next notice has not come yet.' : !item.sure ? 'No dates are announced yet. The app expects them around the time of the last round.' : fit.shift ? 'Dates are from the published exam calendar and can change.' : '';
  return (
    <View style={{ flex: 1, backgroundColor: C.sheet }}>
      <View style={s.bar}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={s.round}><Icon name="arrow-left" /></Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => Share.share({ message: `${rule.name}\n${whenText(item)}\n${rule.link}` }).catch(() => undefined)} accessibilityRole="button" accessibilityLabel="Share" style={s.round}><Icon name="share-2" size={20} /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 18 }}>
        <Text style={[T.body, { fontFamily: F.semi }]}>{rule.org}</Text>
        <Text style={T.title} accessibilityRole="header">{rule.name}</Text>
        <View style={s.when}>
          <Stamp day={item.state === 'open' ? item.last : item.sure ? item.opens : undefined} opens={item.state !== 'open'} about={!item.sure ? item.opens : undefined} big />
          <View style={{ flex: 1 }}>
            <Text style={T.head}>{whenText(item)}</Text>
            {note ? <Text style={T.small}>{note}</Text> : null}
          </View>
        </View>
        <View>
          {facts.map(([k, v]) => (v ? <View key={k} style={s.fact}><Text style={[T.body, { color: C.soft, width: 120 }]}>{k}</Text><Text style={[T.body, { flex: 1 }]}>{v}</Text></View> : null))}
        </View>
        <FitPanel fit={fit} onEdit={onEdit} />
        <Button label={!isPdf(rule.link) ? 'Open the official site' : fit.shift ? 'Open the last notice' : 'Open the notice'} icon="external-link" onPress={() => Linking.openURL(rule.link).catch(() => undefined)} />
        <Text style={T.small}>Vacancy Bell is a private app and does not represent any government body. The official notice decides who can apply.</Text>
      </ScrollView>
    </View>
  );
}

/** The posts of a recruitment that fit, for a list. */
export function FitRow({ item, saved, onPress }: { item: Suggestion; saved?: boolean; onPress: () => void }) {
  const good = item.fit.posts.filter((p) => p.verdict !== 'no');
  const no = item.fit.verdict === 'no';
  const one = item.fit.posts.length === 1 ? item.fit.posts[0] : undefined;
  const ask = one?.verdict === 'check' ? one.checks.find((c) => c.mark === 'ask') : undefined;
  const lines: [Verdict, string][] = ask ? [['check', `${ask.label}. ${ask.text}`]] : one && item.title.toLowerCase().includes(one.post.name.toLowerCase().replace(/ \(.*/, '')) ? [] : good.slice(0, 3).map((p) => [p.verdict, p.post.name]);
  const urgent = item.state === 'open' && !!item.last && daysUntil(item.last) <= 3;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" android_ripple={{ color: C.inland }} style={({ pressed }) => [s.row, pressed && { backgroundColor: C.wash }]}>
      <Stamp day={item.state === 'open' ? item.last : item.sure ? item.opens : undefined} opens={item.state !== 'open'} about={!item.sure ? item.opens : undefined} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[T.small, { fontFamily: F.semi, color: C.ink }]}>{item.org ?? ''}</Text>
        <Text style={T.job} numberOfLines={3}>{item.title}</Text>
        {no ? <Text style={T.small} numberOfLines={3}>{whyNot(item.fit.posts)}</Text>
          : item.fit.basis === 'loose' ? <Text style={T.small}>The app could read only parts of this notice. Check your post in it.</Text>
            : lines.map(([v, line], i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 6 }}>
                <View style={{ paddingTop: 3 }}><Icon name={v === 'yes' ? 'check' : 'help-circle'} size={14} color={v === 'yes' ? C.stamp : C.soft} /></View>
                <Text style={[T.small, { flex: 1, color: C.ink }]} numberOfLines={2}>{line}</Text>
              </View>
            ))}
        {!no && good.length > 3 && item.fit.basis !== 'loose' ? <Text style={[T.small, { paddingLeft: 20 }]}>and {good.length - 3} more</Text> : null}
        <Text style={[T.small, urgent && { color: C.red, fontFamily: F.semi }]}>{whenText(item)}</Text>
      </View>
      {saved ? <Icon name="bookmark" size={18} color={C.stamp} /> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  panel: { gap: 12, borderWidth: 1.5, borderColor: C.stamp, borderRadius: 10, padding: 16 },
  post: { borderBottomWidth: 1, borderBottomColor: C.rule },
  postHead: { flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 52, paddingVertical: 8 },
  check: { flexDirection: 'row', gap: 10, paddingLeft: 2 },
  bar: { flexDirection: 'row', paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: C.rule },
  round: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  when: { flexDirection: 'row', gap: 20, alignItems: 'center', paddingVertical: 8 },
  fact: { flexDirection: 'row', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.rule },
  row: { flexDirection: 'row', gap: 14, paddingHorizontal: 18, paddingVertical: 14, backgroundColor: C.sheet, borderBottomWidth: 1, borderBottomColor: C.rule },
});
