import { daysUntil, findDates, fromDay } from './dates.ts';
import type { Age, EduOption, Need, Post } from './fit.ts';
import { absolute, clean, links } from './html.ts';
import { courseById, subjectName, type Category } from './profile.ts';

/**
 * Reads age, education, experience and the last date out of the text of a notice that nobody has read by hand.
 * It is a careful guess: results from here are always shown as "check the notice", next to the notice's own words.
 */
export interface ReadPost extends Post { quotes: { age?: string; education?: string; experience?: string } }
export interface NoticeFacts { opens?: string; last?: string; /** True when the notice had no clear layout, so its posts could not be told apart. */ loose: boolean; posts: ReadPost[] }

/** The English part of each line, with tidy spaces. Many notices repeat everything in Hindi, sometimes on the same line. */
export function tidy(text: string): string[] {
  return text.split(/\r?\n/)
    .map((l) => l.replace(/[\u200b-\u200f\ufeff\ufffd\u25cc]/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\p{Script=Latin}\p{Script=Common}]+/gu, ' ').replace(/\s+/g, ' ').trim())
    .filter((l) => ((l.match(/[A-Za-z]{2,}/g)?.length ?? 0) > 1 || /\d.*years/i.test(l) || (/^[^a-z]+$/.test(l) && /[A-Z]{3}/.test(l))) && !/^page \d+ of \d+$/i.test(l));
}

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15 };
const NUM = '(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen)';
const num = (s: string) => WORDS[s.toLowerCase()] ?? Number(s);
const short = (s: string, n = 260) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')} …` : s);

/** Upper and lower age in a passage about age. */
export function readAge(text: string): Age | undefined {
  const t = text.replace(/\s+/g, ' ');
  const on = t.match(/as on[^\d]{0,30}(\d{1,2}(?:st|nd|rd|th)?[\s./-]*(?:\d{1,2}|[A-Za-z]{3,9})[\s.,/-]*\d{4})/i);
  const day = on ? findDates(on[1])[0] : undefined;
  return ages(t.replace(/\(?\s*as on[^\d]{0,30}\d{1,2}(?:st|nd|rd|th)?[\s./-]*(?:\d{1,2}|[A-Za-z]{3,9})[\s.,/-]*\d{4}\s*\)?/gi, ' '), day);
}

