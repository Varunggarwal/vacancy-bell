/** Small HTML helpers. React Native has no DOM, and these pages only need rows, items and links. */
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };

export function decode(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (all, n) => ENT[n.toLowerCase()] ?? all);
}

export function clean(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');
}

export function text(html: string): string {
  return decode(html.replace(/<[^>]+>/g, ' ')).replace(/[\s\u200b]+/g, ' ').trim();
}

/** Innermost <tag>…</tag> blocks: a row that wraps another table is skipped in favour of its inner rows. */
export function blocks(html: string, tag: string): string[] {
  const re = new RegExp(`<${tag}\\b[^>]*>((?:(?!<${tag}\\b)[\\s\\S])*?)</${tag}>`, 'gi');
  return [...html.matchAll(re)].map((m) => m[0]);
}

export interface Link { href: string; label: string }

export function links(html: string): Link[] {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].flatMap((m) => {
    const h = m[1].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const href = decode((h?.[1] ?? h?.[2] ?? h?.[3] ?? '').trim());
    return href && !/^(#|javascript:|mailto:|tel:)/i.test(href) ? [{ href, label: text(m[2]) }] : [];
  });
}

/** Resolves a link against its page. Written out because React Native's URL class is incomplete. */
export function absolute(href: string, page: string): string {
  const origin = page.match(/^https?:\/\/[^/]+/)?.[0] ?? '';
  let out: string;
  if (/^https?:\/\//i.test(href)) out = href;
  else if (href.startsWith('//')) out = `https:${href}`;
  else {
    const path = href.startsWith('/') ? href : page.slice(origin.length).replace(/[?#].*$/, '').replace(/[^/]*$/, '') + href;
    const [, bare, tail] = path.match(/^([^?#]*)(.*)$/) as RegExpMatchArray;
    const parts: string[] = [];
    for (const p of bare.split('/').slice(1)) {
      if (p === '..') parts.pop();
      else if (p !== '.') parts.push(p);
    }
    out = `${origin}/${parts.join('/')}${tail}`;
  }
  return out.replace(/ /g, '%20');
}
