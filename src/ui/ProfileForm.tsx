import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toDay } from '../dates.ts';
import {
  CATEGORIES, COURSES, EMPLOYERS, EXPERIENCE_KINDS, EYES, GENDERS, LANGUAGES, LEVELS, LICENCES, MARITAL, STATES, SUBJECTS_12, courseById, educationName, isReady, makeDob,
  type Education, type Experience, type Profile,
} from '../profile.ts';
import { Button, Chip, Icon } from './parts';
import { C, F, T } from './theme';

/** Fields the eligibility check can ask for, and the part of the form that holds each. */
const PART: Record<string, string> = { dob: 'about', gender: 'about', category: 'about', marital: 'about', citizen: 'about', state: 'about', languages: 'about', school: 'school', punjabi: 'school', education: 'education', experience: 'work', employer: 'work', service: 'work', skills: 'skills', licence: 'skills', body: 'body' };

const YES_NO = [['no', 'No'], ['yes', 'Yes']] as const;
const flag = (v?: boolean) => (v === undefined ? undefined : v ? 'yes' : 'no');

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8, paddingVertical: 10 }}>
      <View>
        <Text style={[T.body, { fontFamily: F.semi }]}>{label}</Text>
        {hint ? <Text style={T.small}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Choice<V extends string>({ options, value, onChange }: { options: readonly (readonly [V, string])[]; value?: V | V[]; onChange: (v: V) => void }) {
  return (
    <View style={s.wrap}>
      {options.map(([v, label]) => <Chip key={v} label={label} on={Array.isArray(value) ? value.includes(v) : value === v} onPress={() => onChange(v)} />)}
    </View>
  );
}

/** A long list that stays closed until it is needed. */
function Fold({ value, placeholder, children }: { value: string; placeholder: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 10 }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={s.fold}>
        <Text style={[T.body, { flex: 1, color: value ? C.ink : C.soft }]}>{value || placeholder}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={C.soft} />
      </Pressable>
      {open ? children(() => setOpen(false)) : null}
    </View>
  );
}

function Num({ label, value, unit, max, onChange, width = 110 }: { label: string; value?: number; unit?: string; max: number; onChange: (n?: number) => void; width?: number }) {
  const [typed, setTyped] = useState(value === undefined ? '' : String(value));
  const [bad, setBad] = useState(false);
  const set = (t: string) => {
    setTyped(t);
    const x = t.trim().replace(',', '.');
    const n = x && /^\d+(\.\d*)?$/.test(x) ? Number(x) : undefined;
    const ok = n !== undefined && n <= max;
    setBad(!!x && !ok);
    onChange(ok ? n : undefined);
  };
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TextInput value={typed} onChangeText={set} keyboardType="decimal-pad" maxLength={6} style={[s.input, { width }, bad && { borderColor: C.red }]} accessibilityLabel={label} />
        {unit ? <Text style={T.body}>{unit}</Text> : null}
      </View>
      {bad ? <Text style={[T.small, { color: C.red }]}>Write a number up to {max}.</Text> : null}
    </View>
  );
}

/** Marks in per cent. A small number is a CGPA, which each university converts in its own way. */
function Marks({ label, value, onChange }: { label: string; value?: number; onChange: (n?: number) => void }) {
  const [cgpa, setCgpa] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <Num label={label} value={value} unit="%" max={100} onChange={(n) => { const small = n !== undefined && n > 0 && n <= 10; setCgpa(small); onChange(small ? undefined : n); }} />
      {cgpa ? <Text style={[T.small, { color: C.red }]}>This looks like a CGPA. Notices compare percentages, so use your university’s formula and write the percentage here.</Text> : null}
    </View>
  );
}

