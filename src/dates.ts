/** All dates are handled as plain local calendar days: "YYYY-MM-DD". */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';

function make(y: number, m: number, d: number): string | undefined {
  if (y < 100) y += 2000;
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1) return undefined;
  if (d > new Date(y, m, 0).getDate()) return undefined;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Every date found in the text, in reading order. Numeric dates are read day first. */
export function findDates(text: string): string[] {
  const hits: { at: number; day?: string }[] = [];
  const scan = (re: RegExp, f: (m: RegExpMatchArray) => string | undefined) => {
    for (const m of text.matchAll(re)) hits.push({ at: m.index ?? 0, day: f(m) });
  };
  const mon = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;
  scan(/\b(\d{4})-(\d{2})-(\d{2})(?!\d)/g, (m) => make(+m[1], +m[2], +m[3]));
  scan(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/g, (m) => make(+m[3], +m[2], +m[1]));
  scan(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+${MON}[\\s,.-]+(\\d{4}|\\d{2})\\b`, 'gi'), (m) => make(+m[3], mon(m[2]), +m[1]));
  scan(new RegExp(`\\b${MON}\\.?\\s+(\\d{1,2}),?\\s+(\\d{4})\\b`, 'gi'), (m) => make(+m[3], mon(m[1]), +m[2]));
  return hits.sort((a, b) => a.at - b.at).flatMap((h) => (h.day ? [h.day] : []));
}

export const findDate = (text: string): string | undefined => findDates(text)[0];

export function toDay(d: Date): string {
  return make(d.getFullYear(), d.getMonth() + 1, d.getDate()) as string;
}

export function fromDay(day: string, hour = 0): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour);
}

export function daysUntil(day: string, now = new Date()): number {
  return Math.round((fromDay(day).getTime() - fromDay(toDay(now)).getTime()) / 86400000);
}

export function dayParts(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  const name = MONTHS[m - 1];
  return { d: String(d), mon: name[0].toUpperCase() + name.slice(1), y: String(y) };
}

export function longDay(day: string): string {
  const p = dayParts(day);
  return `${p.d} ${p.mon} ${p.y}`;
}

/** "28 Dec 2026, 3:05 am" on this phone's clock. */
export function moment(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  return `${longDay(toDay(d))}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

export function deadlineText(day: string, now = new Date()): string {
  const n = daysUntil(day, now);
  if (n < 0) return `Closed ${longDay(day)}`;
  if (n === 0) return 'Last day today';
  if (n === 1) return 'Closes tomorrow';
  return `${n} days left`;
}
