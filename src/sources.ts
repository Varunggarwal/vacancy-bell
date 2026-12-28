import { findDate, findDates } from './dates.ts';
import { absolute, blocks, clean, decode, links, text } from './html.ts';

export type Kind = 'vacancy' | 'update' | 'exam' | 'result';
export type Sector = 'UPSC' | 'SSC' | 'Railways' | 'Banking' | 'Science' | 'Punjab';

export interface Found {
  /** Stable within a source, so a changed last date is seen as an update and not as a new job. */
  key: string;
  title: string;
  url: string;
  /** The notice itself, when `url` is a form or a page about it. */
  pdf?: string;
  kind: Kind;
  ref?: string;
  posted?: string;
  opens?: string;
  lastDate?: string;
}

export interface Source {
  id: string;
  name: string;
  org: string;
  sector: Sector;
  /** Page a person can open to check the information. */
  page: string;
  /** Address the app reads, when it differs from the page. */
  feed?: string;
  /** Some feeds are legitimately empty between recruitments. */
  mayBeEmpty?: boolean;
  parse: (body: string) => Found[];
}

/** Sorts a notice by what it is. Results and exam notices mention "recruitment" too, so they go first. */
export function kindOf(title: string, fallback: Kind = 'update'): Kind {
  const t = title.toLowerCase();
  if (/admit card|call letter|hall ticket/.test(t)) return 'exam';
  if (/\bresults?\b|\bmerit\b|cut.?off|\bmarks\b|selection panel|select list|wait(ing)? ?list|shortlist|screened.in|selected candidates|list of candidates?\b|provisionally selected|no candidate|allotment announced|response sheet|answer key/.test(t)) return 'result';
  if (/intimation|exam(ination)? (date|schedule)|time slot|skill test|typing test|\bcbt\b|computer based (test|exam)|(document|identity) verification|scrutiny|(?<!walk.in.)interview schedule|schedule of interview|for (attending the )?interview|re.?schedul|re-?exam|postpone/.test(t)) return 'exam';
  if (/corrigend|addend|updated vacanc|extension|extended|clarification|withdr[ae]w|cancel|reduction|important notice|public notice regarding (?!recruitment)|wrongly/.test(t)) return 'update';
  if (/recruit|vacanc|\badvt\b|advertis|inviting|invited?\b|engagement|apprentice|fellowship|walk.in|filling up|apply online|online (registration|application)|\bcen\b/.test(t)) return 'vacancy';
  return fallback;
}

/** For pages that list openings only: there, "last date extended" is still a job to apply for. */
function openingKind(title: string): Kind {
  const kind = kindOf(title, 'vacancy');
  return kind === 'update' && !/withdr[ae]w|cancel/i.test(title) ? 'vacancy' : kind;
}

const cells = (row: string) => [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) => m[1]);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 160);

function unique(items: Found[]): Found[] {
  const seen = new Set<string>();
  return items.filter((i) => i.title.length > 5 && !seen.has(i.key) && seen.add(i.key));
}

function json(body: string): any {
  try {
    return JSON.parse(body);
  } catch {
    throw new Error('The site sent a page the app could not read');
  }
}

const UPSC = 'https://www.upsc.gov.in';