function MonthYear({ label, value, onChange }: { label: string; value?: string; onChange: (v?: string) => void }) {
  const [m, setM] = useState(value ? String(Number(value.slice(5, 7))) : '');
  const [y, setY] = useState(value?.slice(0, 4) ?? '');
  const year = useRef<ComponentRef<typeof TextInput>>(null);
  const put = (mm: string, yy: string) => {
    const [a, b] = [Number(mm), Number(yy)];
    onChange(/^\d{1,2}$/.test(mm) && a >= 1 && a <= 12 && /^\d{4}$/.test(yy) && b >= 1960 && b <= 2045 ? `${yy}-${String(a).padStart(2, '0')}` : undefined);
  };
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <TextInput value={m} onChangeText={(t) => { setM(t); put(t, y); if (t.length === 2) year.current?.focus(); }} placeholder="Month" placeholderTextColor={C.soft} keyboardType="number-pad" maxLength={2} style={[s.input, { width: 90 }]} accessibilityLabel={`${label}, month as a number`} />
      <TextInput ref={year} value={y} onChangeText={(t) => { setY(t); put(m, t); }} placeholder="Year" placeholderTextColor={C.soft} keyboardType="number-pad" maxLength={4} style={[s.input, { width: 100 }]} accessibilityLabel={`${label}, year`} />
    </View>
  );
}

function Course({ value, onSave, onCancel, onRemove }: { value?: Education; onSave: (e: Education) => void; onCancel: () => void; onRemove?: () => void }) {
  const [e, setE] = useState<Partial<Education>>(value ?? { subjects: [], done: true });
  const course = e.course ? courseById(e.course) : undefined;
  const list = COURSES.filter((c) => c.level === e.level);
  const pick = (id: string) => setE({ ...e, course: id, subjects: [] });
  const subject = (id: string) => {
    const has = e.subjects?.includes(id);
    setE({ ...e, subjects: course?.many ? (has ? e.subjects?.filter((x) => x !== id) : [...(e.subjects ?? []), id]) : has ? [] : [id] });
  };
  const needsSubject = !!course?.subjects && !e.subjects?.length;
  return (
    <View style={s.card}>
      <Field label="What kind of course?">
        <Choice options={LEVELS} value={e.level} onChange={(level) => { const only = COURSES.filter((c) => c.level === level); setE({ ...e, level, course: only.length === 1 ? only[0].id : undefined, subjects: [] }); }} />
      </Field>
      {e.level && list.length > 1 ? <Field label="Which one?"><Choice options={list.map((c) => [c.id, c.name] as const)} value={e.course} onChange={pick} /></Field> : null}
      {course?.subjects ? (
        <Field label={course.level === 'iti' ? 'Trade' : course.many ? 'Subjects' : 'Branch or subject'} hint={course.many ? 'Choose every subject you studied for the degree.' : undefined}>
          <Choice options={course.subjects} value={e.subjects} onChange={subject} />
        </Field>
      ) : null}
      {course ? (
        <>
          <Field label="Is it complete?"><Choice options={[['yes', 'Passed'], ['no', 'Still studying']]} value={e.done ? 'yes' : 'no'} onChange={(v) => setE({ ...e, done: v === 'yes' })} /></Field>
          <Field label={e.done ? 'When did you pass?' : 'When is the final result expected?'} hint="Some posts need the result before a fixed date."><MonthYear key={String(e.done)} label={e.done ? 'Passed' : 'Expected result'} value={e.on} onChange={(on) => setE((x) => ({ ...x, on }))} /></Field>
          {course.level !== 'prof' ? <Field label="Marks" hint={e.done ? 'Total for the whole course.' : 'Your marks so far.'}><Marks label="Marks in per cent" value={e.pct} onChange={(pct) => setE((x) => ({ ...x, pct }))} /></Field> : null}
        </>
      ) : null}
      {needsSubject && course ? <Text style={T.small}>Choose {course.level === 'iti' ? 'your trade' : 'a subject'} to save this course.</Text> : null}
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Button label="Save course" disabled={!course || needsSubject} onPress={() => onSave({ id: value?.id ?? String(Date.now()), level: course!.level, course: course!.id, subjects: e.subjects ?? [], pct: e.pct, done: e.done !== false, on: e.on })} />
        <Button quiet label="Cancel" onPress={onCancel} />
        {onRemove ? <Button quiet label="Remove" onPress={onRemove} /> : null}
      </View>
    </View>
  );
}

