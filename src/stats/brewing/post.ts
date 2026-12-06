/*
  how i'd build this: a #brewing post is the bean, the roaster and the
  origin, in that order. any of these work:

    Guji Natural / Onyx Coffee Lab / Ethiopia
    Guji Natural, Onyx Coffee Lab, Ethiopia

    Guji Natural
    Onyx Coffee Lab
    Ethiopia

    bean: Guji Natural
    roaster: Onyx
    origin: Ethiopia

  labels win when they're there; otherwise it goes by order. only the bean
  is required, and a chatty message (a question, a long sentence) is
  ignored so i can still talk in the channel.

  from scratch: split on lines or separators, then match labels.
*/
export interface BrewPost {
  bean: string;
  roaster: string | null;
  origin: string | null;
}

const LABELS = { bean: /^(bean|coffee)\s*:/i, roaster: /^roaster\s*:/i, origin: /^(origin|from)\s*:/i };

export function readBrewPost(text: string): BrewPost | null {
  const lines = text.trim().split(/\n+/).map((l) => l.trim()).filter(Boolean);
  // one line: split it on / , · | or a spaced dash
  const parts = (lines.length === 1 ? lines[0].split(/\s*(?:\/|,|·|\||\s[-–—]\s)\s*/) : lines).filter(Boolean);
  // chatter, not a bag: too many parts, or a part that reads like a sentence
  const chatty = (part: string) => part.length > 50 || /[?!]|\.\s/.test(part);
  if (!parts.length || parts.length > 4 || parts.some(chatty)) return null;

  const found: Partial<Record<keyof BrewPost, string>> = {};
  const loose: string[] = [];
  for (const part of parts) {
    const label = (Object.keys(LABELS) as (keyof BrewPost)[]).find((k) => LABELS[k].test(part));
    if (label) found[label] = part.replace(LABELS[label], '').trim();
    else loose.push(part);
  }
  // unlabelled parts fill the empty slots in order: bean, roaster, origin
  for (const key of ['bean', 'roaster', 'origin'] as const) {
    if (!found[key] && loose.length) found[key] = loose.shift();
  }
  if (!found.bean) return null;
  return { bean: found.bean, roaster: found.roaster ?? null, origin: found.origin ?? null };
}