function ages(t: string, day?: string): Age | undefined {
  const ok = (n: number) => n >= 16 && n <= 70;
  // One limit for each category: "35 years for UR/EWS, 40 years for SC", or "For SC/ST Category - 35 years".
  const by: Partial<Record<Category, number>> = {};
  const put = (names: string, years: number) => {
    for (const c of ['UR', 'EWS', 'OBC', 'SC', 'ST'] as Category[]) if (new RegExp(`\\b${c === 'UR' ? '(?:UR|Unreserved)' : c}\\b`, 'i').test(names) && ok(years)) by[c] ??= years;
  };
  for (const m of t.matchAll(/for ([A-Z/ ()]{2,40}?) category\s*(?:is|-|:)?\s*(\d{2}) ?years/gi)) put(m[1], +m[2]);
  if (!Object.keys(by).length) for (const m of t.matchAll(/(\d{2}) ?years? for ((?:UR|EWS|OBC|SC|ST|Unreserved|and|,|\/|&|\s)+)/gi)) put(m[2], +m[1]);
  if (by.UR || by.EWS) return { by, on: day, relax: 'advt' };
  const range = t.match(/min(?:imum)?\.?\s*(?:age)?\s*:?\s*(\d{2})\s*(?:years?)?[^\d]{0,25}max(?:imum)?\.?\s*(?:age)?\s*:?\s*(\d{2})/i)
    ?? t.match(/\b(\d{2})\s*(?:years?)?\s*(?:to|-|and)\s*(\d{2})\s*(?:years|yrs)/i);
  if (range && ok(+range[1]) && ok(+range[2]) && +range[1] < +range[2]) {
    // Several posts in one table can have different limits. The widest are kept, so nobody is ruled out wrongly.
    const all = [...t.matchAll(/\b(\d{2})\s*(?:years?)?\s*(?:to|-|and)\s*(\d{2})\s*(?:years|yrs)/gi)].filter((m) => ok(+m[1]) && ok(+m[2]) && +m[1] < +m[2]);
    return { min: Math.min(+range[1], ...all.map((m) => +m[1])), max: Math.max(+range[2], ...all.map((m) => +m[2])), on: day, relax: 'plain' };
  }
  const tops: number[] = [];
  for (const re of [/(?:max(?:imum)?|upper)\s*(?:age)?\s*(?:limit)?[^\d]{0,40}?(\d{2})\s*(?:years|yrs)/gi, /(?:not exceed(?:ing)?|should not be more than|below|up ?to)\s*(\d{2})\s*(?:years|yrs)(?! (?:of )?(?:experience|service))/gi, /age(?: limit)?\s*(?:[:(-]|is)[^\d]{0,30}(\d{2})\s*(?:years|yrs)/gi, /\b(\d{2})\s*years?\s*\(?max/gi, /age\s*-\s*(\d{2})\s*years/gi]) {
    for (const m of t.matchAll(re)) if (ok(+m[1]) && +m[1] >= 21) tops.push(+m[1]);
  }
  return tops.length ? { max: Math.max(...tops), on: day, relax: 'plain' } : undefined;
}

/** Words used in notices, and the subjects they stand for in a person's details. */
const SUBJECT_WORDS: [RegExp, string[]][] = [
  [/psycholog/i, ['psychology']], [/econom/i, ['economics', 'agrieco']], [/statistic/i, ['stats']], [/mathemat|\bmaths\b/i, ['maths']], [/\bphysics/i, ['physics', 'physicsengg']], [/chemistry/i, ['chemistry']],
  [/zoolog/i, ['zoology']], [/botan/i, ['botany']], [/life science|bio-?technolog|microbiolog|biochem|bioscience/i, ['lifesci', 'biotech', 'botany', 'zoology']], [/geolog/i, ['geology', 'geotech']], [/geophysic/i, ['geophysics']],
  [/geograph/i, ['geography']], [/remote sensing|geo-? ?informatic|\bGIS\b|geospatial/i, ['remote']], [/atmospheric|meteorolog|earth system/i, ['atmos']], [/environment/i, ['envsci', 'envengg']],
  [/computer|software|\bMCA\b|\bBCA\b/i, ['cse', 'csc', 'it']], [/information technology|\bI\.?T\.?\b(?! is)/, ['it', 'cse', 'csc']], [/data science|artificial intelligence|machine learning|\bAI\b/, ['ai']], [/cyber|information security/i, ['infosec']],
  [/electronic|telecom|communication engineering/i, ['ece', 'electronics', 'eee']], [/electrical/i, ['elec', 'eee']], [/mechanical/i, ['mech']], [/\bcivil\b/i, ['civil']], [/chemical eng|chemical tech/i, ['chemeng']], [/instrumentation/i, ['instr']],
  [/metallurg|materials (?:science|eng)/i, ['metal']], [/aerospace|aeronautic|avionic/i, ['aero']], [/production|industrial eng/i, ['prod']], [/automobile/i, ['auto']], [/mining/i, ['mining']],
  [/veterinary/i, ['vet', 'animal']], [/animal husbandry/i, ['animal', 'vet']], [/agricultural engineering/i, ['agrieng']], [/agricultur|agronom|soil science/i, ['agri', 'soil', 'horti']], [/horticultur/i, ['horti']], [/forestr/i, ['forestry']], [/fisher/i, ['fisheries']], [/dairy/i, ['dairy', 'foodtech']], [/food (?:science|tech)/i, ['foodtech', 'foodsci']],
  [/\blaw\b|ll\.? ?b|legal/i, ['law']], [/m\.? ?b\.? ?b\.? ?s|medicine|medical|physiology/i, ['medicine']], [/dental|\bBDS\b/i, ['dental']], [/nursing/i, ['nursing']], [/pharm/i, ['pharmacy']], [/radiograph|x-? ?ray|radiolog/i, ['radiography']],
  [/\bhindi\b/i, ['hindi']], [/\benglish\b/i, ['english']], [/punjabi/i, ['punjabi']], [/sanskrit/i, ['sanskrit']], [/history/i, ['history']], [/political science/i, ['polsci']], [/sociolog/i, ['sociology']], [/social work/i, ['socialwork']], [/public administration/i, ['pubad']],
  [/library/i, ['library']], [/journalis|mass comm/i, ['journalism']], [/fine arts?/i, ['finearts']], [/commerce|accountancy|accounting/i, ['commerce', 'finance']], [/\bfinance|banking/i, ['finance', 'commerce']], [/marketing/i, ['marketing']],
  [/human resource|personnel|industrial relation|\bHR\b|labour/i, ['hr']], [/business analytics/i, ['analytics']], [/architect/i, ['architecture']], [/\beducation\b(?=.*\bB\.?Ed)|\bB\.? ?Ed\b/i, ['education']],
];
const LEVEL_WORDS: [EduOption['level'], RegExp][] = [
  ['phd', /\bph\.? ?d\b|doctorate/i],
  ['pg', /master'?s?\b|post-? ?graduat|\bM\.? ?Sc\b|\bM\.? ?A\b\.?(?= |,|\/|$)|\bM\.? ?Tech|\bM\.? ?E\b\.?(?= |,|\/|$)|\bMBA\b|\bPGDB?M\b|\bMCA\b|\bM\.? ?Com\b|\bLL\.? ?M|\bM\.? ?D\b(?= |\()|\bMSW\b/i],
  ['degree', /bachelor|\bgraduat(?:e|ion|es)\b|\bdegree\b|\bB\.? ?E\b\.?(?= |,|\/|$|-)|\bB\.? ?Tech|\bB\.? ?Sc\b|\bB\.? ?A\b\.?(?= |,|\/|$)|\bB\.? ?Com\b|\bBCA\b|\bBBA\b|\bMBBS\b|\bLL\.? ?B|\bB\.? ?V\.? ?Sc|veterinary qualification/i],
  ['diploma', /\bdiploma\b/i],
  ['iti', /\bI\.?T\.?I\.?\b|\bNTC\b|\bNAC\b|\bNCVT\b/],
  ['xii', /\b12th\b|\bXII\b|10 ?\+ ?2|higher secondary|intermediate/i],
  ['x', /\b10th\b|matric|\bSSLC\b|\bSSC pass|\bpass in SSC/i],
];

/** Degrees named by their short form. "Bachelor's degree" and "graduate" are open to every course. */
const COURSE_WORDS: [EduOption['level'], RegExp, string[]][] = [
  ['degree', /\bB\.? ?E\b|\bB\.? ?Tech/i, ['btech']], ['degree', /\bB\.? ?Sc\b/i, ['bsc', 'bscagri', 'bscnursing']], ['degree', /\bB\.? ?Com\b/i, ['bcom']], ['degree', /\bBCA\b/i, ['bca']], ['degree', /\bBBA\b|\bBMS\b/i, ['bba']], ['degree', /\bB\.? ?A\b/, ['ba']],
  ['degree', /\bMBBS\b/i, ['mbbs']], ['degree', /\bBDS\b/i, ['bds']], ['degree', /\bLL\.? ?B/i, ['llb']], ['degree', /\bB\.? ?V\.? ?Sc|veterinary qualification/i, ['bvsc']], ['degree', /\bB\.? ?Ed\b/i, ['bed']], ['degree', /\bB\.? ?Pharm/i, ['bpharm']],
  ['pg', /\bM\.? ?E\b|\bM\.? ?Tech/i, ['mtech']], ['pg', /\bM\.? ?Sc\b/i, ['msc', 'mscagri']], ['pg', /\bM\.? ?Com\b/i, ['mcom']], ['pg', /\bMCA\b/i, ['mca']], ['pg', /\bMBA\b|\bPGDB?M\b/i, ['mba']], ['pg', /\bM\.? ?A\b/, ['ma']], ['pg', /\bLL\.? ?M/i, ['llm']], ['pg', /\bM\.? ?D\b/, ['md']],
];
const OPEN: Partial<Record<EduOption['level'], RegExp>> = { degree: /bachelor|graduat|\bdegree\b/i, pg: /master'?s?\b|post-? ?graduat/i };

/** Turns a passage on qualifications into the options it allows. */
export function readEducation(text: string): EduOption[] {
  const options: EduOption[] = [];
  const parts = text.replace(/\s+/g, ' ').split(/\b(?:OR|Or)\b|(?<=[a-z)])\s*;\s*|\bor (?=(?:an? )?(?:post-? ?graduat|master|bachelor|graduat|diploma|MBA|MCA|M\.|B\.|CA\b))/);
  for (const raw of parts) {
    const part = raw.replace(/^[\s:•*().,ivx-]+/i, '').trim();
    // "Master's degree" is not also a bachelor's degree.
    const rest = part.replace(/(?:master'?s?|post-? ?graduate?)['’]?s? (?:degree|diploma)|equivalent (?:degree|qualification)s?|(?:the )?degree level/gi, ' ');
    const found = LEVEL_WORDS.filter(([l, re]) => re.test(l === 'pg' || l === 'phd' ? part : rest)).map(([l]) => l);
    if (!found.length) continue;
    // "Diploma after SSLC" and "M.Sc after graduation" name the lower step too, and the highest one is what is asked for.
    // A long sentence with "or" in it usually offers each of them.
    const levels = part.length > 200 && / or /i.test(part) ? found : [found[0]];
    const subjects = [...new Set(SUBJECT_WORDS.filter(([re]) => re.test(part)).flatMap(([, ids]) => ids))];
    const any = /\bany (?:discipline|subject|stream|field|branch|other|degree)|in any\b|any recogni[sz]ed/i.test(part) || !subjects.length;
    const pct = part.match(/(\d{2})(?:\.\d+)?\s*(?:%|per ?cent)/i);
    for (const level of levels) {
      if (options.some((o) => o.level === level && !o.in && !o.course)) continue;
      const named = OPEN[level]?.test(level === 'degree' ? rest : part) ? [] : COURSE_WORDS.filter(([l, re]) => l === level && re.test(part)).flatMap(([, , ids]) => ids);
      options.push({ level, ...(named.length ? { course: named } : {}), ...(any || level === 'x' || level === 'iti' ? {} : { in: subjects }), ...(pct && +pct[1] >= 40 && +pct[1] <= 75 ? { min: +pct[1] } : {}), say: short(part, 170).replace(/[.;,:]+$/, '') });
    }
  }
  return options;
}

function readExperience(text: string): { years: number; quote: string } | undefined {
  const t = text.replace(/\s+/g, ' ');
  const m = t.match(new RegExp(`[^.;•]{0,80}\\b${NUM}\\+?\\s*(?:\\(\\w+\\)\\s*)?\\+?\\s*years?'?(?! of age)[^.;•]{0,140}`, 'i')) ?? t.match(/[^.;•]{0,40}experience \((\d{1,2})\+? ?years\)[^.;•]{0,140}/i);
  if (!m || !/experience|service|practi/i.test(m[0])) return undefined;
  const years = num(m[1]);
  // The passage can start in the middle of a word.
  const quote = m.index && /\S/.test(t[m.index - 1]) ? m[0].replace(/^\S+\s+/, '') : m[0];
  return years > 0 && years <= 30 ? { years, quote: short(quote.replace(/^[^A-Za-z0-9(]+/, '').trim()) } : undefined;
}

/** "PROCESS ANALYST" reads better as "Process Analyst". Short forms in brackets stay as they are. */
const calm = (s: string) => (s !== s.toUpperCase() ? s : s.toLowerCase().replace(/(^|[\s(/&-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Of|And|In|For|The|On)\b/g, (w, _x, at) => (at ? w.toLowerCase() : w)).replace(/\b(Dgm|Agm|Gm|It|Hr|Sbi|Ca|Capf)\b/g, (w) => w.toUpperCase()));

function post(name: string, age: string | undefined, education: string, experience: string): ReadPost {
  const a = age ? readAge(age) : undefined;
  const any = readEducation(education);
  const exp = readExperience(experience);
  const needs: Need[] = exp ? [{ is: 'anyexp', years: exp.years, text: `The notice asks for: ${exp.quote}` }] : [];
  return {
    name: short(calm(name.replace(/\s+/g, ' ').replace(/[\s:.,-]+$/, '')), 120),
    ...(a ? { age: a } : {}), ...(any.length ? { edu: { any } } : {}), ...(needs.length ? { needs } : {}),
    quotes: { ...(age ? { age: short(age) } : {}), ...(education ? { education: short(education, 420) } : {}), ...(exp ? { experience: exp.quote } : {}) },
  };
}

/** UPSC direct recruitment: numbered vacancies, each with AGE and ESSENTIAL QUALIFICATIONS headings. */
function readUpsc(lines: string[]): ReadPost[] {
  const starts = lines.flatMap((l, i) => (/^\d+\.\s*\(?Vacancy No/i.test(l) ? [i] : []));
  return starts.flatMap((from, k) => {
    const part = lines.slice(from, starts[k + 1] ?? lines.length);
    const at = (re: RegExp, after = 0) => { const i = part.findIndex((l, n) => n >= after && re.test(l)); return i < 0 ? undefined : i; };
    const reserve = at(/^RESERVATION POSITION/i) ?? 4;
    const head = part.slice(0, reserve).join(' ');
    const name = head.match(/for (?:the )?posts? of (.+?)\.?$/i)?.[1] ?? head;
    const age = at(/^AGE\b/i);
    const essential = at(/^ESSENTIAL QUALIFICATION/i, age);
    if (age === undefined || essential === undefined) return [];
    const end = at(/^(DESIRABLE|NOTE|DUTIES|OTHER DETAILS)/i, essential) ?? essential + 25;
    const body = part.slice(essential + 1, end);
    const exp = body.findIndex((l) => /^\(?[A-Z]?\)?\s*EXPERIENCE\b/i.test(l));
    const education = (exp < 0 ? body : body.slice(0, exp)).join(' ').replace(/^\(?[A-Z]?\)?\s*EDUCATIONAL:?\s*/i, '');
    return [post(name, part.slice(age + 1, essential).join(' '), education, exp < 0 ? '' : body.slice(exp).join(' ').replace(/^\(?[A-Z]?\)?\s*EXPERIENCE:?\s*/i, ''))];
  });
}

/** SBI adverts open with a summary: POST, Age, Education, Experience for each post. */
function readSummary(lines: string[]): ReadPost[] {
  const from = lines.findIndex((l) => /BRIEF SUMMARY/i.test(l));
  if (from < 0) return [];
  const stop = lines.findIndex((l, i) => i > from && /IMPORTANT INSTRUCTIONS|INSTRUCTIONS TO THE CANDIDATES|GUIDELINES FOR APPLYING|Detailed Advertisement and/i.test(l));
  const part = lines.slice(from, stop < 0 ? from + 80 : stop);
  const name = (l: string) => l.match(/\b(?:NAME OF )?POST\s*:\s*(.+)$/i)?.[1];
  const starts = part.flatMap((l, i) => (name(l) ? [i] : []));
  return starts.map((s, k) => {
    const own = part.slice(s, starts[k + 1] ?? part.length);
    const heads = { age: /^[^A-Za-z]*(?:\(?A\)\s*)?AGE\b/i, education: /^[^A-Za-z]*(?:\(?B\)\s*)?Education/i, experience: /^[^A-Za-z]*(?:\(?[BC]\)\s*)?(?:Post Qualification |Essential |Mandatory )*Experience/i };
    const of = (key: keyof typeof heads) => {
      const i = own.findIndex((l) => heads[key].test(l));
      if (i < 0) return '';
      let j = i + 1;
      while (j < own.length && !Object.entries(heads).some(([o, re]) => o !== key && re.test(own[j])) && !/^[^A-Za-z]*Preferred Certif/i.test(own[j])) j++;
      return own.slice(i, j).join(' ');
    };
    const education = of('education').replace(/^.*?Qualifications?\s*:?\s*/i, '');
    const title = name(own[0]) as string;
    const p = post(title.replace(/\(?\s*Cut-? ?off Date.*$/i, ''), of('age'), education, of('experience').replace(/^[^:]{0,60}:\s*/, ''));
    const cut = findDates(title.match(/Cut-? ?off Date.*$/i)?.[0] ?? '')[0];
    if (p.age && cut) p.age.on ??= cut;
    return p;
  });
}

const QUALIFIED = /\b(?:essential|minimum|educational|required) qualification|bachelor|master'?s? degree|\bdegree in\b|\bdiploma in\b|\bB\.? ?E\.? ?\/|\bB\.? ?Tech|\bM\.? ?Tech|\bM\.? ?Sc\b|\bMBBS\b|SSLC|\bITI\b|graduat(?:e|ion) in|post-? ?graduat/i;
const LEVEL_NAME: Record<EduOption['level'], string> = { x: 'Class 10', xii: 'Class 12', iti: 'ITI', diploma: 'a diploma', degree: 'a degree', pg: 'a master’s degree', phd: 'a Ph.D', prof: 'a professional qualification' };

/** A qualification in plain words, for notices whose own lines are too broken to quote. */
function describe(o: EduOption): string {
  // "M.Sc" already covers the agriculture and nursing kinds that it can also mean.
  const ids = (o.course ?? []).filter((c) => !/^[bm]sc./.test(c));
  const courses = [...new Set(ids.map((c) => courseById(c)?.name).filter(Boolean))].slice(0, 3).join(' or ');
  const subjects = ids.length && ids.every((c) => !courseById(c)?.subjects) ? '' : [...new Set((o.in ?? []).map(subjectName).filter(Boolean))].slice(0, 4).join(', ');
  return `${courses || LEVEL_NAME[o.level]}${subjects ? ` in ${subjects}` : ''}${o.min ? ` with ${o.min}%` : ''}`;
}

/** A line that reads as English, and not as the scraps of a table. */
const readable = (l: string) => l.length > 14 && (l.match(/[A-Za-z ]/g)?.length ?? 0) / l.length > 0.82;

const NOT_RULES = /certificate|mark ?sheet|upload|scan|relax|weightage|screening|written test|tie-? ?break|tracking|foreign univers|equivalen(?:t|ce) certificate|conversion|CGPA\/percentage/i;

/** Any other notice: one entry that covers all its posts, with the widest limits found. */
function readPlain(lines: string[]): ReadPost[] {
  const about = lines.flatMap((l, i) => (/\bage\b/i.test(l) && !/average|percentage|\bpage\b/i.test(l) && /\d{2}\s*(?:years|yrs)|as on/i.test(`${l} ${lines[i + 1] ?? ''}`) ? [`${l} ${lines.slice(i + 1, i + (/limit/i.test(l) ? 5 : 2)).join(' ')}`] : []));
  const age = about.filter((a) => readAge(a) && !/relax(?:ation|ed|able)? (?:of|in|up ?to)|renewal|retire/i.test(a.slice(0, 60))).slice(0, 8).join(' | ');
  const quals = lines.slice(0, 420).filter((l) => QUALIFIED.test(l) && !NOT_RULES.test(l)).slice(0, 14);
  const text = quals.join(' OR ');
  if (!age && !quals.length) return [];
  const p = post('All posts in this notice', age || undefined, text, '');
  const seen = new Map((p.edu?.any ?? []).map((o) => [describe(o), { ...o, say: describe(o) }]));
  const words = [...new Set(quals.filter(readable).map((l) => l.replace(/[\s:;,]+$/, '')))];
  return [{ ...p, ...(seen.size ? { edu: { any: [...seen.values()] } } : {}), quotes: { ...(age ? { age: short(age.replace(/^[^A-Za-z]+/, ''), 300) } : {}), ...(words.length ? { education: short(words.join('; '), 420) } : {}) } }];
}

/** The application window printed in the notice. Dates far from the day it was posted are something else. */
export function readWindow(lines: string[], posted?: string): { opens?: string; last?: string } {
  const near = (d: string) => !posted || (daysUntil(d, fromDay(posted)) >= 0 && daysUntil(d, fromDay(posted)) <= 150);
  const found: string[] = [];
  let opens: string | undefined;
  for (let i = 0; i < Math.min(lines.length, 700) && found.length < 3; i++) {
    const l = lines[i];
    const span = `${l} ${lines[i + 1] ?? ''}`;
    const window = span.match(/from\b.{0,40}?\d{4}.{0,30}?\b(?:to|and close on|till|until)\b.{0,40}?\d{4}/i);
    if (window && /regist|appl|open|online/i.test(l)) {
      const d = findDates(window[0]).filter(near);
      if (d.length >= 2) { opens ??= d[0]; found.push(d[1]); continue; }
    }
    const due = l.match(/closing date|last date|crucial date for eligibility|closes? on/i);
    if (due && !/fee|print|instal/i.test(l.slice(due.index))) {
      // The date after the words, or on the next two lines. Tables sometimes print it just before them.
      const d = findDates([l.slice(due.index), lines[i + 1] ?? '', lines[i + 2] ?? ''].join(' ')).filter(near);
      if (d.length) found.push(d[0]);
    } else if (/walk-? ?in/i.test(l)) {
      const d = findDates(lines.slice(i, i + 6).join(' ')).filter(near);
      if (d.length) found.push(d[d.length - 1]);
    }
  }
  return { opens, last: found.sort().reverse()[0] };
}

export function readNotice(text: string, posted?: string): NoticeFacts {
  const lines = tidy(text);
  const upsc = readUpsc(lines);
  const posts = upsc.length ? upsc : readSummary(lines);
  const window = readWindow(lines, posted);
  const all = posts.length ? posts : readPlain(lines);
  // Many notices give the closing date only as the day on which age is counted.
  const counted = all.find((p) => p.age?.on)?.age?.on;
  if (!window.last && counted && posted && counted > posted && daysUntil(counted, fromDay(posted)) <= 90) window.last = counted;
  // Notices count age on the closing date unless they name another one.
  for (const p of all) if (p.age && !p.age.on && window.last) p.age.on = window.last;
  return { ...window, loose: !posts.length, posts: all.map((p) => (p.age && !p.age.on ? { ...p, age: { ...p.age, on: posted } } : p)).filter((p) => p.age || p.edu || p.needs) };
}

/** An IBPS registration page: "Commencement of online registration of application 24/12/2026 ... Closure of registration of application 09/01/2027". */
export function readRegistration(page: string): { title?: string; opens?: string; last?: string } {
  const at = page.search(/Important Events/i);
  const head = (at > 0 ? page.slice(0, at) : '').trim();
  // The page prints its title twice.
  const half = head.slice(0, Math.ceil(head.length / 2)).trim();
  const title = half && head === `${half} ${half}` ? half : head;
  const day = (re: RegExp) => findDates(page.match(re)?.[1] ?? '')[0];
  return { title: title.length > 8 ? short(title, 200) : undefined, opens: day(/Commencement of on-?line registration[^\d]{0,40}([\d/.-]+)/i), last: day(/Closure of registration[^\d]{0,40}([\d/.-]+)/i) };
}

export const isPdf = (url: string) => /\.pdf(\/|\?|#|$)/i.test(url);

/** The notice's PDF, when the listing links to a page about the job and not to the file. */
export function findPdf(html: string, page: string): string | undefined {
  const all = links(clean(html)).filter((l) => isPdf(l.href) && !/hindi/i.test(l.href + l.label));
  const named = all.find((l) => /advert|notif|bilingual/i.test(`${l.label} ${l.href}`) && !/extension|circular|corrigend|format|annexure|bio-?data/i.test(l.label));
  const first = named?.href ?? html.match(/[^"'\s\\<>()]*\/[^"'\s\\<>()]*Notif[^"'\s\\<>()]*Engl[^"'\s\\<>()]*\.pdf/i)?.[0];
  return first ? absolute(first, page) : undefined;
}
