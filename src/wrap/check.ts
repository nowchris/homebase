/*
  how i'd build this: haiku's lines are never trusted as-is. they come
  back one per row, with the named things marked, like

    My music mood was [[listened|hyperpop]].
    I gave [[watched|Hokum]] [[stars|4.5]].

  and this file turns that into pieces the intro can draw (a fact in its
  stat's color, stars, plain words), then checks it:

  - every marked name has to appear in the week's facts
  - every number has to appear in the facts too ("14", "3 hr 10 min")
  - stars have to match a film i actually rated that
  - two to four short lines, in my voice ("I…", "my…"), with no emoji

  anything that fails goes back to haiku with the reasons (write.ts),
  so a made-up stat can't reach the site.

  from scratch: a tiny parser for one kind of markup, plus a list of rules.
*/
import { MAX_LENGTH, MIN_LENGTH } from './knobs';
import type { WeekFacts } from './facts';

export const KINDS = ['listened', 'watched', 'played', 'solved', 'saved', 'wished', 'brewed'] as const;
export type Kind = (typeof KINDS)[number];

export type WrapPart = { text: string } | { fact: string; kind: Kind } | { stars: number };

const MARK = /\[\[(\w+)\|([^\]|]+)\]\]/g;

export function parseWrap(sentence: string): WrapPart[] {
  const parts: WrapPart[] = [];
  let last = 0;
  for (const m of sentence.matchAll(MARK)) {
    if (m.index! > last) parts.push({ text: sentence.slice(last, m.index) });
    const [, kind, value] = m;
    if (kind === 'stars') parts.push({ stars: Number(value) });
    else parts.push({ fact: value.trim(), kind: kind as Kind });
    last = m.index! + m[0].length;
  }
  if (last < sentence.length) parts.push({ text: sentence.slice(last) });
  return parts;
}

// a line per row
export const parseWrapLines = (sentence: string) => sentence.split('\n').filter((l) => l.trim()).map(parseWrap);

// how the sentence reads with the marks taken off (for length, and discord)
export const plainText = (parts: WrapPart[]) =>
  parts.map((p) => ('text' in p ? p.text : 'fact' in p ? p.fact : `${p.stars} stars`)).join('');

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'");

// returns what's wrong, or nothing when the sentence checks out
export function checkWrap(sentence: string, facts: WeekFacts): string[] {
  const problems: string[] = [];
  const known = norm(JSON.stringify(facts));
  const parts = parseWrap(sentence);
  const plain = plainText(parts);

  if (plain.length < MIN_LENGTH || plain.length > MAX_LENGTH)
    problems.push(`It's ${plain.length} characters; keep it between ${MIN_LENGTH} and ${MAX_LENGTH}.`);
  const lines = sentence.split('\n').filter((l) => l.trim());
  if (lines.length < 2 || lines.length > 4) problems.push(`Write two to four lines, not ${lines.length}.`);
  for (const line of lines) {
    const length = plainText(parseWrap(line)).length;
    if (length > 100) problems.push(`A line is ${length} characters; keep each under 90.`);
  }
  if (!/\bI\b|\bI’|\bI'|\bmy\b/i.test(plain)) problems.push('Write it in first person, with "I" or "my".');
  if (/\p{Extended_Pictographic}/u.test(sentence)) problems.push('No emoji.');
  if (/[*_#`]|\[\[|\]\]/.test(parts.filter((p) => 'text' in p).map((p) => (p as { text: string }).text).join('')))
    problems.push('Only use the [[kind|name]] marks, no other formatting, and close every mark.');

  const facts_ = parts.filter((p) => 'fact' in p) as { fact: string; kind: string }[];
  if (facts_.length < 2) problems.push('Mark at least two named things with [[kind|name]].');
  for (const f of facts_) {
    if (!(KINDS as readonly string[]).includes(f.kind)) problems.push(`"${f.kind}" isn't a kind; use one of ${KINDS.join(', ')}.`);
    if (!known.includes(norm(f.fact))) problems.push(`"${f.fact}" isn't in the facts.`);
  }

  for (const s of parts.filter((p) => 'stars' in p) as { stars: number }[]) {
    if (!facts.films.some((film) => film.stars === s.stars)) problems.push(`No film this week got ${s.stars} stars.`);
  }

  // every number has to come from the facts, written the way they write it
  // ("0:58" has to be 0:58, not 58)
  const NUMBER = /\d+(?:[.:]\d+)*/g;
  const numbers = new Set(known.match(NUMBER));
  for (const n of plain.replace(/\d+(\.\d+)? stars/g, '').match(NUMBER) ?? []) {
    if (!numbers.has(n)) problems.push(`The number ${n} isn't in the facts.`);
  }
  return problems;
}