export const SOURCES: Source[] = [
  {
    id: 'upsc-exam', name: 'UPSC examinations', org: 'UPSC', sector: 'UPSC', page: `${UPSC}/active-examinations/`,
    parse: (body) =>
      unique(blocks(clean(body), 'tr').flatMap((row) => {
        const c = cells(row);
        const a = links(row)[0];
        if (!a || c.length < 4) return [];
        const url = absolute(a.href, `${UPSC}/active-examinations/`);
        const ref = text(c[1]);
        // "NA" in the last column means applications are not taken at this stage (a Main exam, for example).
        const lastDate = findDate(text(c[3]));
        return [{ key: url, title: text(c[0]), url, kind: lastDate ? 'vacancy' as const : 'exam' as const, ref: /\d/.test(ref) ? ref : undefined, lastDate }];
      })),
  },
  {
    id: 'upsc-advt', name: 'UPSC direct recruitment', org: 'UPSC', sector: 'UPSC', page: `${UPSC}/advertisements/`, mayBeEmpty: true,
    parse: (body) =>
      unique(blocks(clean(body), 'tr').flatMap((row) => {
        const c = cells(row).map(text);
        const no = c[0]?.match(/(\d+)\s*[-/]\s*(\d{4})/);
        if (!no) return [];
        const pdf = body.match(new RegExp(`[^"'\\s\\\\]*/uploads/[^"'\\s\\\\]*Advt-?No-0?${no[1]}-${no[2]}[^"'\\s\\\\]*\\.pdf`, 'i'))?.[0];
        return [{ key: `advt-${no[1]}-${no[2]}`, title: `Direct recruitment to various posts, Advertisement ${no[1]}/${no[2]}`, url: pdf ? absolute(pdf, UPSC + '/') : `${UPSC}/advertisements/`, kind: 'vacancy' as const, ref: `${no[1]}/${no[2]}`, posted: findDate(c[1] ?? '') }];
      })),
  },
  {
    id: 'ssc', name: 'SSC notice board', org: 'SSC', sector: 'SSC', page: 'https://ssc.gov.in/home/notice-board',
    feed: 'https://ssc.gov.in/api/general-website/portal/records?page=1&limit=10&contentType=notice-boards&key=createdAt&order=DESC&isAttachment=true&language=english&attributes=id,headline,examId,contentType,redirectUrl,startDate,endDate,language,createdAt',
    parse: (body) => {
      const data = json(body).data;
      if (!Array.isArray(data)) throw new Error('The site sent a page the app could not read');
      return unique(data.map((n: any) => {
        const title = text(decode(String(n.headline ?? '')));
        const file = String(n.attachments?.[0]?.path ?? '').replace(/\\/g, '/').match(/uploads\/.+\.pdf$/i)?.[0];
        const url = typeof n.redirectUrl === 'string' && /^https:/.test(n.redirectUrl) ? n.redirectUrl : file ? encodeURI(`https://ssc.gov.in/api/attachment/${file}`) : 'https://ssc.gov.in/home/notice-board';
        const opening = /^(notice of|notice for|notice\s*[-:–])|[-:–]\s*notice\.?$/i.test(title) && !/addend|corrigend/i.test(title);
        return { key: String(n.id), title, url, kind: opening ? 'vacancy' as const : kindOf(title), posted: findDate(String(n.createdAt ?? '')) };
      }));
    },
  },
  {
    id: 'rrb', name: 'Railway Recruitment Boards', org: 'RRB', sector: 'Railways', page: 'https://www.rrbapply.gov.in/',
    feed: 'https://api.recruitmentrrb.in/api/Advertisement/WhatsNew', mayBeEmpty: true,
    parse: (body) => {
      const list = json(body).result;
      if (!Array.isArray(list)) throw new Error('The site sent a page the app could not read');
      return unique(list.map((n: any) => {
        const title = text(String(n.description ?? ''));
        const ref = n.advertisementNumber ? String(n.advertisementNumber) : undefined;
        const url = typeof n.documentUrl === 'string' && /^https:/.test(n.documentUrl) ? n.documentUrl : 'https://www.rrbapply.gov.in/';
        const range = findDates(title);
        return { key: norm(`${ref ?? ''} ${title.replace(/\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/g, '')}`), title, url, ref, kind: kindOf(title, ref ? 'vacancy' : 'update'), posted: findDate(String(n.publishDate ?? '')), opens: range.length > 1 ? range[0] : undefined, lastDate: range.length > 1 ? range[range.length - 1] : undefined };
      }));
    },
  },
  {
    id: 'ibps', name: 'IBPS (public sector banks)', org: 'IBPS', sector: 'Banking', page: 'https://www.ibps.in/',
    parse: (body) => {
      const page = 'https://www.ibps.in/';
      const html = clean(body);
      // Recruitments IBPS runs for others, each with its own registration site.
      const openings = links(html).flatMap((a) => {
        const url = absolute(a.href, page).replace(/\/$/, '');
        if (!/^https:\/\/ibpsreg\.ibps\.in\/[^/]+/i.test(url)) return [];
        const title = a.label.replace(/\s*[-–(]*\s*Registration\s+From.*$/i, '').trim();
        return [{ key: url, title, url, kind: openingKind(title), opens: findDate(a.label) }];
      });
      // Notices about the common bank exams (CRP PO, Clerk, SO, RRB): a heading, a date and a line of text.
      const notices = html.split(/<div\b[^>]*class="[^"]*\bcustom-card\b[^"]*"[^>]*>/i).slice(1).flatMap((card) => {
        const [head, line] = links(card);
        const posted = findDate(text(card).match(/Posted on\s*(.{6,20})/i)?.[1] ?? '');
        if (!head || !posted) return [];
        const title = line?.label || head.label;
        const url = absolute(head.href, page);
        return [{ key: `${url} ${norm(title)}`, title, url, ref: head.label.slice(0, 60), kind: kindOf(title), posted }];
      });
      return unique([...openings, ...notices]);
    },
  },
  {
    id: 'sbi', name: 'State Bank of India', org: 'SBI', sector: 'Banking', page: 'https://sbi.bank.in/web/careers/current-openings',
    parse: (body) =>
      unique(clean(body).split(/<div\b[^>]*class="[^"]*\bcard\b[^"]*"[^>]*>/i).slice(1).flatMap((card) => {
        const t = text(card);
        const no = t.match(/ADVERTISEMENT\s+NO\.?\s*:?\s*([A-Z0-9/_-]+(?:\s*\/\s*[A-Z0-9-]+)*)/i);
        if (!no) return [];
        const title = t.slice(0, no.index).replace(/\s*\(\s*Apply Online[^)]*\)?\s*$/i, '').replace(/\(NEW\)/gi, '').trim();
        const last = t.match(/LAST DATE[^:]{0,30}:?\s*([0-9]{1,2}[-./][0-9]{1,2}[-./][0-9]{2,4})/i);
        const range = findDates(t.match(/\(\s*Apply Online[^)]*\)|APPLY ONLINE\s*\([^)]*\)/i)?.[0] ?? '');
        const all = links(card);
        const apply = all.find((a) => /apply/i.test(a.label));
        const advert = all.find((a) => /\.pdf(\/|\?|$)/i.test(a.href) && /english/i.test(a.label)) ?? all.find((a) => /\.pdf(\/|\?|$)/i.test(a.href) && /advert/i.test(a.label));
        const page = 'https://sbi.bank.in/web/careers/current-openings';
        const lastDate = (last && findDate(last[1])) || (range.length > 1 ? range[range.length - 1] : undefined);
        // Years of finished recruitments stay on this page. Only the ones still taking applications state a last date.
        const kind = openingKind(title) === 'vacancy' && !lastDate ? 'update' as const : openingKind(title);
        return [{ key: no[1].toLowerCase(), title, url: apply ? absolute(apply.href, page) : page, pdf: advert && absolute(advert.href, page), ref: no[1], kind, opens: range.length > 1 ? range[0] : undefined, lastDate }];
      })),
  },
  {
    id: 'rbi', name: 'Reserve Bank of India', org: 'RBI', sector: 'Banking', page: 'https://opportunities.rbi.org.in/Scripts/Vacancies.aspx',
    parse: (body) => {
      let posted: string | undefined;
      const page = 'https://opportunities.rbi.org.in/Scripts/Vacancies.aspx';
      return unique(blocks(clean(body), 'tr').flatMap((row) => {
        const a = links(row).find((l) => /bs_viewcontent\.aspx\?Id=/i.test(l.href));
        if (!a) {
          if (/tableheader/i.test(row)) posted = findDate(text(row)) ?? posted;
          return [];
        }
        const url = absolute(a.href, page);
        return [{ key: url.replace(/^.*\?/, ''), title: a.label, url, kind: openingKind(a.label), posted }];
      })).slice(0, 40);
    },
  },
  {
    id: 'isro', name: 'ISRO', org: 'ISRO', sector: 'Science', page: 'https://www.isro.gov.in/Careers.html',
    parse: (body) =>
      unique(blocks(clean(body), 'tr').flatMap((row) => {
        const a = links(row).find((l) => /recruit/i.test(l.href));
        if (!a) return [];
        const full = text(row).replace(/\s*Read More\s*$/i, '');
        const ref = full.match(/\b(?:Advt\.?|Advertisement)\s*No\.?\s*:?\s*(.+?),?\s+dated/i)?.[1];
        // Most titles open with the advertisement number and date. Those have their own fields, and in an alert they
        // would push the job itself out of sight.
        const title = full.replace(/^(Revised:\s*)?(?:Advt\.?|Advertisement)\s*No\.?.{3,60}?\bdated\s*:?\s*[\d./-]+[\s:,–-]*(?=.{12})/i, '$1');
        return [{ key: norm(full), title, url: absolute(a.href, 'https://www.isro.gov.in/Careers.html'), ref, kind: kindOf(full), posted: findDate(full.match(/dated\s*:?\s*(\S+)/i)?.[1] ?? '') }];
      })),
  },
  {
    id: 'barc', name: 'BARC', org: 'BARC', sector: 'Science', page: 'https://www.barc.gov.in/careers/recruitment.html', mayBeEmpty: true,
    parse: (body) =>
      unique(blocks(clean(body), 'tr').flatMap((row) => {
        const c = cells(row);
        const lastDate = findDate(text(c[2] ?? ''));
        if (c.length < 3 || !lastDate) return [];
        const title = text(c[1]).replace(/\s*Click Here to Apply Online.*$/i, '');
        const all = links(row);
        const a = all.find((l) => /\.pdf/i.test(l.href)) ?? all[0];
        const page = 'https://www.barc.gov.in/careers/recruitment.html';
        return [{ key: norm(title), title, url: a ? absolute(a.href, page) : page, ref: text(c[0]) || undefined, kind: 'vacancy' as const, lastDate }];
      })),
  },
  {
    id: 'punjab', name: 'Government of Punjab', org: 'Punjab Govt', sector: 'Punjab', page: 'https://punjab.gov.in/recruitments/', mayBeEmpty: true,
    parse: (body) =>
      unique(blocks(clean(body), 'li').flatMap((li) => {
        if (!/tender-title/i.test(li)) return [];
        const a = links(li)[0];
        if (!a) return [];
        const url = absolute(a.href, 'https://punjab.gov.in/recruitments/');
        const dates = findDates(text(li.replace(/<a\b[\s\S]*?<\/a>/gi, ' ')));
        return [{ key: url, title: a.label, url, kind: openingKind(a.label), lastDate: dates[dates.length - 1] }];
      })),
  },
  {
    id: 'ppsc', name: 'Punjab Public Service Commission', org: 'PPSC', sector: 'Punjab', page: 'https://ppsc.gov.in/',
    parse: (body) =>
      unique(blocks(clean(body), 'li').flatMap((li) => {
        const t = text(li);
        const up = t.match(/^(.*?)\s*uploaded on\s*([\d./-]+)/i);
        const a = links(li)[0];
        if (!up || !a || /quotation|tender/i.test(t)) return [];
        const url = absolute(a.href, 'https://ppsc.gov.in/');
        const title = up[1][0]?.toUpperCase() + up[1].slice(1);
        return [{ key: url, title, url, kind: kindOf(title), posted: findDate(up[2]) }];
      }).sort((x, y) => (y.posted ?? '').localeCompare(x.posted ?? ''))).slice(0, 40),
  },
];