function Work({ value, onChange }: { value?: Experience[]; onChange: (x?: Experience[]) => void }) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<string>();
  const [years, setYears] = useState<number>();
  const name = (k: string) => EXPERIENCE_KINDS.find(([id]) => id === k)?.[1] ?? k;
  return (
    <View style={{ gap: 10 }}>
      {value?.map((x, i) => (
        <View key={i} style={s.item}>
          <Text style={[T.body, { flex: 1 }]}>{name(x.kind)}, {x.years} year{x.years === 1 ? '' : 's'}</Text>
          <Pressable onPress={() => onChange(value.filter((_, k) => k !== i))} accessibilityRole="button" accessibilityLabel={`Remove ${name(x.kind)}`} hitSlop={10}><Icon name="x" size={18} /></Pressable>
        </View>
      ))}
      {adding ? (
        <View style={s.card}>
          <Field label="What kind of work?"><Choice options={EXPERIENCE_KINDS} value={kind} onChange={setKind} /></Field>
          <Field label="For how many years?" hint="Count work after your qualification. Write 0.5 for six months."><Num label="Years of work" unit="years" max={50} onChange={setYears} /></Field>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Save work" disabled={!kind || !years} onPress={() => { onChange([...(value ?? []), { kind: kind!, years: years! }]); setAdding(false); setKind(undefined); setYears(undefined); }} />
            <Button quiet label="Cancel" onPress={() => setAdding(false)} />
          </View>
        </View>
      ) : (
        <View style={s.wrap}>
          {value?.length ? null : <Chip label="No work experience" on={!!value} onPress={() => onChange(value ? undefined : [])} />}
          <Button quiet icon="plus" label="Add work" onPress={() => setAdding(true)} />
        </View>
      )}
    </View>
  );
}

const START: Profile = { citizen: 'indian', pwbd: false, exServiceman: false, employer: 'none' };

/** What still keeps the app from suggesting anything. */
function lacking(p: Profile): string[] {
  const out: string[] = [];
  if (!p.dob) out.push('date of birth');
  if (!p.gender) out.push('gender');
  if (!p.category) out.push('category');
  if (!p.class10) out.push('Class 10');
  else if (p.class10 === 'passed' && !p.class12) out.push('Class 12');
  return out;
}

export function ProfileForm({ profile, focus, onSave, onDelete }: { profile?: Profile; focus?: string; onSave: (p: Profile) => void; onDelete: () => void }) {
  const { top } = useSafeAreaInsets();
  const [p, setP] = useState<Profile>(profile ?? START);
  const set = (x: Partial<Profile>) => setP((old) => ({ ...old, ...x }));
  const [d, setD] = useState(profile?.dob ? String(Number(profile.dob.slice(8))) : '');
  const [m, setM] = useState(profile?.dob ? String(Number(profile.dob.slice(5, 7))) : '');
  const [y, setY] = useState(profile?.dob?.slice(0, 4) ?? '');
  const [editing, setEditing] = useState<string>();
  const [sure, setSure] = useState(false);
  const month = useRef<ComponentRef<typeof TextInput>>(null);
  const year = useRef<ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const places = useRef<Record<string, number>>({});
  const today = toDay(new Date());
  const birth = (dd: string, mm: string, yy: string) => set({ dob: makeDob(dd, mm, yy, today) });
  const full = d && m && y.length === 4;
  const lack = lacking(p);
  const place = (key: string) => (ev: { nativeEvent: { layout: { y: number } } }) => { places.current[key] = ev.nativeEvent.layout.y; };

  useEffect(() => {
    const part = focus && PART[focus];
    if (!part) return;
    const t = setTimeout(() => scroll.current?.scrollTo({ y: places.current[part] ?? 0, animated: false }), 250);
    return () => clearTimeout(t);
  }, [focus]);

  // Nothing after Class 12 is an answer too, so the list is empty and not missing.
  const save = () => onSave({ ...p, education: p.education ?? [], subjects12: p.class12 === 'passed' || p.class12 === 'studying' ? p.subjects12 : undefined });
  // Android's back button leaves the form the same way as the arrow at the top: with everything saved.
  const leave = useRef(save);
  leave.current = save;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { leave.current(); return true; });
    return () => sub.remove();
  }, []);
  // Closing the course editor makes the page much shorter, so the view goes back to the list it belongs to.
  const close = () => { setEditing(undefined); scroll.current?.scrollTo({ y: places.current.education ?? 0, animated: false }); };
  const put = (e: Education) => {
    const old = p.education ?? [];
    set({ education: old.some((x) => x.id === e.id) ? old.map((x) => (x.id === e.id ? e : x)) : [...old, e] });
    close();
  };

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={{ flex: 1, backgroundColor: C.inland }}>
      <View style={s.bar}>
        <Pressable onPress={save} accessibilityRole="button" accessibilityLabel="Save and go back" style={s.round}><Icon name="arrow-left" /></Pressable>
        <Text style={[T.head, { flex: 1 }]} accessibilityRole="header">Your details</Text>
      </View>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
        <Text style={[T.body, { padding: 18 }]}>The app compares these with the rules of each post. They stay on this phone and are never sent anywhere. The first three parts are enough to start.</Text>

        <View style={s.part} onLayout={place('about')}>
          <Text style={T.head} accessibilityRole="header">About you</Text>
          <Field label="Date of birth" hint="As written on your Class 10 certificate.">
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TextInput value={d} onChangeText={(t) => { setD(t); birth(t, m, y); if (t.length === 2) month.current?.focus(); }} placeholder="Day" placeholderTextColor={C.soft} keyboardType="number-pad" maxLength={2} style={[s.input, { width: 76 }]} accessibilityLabel="Day of birth" />
              <TextInput ref={month} value={m} onChangeText={(t) => { setM(t); birth(d, t, y); if (t.length === 2) year.current?.focus(); }} placeholder="Month" placeholderTextColor={C.soft} keyboardType="number-pad" maxLength={2} style={[s.input, { width: 90 }]} accessibilityLabel="Month of birth, as a number" />
              <TextInput ref={year} value={y} onChangeText={(t) => { setY(t); birth(d, m, t); }} placeholder="Year" placeholderTextColor={C.soft} keyboardType="number-pad" maxLength={4} style={[s.input, { width: 100 }]} accessibilityLabel="Year of birth" />
            </View>
            {full && !p.dob ? <Text style={[T.small, { color: C.red }]}>This date is not possible. Write it as day, month and year, for example 5, 11 and 2002.</Text> : null}
          </Field>
          <Field label="Gender"><Choice options={GENDERS} value={p.gender} onChange={(gender) => set({ gender })} /></Field>
          <Field label="Category" hint="It decides age limits, marks and reserved posts."><Choice options={CATEGORIES} value={p.category} onChange={(category) => set({ category })} /></Field>
          <Field label="Do you have a disability of 40% or more?" hint="Benchmark disability with a certificate (PwBD)."><Choice options={YES_NO} value={flag(p.pwbd)} onChange={(v) => set({ pwbd: v === 'yes' })} /></Field>
          <Field label="Marital status"><Choice options={MARITAL} value={p.marital} onChange={(marital) => set({ marital })} /></Field>
          <Field label="Nationality"><Choice options={[['indian', 'Indian citizen'], ['other', 'Other']]} value={p.citizen} onChange={(citizen) => set({ citizen })} /></Field>
          <Field label="Home state" hint="State posts and some age limits depend on it.">
            <Fold value={p.state ?? ''} placeholder="Choose your state">{(close) => <Choice options={STATES.map((x) => [x, x] as const)} value={p.state as (typeof STATES)[number]} onChange={(state) => { set({ state }); close(); }} />}</Fold>
          </Field>
          <Field label="Languages you read, write and speak">
            <Fold value={p.languages?.join(', ') ?? ''} placeholder="Choose languages">{() => <Choice options={LANGUAGES.map((x) => [x, x] as const)} value={(p.languages ?? []) as (typeof LANGUAGES)[number][]} onChange={(x) => set({ languages: p.languages?.includes(x) ? p.languages.filter((l) => l !== x) : [...(p.languages ?? []), x] })} />}</Fold>
          </Field>
        </View>

        <View style={s.part} onLayout={place('school')}>
          <Text style={T.head} accessibilityRole="header">School</Text>
          <Field label="Class 10"><Choice options={[['passed', 'Passed'], ['studying', 'Studying'], ['no', 'Not passed']]} value={p.class10} onChange={(class10) => set({ class10, ...(class10 === 'passed' ? {} : { class12: undefined }) })} /></Field>
          {p.class10 === 'passed' ? (
            <>
              <Field label="Was Punjabi one of your Class 10 subjects?" hint="Punjab government posts need this."><Choice options={YES_NO} value={flag(p.punjabi10)} onChange={(v) => set({ punjabi10: v === 'yes' })} /></Field>
              <Field label="Class 12"><Choice options={[['passed', 'Passed'], ['studying', 'Studying'], ['no', 'Not done']]} value={p.class12} onChange={(class12) => set({ class12 })} /></Field>
            </>
          ) : null}
          {p.class12 === 'passed' || p.class12 === 'studying' ? (
            <>
              <Field label="Class 12 subjects"><Choice options={SUBJECTS_12} value={p.subjects12 ?? []} onChange={(x) => set({ subjects12: p.subjects12?.includes(x) ? p.subjects12.filter((q) => q !== x) : [...(p.subjects12 ?? []), x] })} /></Field>
              {p.class12 === 'studying' ? <Field label="When is the result expected?"><MonthYear label="Class 12 result" value={p.on12} onChange={(on12) => set({ on12 })} /></Field> : null}
              <Field label="Class 12 marks"><Marks label="Class 12 marks in per cent" value={p.pct12} onChange={(pct12) => set({ pct12 })} /></Field>
              {p.subjects12?.includes('maths') ? <Field label="Maths marks in Class 12" hint="One SSC post needs 60% here."><Marks label="Class 12 maths marks in per cent" value={p.maths12} onChange={(maths12) => set({ maths12 })} /></Field> : null}
            </>
          ) : null}
        </View>

        <View style={s.part} onLayout={place('education')}>
          <Text style={T.head} accessibilityRole="header">After school</Text>
          <Text style={T.small}>Add every ITI, diploma, degree and higher course, including the one you are doing now.</Text>
          <View style={{ gap: 10, paddingTop: 12 }}>
            {(p.education ?? []).map((e) => (editing === e.id ? (
              <Course key={e.id} value={e} onSave={put} onCancel={close} onRemove={() => { set({ education: p.education?.filter((x) => x.id !== e.id) }); close(); }} />
            ) : (
              <Pressable key={e.id} onPress={() => setEditing(e.id)} accessibilityRole="button" accessibilityLabel={`Edit ${educationName(e)}`} style={s.item}>
                <View style={{ flex: 1 }}>
                  <Text style={T.body}>{educationName(e)}</Text>
                  <Text style={T.small}>{[e.done ? 'Passed' : 'Still studying', e.on && `${e.done ? '' : 'result '}${e.on.slice(5)}/${e.on.slice(0, 4)}`, e.pct !== undefined && `${e.pct}%`].filter(Boolean).join(', ')}</Text>
                </View>
                <Icon name="edit-2" size={18} color={C.stamp} />
              </Pressable>
            )))}
            {editing === 'new' ? <Course onSave={put} onCancel={close} /> : <Button quiet icon="plus" label="Add a course" onPress={() => setEditing('new')} />}
          </View>
        </View>

        <View style={s.part} onLayout={place('work')}>
          <Text style={T.head} accessibilityRole="header">Work</Text>
          <Field label="Work experience"><Work value={p.experience} onChange={(experience) => set({ experience })} /></Field>
          <Field label="Do you work in government now?" hint="Serving employees get a higher age limit in some exams."><Choice options={EMPLOYERS} value={p.employer} onChange={(employer) => set({ employer })} /></Field>
          {p.employer && p.employer !== 'none' ? <Field label="For how many years?"><Num label="Years in government service" value={p.employerYears} unit="years" max={45} onChange={(employerYears) => set({ employerYears })} /></Field> : null}
          <Field label="Have you served in the Army, Navy or Air Force?"><Choice options={YES_NO} value={flag(p.exServiceman)} onChange={(v) => set({ exServiceman: v === 'yes' })} /></Field>
          {p.exServiceman ? <Field label="Years of military service"><Num label="Years of military service" value={p.serviceYears} unit="years" max={40} onChange={(serviceYears) => set({ serviceYears })} /></Field> : null}
        </View>

        <View style={s.part} onLayout={place('skills')}>
          <Text style={T.head} accessibilityRole="header">Skills and tests</Text>
          <Field label="Have you studied computers?" hint="A certificate, or a subject at school or college."><Choice options={YES_NO} value={flag(p.computer)} onChange={(v) => set({ computer: v === 'yes' })} /></Field>
          <Field label="Do you have a valid GATE score?"><Choice options={YES_NO} value={flag(p.gate)} onChange={(v) => set({ gate: v === 'yes' })} /></Field>
          <Field label="Have you cleared NET or a similar research test?"><Choice options={YES_NO} value={flag(p.net)} onChange={(v) => set({ net: v === 'yes' })} /></Field>
          <Field label="English typing speed"><Num label="English typing, words a minute" value={p.typingEn} unit="words a minute" max={150} onChange={(typingEn) => set({ typingEn })} /></Field>
          <Field label="Hindi typing speed"><Num label="Hindi typing, words a minute" value={p.typingHi} unit="words a minute" max={150} onChange={(typingHi) => set({ typingHi })} /></Field>
          <Field label="Shorthand speed" hint="For stenographer posts. Write 0 if you do not know shorthand."><Num label="Shorthand, words a minute" value={p.steno} unit="words a minute" max={200} onChange={(steno) => set({ steno })} /></Field>
          <Field label="Driving licence"><Choice options={LICENCES} value={p.licence} onChange={(licence) => set({ licence })} /></Field>
        </View>

        <View style={s.part} onLayout={place('body')}>
          <Text style={T.head} accessibilityRole="header">Height and eyesight</Text>
          <Text style={T.small}>Police, armed forces and railway posts check these.</Text>
          <Field label="Height"><Num label="Height in centimetres" value={p.height} unit="cm" max={230} onChange={(height) => set({ height })} /></Field>
          {p.gender === 'female' ? null : <Field label="Chest, not expanded"><Num label="Chest in centimetres" value={p.chest} unit="cm" max={150} onChange={(chest) => set({ chest })} /></Field>}
          <Field label="Weight"><Num label="Weight in kilograms" value={p.weight} unit="kg" max={250} onChange={(weight) => set({ weight })} /></Field>
          <Field label="Eyesight"><Choice options={EYES} value={p.eyes} onChange={(eyes) => set({ eyes })} /></Field>
        </View>

        <View style={s.part}>
          <Text style={T.head} accessibilityRole="header">Attempts used</Text>
          <Field label="UPSC Civil Services prelims" hint="Write 0 if you have never sat for it."><Num label="Civil Services attempts used" value={p.attemptsCse} unit="times" max={30} onChange={(attemptsCse) => set({ attemptsCse })} /></Field>
          <Field label="RBI Grade B, first phase"><Num label="RBI Grade B attempts used" value={p.attemptsRbi} unit="times" max={30} onChange={(attemptsRbi) => set({ attemptsRbi })} /></Field>
        </View>

        {profile ? (
          <View style={s.part}>
            {sure ? (
              <View style={{ gap: 10 }}>
                <Text style={T.body}>Delete all your details from this phone? This cannot be undone.</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}><Button label="Delete details" onPress={onDelete} /><Button quiet label="Keep them" onPress={() => setSure(false)} /></View>
              </View>
            ) : <Button quiet icon="trash-2" label="Delete my details" onPress={() => setSure(true)} />}
          </View>
        ) : null}
      </ScrollView>
      <View style={s.foot}>
        {lack.length ? <Text style={T.small}>Still needed: {lack.join(', ')}.</Text> : null}
        <Button label={isReady({ ...p, education: p.education ?? [] }) ? 'Show my posts' : 'Save'} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, backgroundColor: C.sheet, borderBottomWidth: 1, borderBottomColor: C.rule },
  round: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  part: { backgroundColor: C.sheet, paddingHorizontal: 18, paddingVertical: 18, marginBottom: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  input: { borderWidth: 1.5, borderColor: C.soft, borderRadius: 8, paddingHorizontal: 14, minHeight: 50, fontFamily: F.body, fontSize: 16, color: C.ink },
  fold: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: C.soft, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, minHeight: 50 },
  card: { borderWidth: 1.5, borderColor: C.stamp, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, gap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: C.rule, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, minHeight: 52 },
  foot: { backgroundColor: C.sheet, borderTopWidth: 1, borderTopColor: C.rule, paddingHorizontal: 18, paddingVertical: 12, gap: 8 },
});