export const SECTORS: Sector[] = ['UPSC', 'SSC', 'Railways', 'Banking', 'Science', 'Punjab'];
export const sourceById = (id: string) => SOURCES.find((s) => s.id === id);

export const request = (s: Source) => ({
  url: s.feed ?? s.page,
  // Without no-cache Android may reuse a stored copy of a rarely edited page for days, and miss a new post.
  headers: { Accept: s.feed ? 'application/json' : 'text/html', 'Cache-Control': 'no-cache', 'User-Agent': 'VacancyBell/1.0 (Android app)' },
});

/** Pages that ask a visitor to prove they are using a browser. The app does not try to pass these. */
const BROWSER_CHECK = /bobcmn|\/TSPD\/|_Incapsula_|cf-chl|challenge-platform|g-recaptcha|h-captcha|<title>\s*(Just a moment|Request Rejected|Access Denied)/i;

/** Known and not fixable from here, so it is explained in the list of sites but not raised as a problem. */
export const BROWSER_ONLY = 'This site answers only to web browsers, so the app cannot watch it';

/** Reads a source's response. An empty page where jobs are always listed counts as a failure, not "no jobs". */
export function read(source: Source, body: string): Found[] {
  if (body.length < 60000 && BROWSER_CHECK.test(body)) throw new Error(BROWSER_ONLY);
  const found = source.parse(body);
  if (!found.length && !source.mayBeEmpty) throw new Error('The page layout has changed');
  return found;
}
