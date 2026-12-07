/*
  how i'd build this: one request to haiku with the week's facts, asking
  for a few short lines in my voice, one superlative each. the answer has
  to come back through a tool with one field, so it's always json and
  never chatty. then
  check.ts goes over it; if anything's off, haiku gets the problems and
  tries again (up to ATTEMPTS), and if it still can't, nothing is saved.

  from scratch: a fetch to the messages api, then validate, then retry.
*/
import { checkWrap } from './check';
import type { WeekFacts } from './facts';
import { ATTEMPTS, MAX_LENGTH, MAX_LINE, MODEL } from './knobs';

const SYSTEM = `You write "the week in superlatives" for Chris Snow's personal website, as Chris, in first person. It shows as a short stack of lines under his live status, each line like an award.
Don't list what happened. Characterize it: what the week felt like, its mood, its obsessions. Write two to four lines, each one short "I" or "my" statement (under ${MAX_LINE} characters), like:
- "My music mood was hyperpop."
- "I sank hours into asymmetrical horror."
- "I couldn't stop playing one song."
- "My coffee tasted like blueberries."
Back each line with a name or a number, so the joke stays grounded. Warm, a little playful, plain words, under ${MAX_LENGTH} characters in all. Each line covers one part of the week; lead with the biggest one.

Rules:
- Facts come only from the JSON. Never invent a name, a number or a comparison; compare only to last week, using the last_week numbers.
- Use top_genres and the game tags for the vibe. You may also describe a game's or artist's genre from what you generally know (unmarked), but never a number.
- Copy numbers exactly as the facts write them ("3 hr 10 min", "0:58", "6.5 hours").
- Mark every name or genre you take from the facts as [[kind|text]], copied exactly. Kinds: listened (songs, artists, music genres), watched (films), played (games, game tags), solved (Wordle, the Mini, Krillion), saved (YouTube channels), wished (wishlisted games), brewed (coffee and its notes).
- Write a film's rating as [[stars|4.5]] right after the film.
- No emoji, hashtags, quotes around titles or other formatting.
- Skip anything empty or null, and pick the three best angles; don't cover everything.

Example of the shape (not of the facts), one string per line:
My music mood was [[listened|hyperpop]], mostly [[listened|Charli xcx]] on repeat.
I sank 9.5 hours into asymmetrical horror with [[played|Dead by Daylight]].
My coffee tasted like [[brewed|blueberry]].`;

const TOOL = {
  name: 'week_in_superlatives',
  description: 'The finished lines for this week.',
  input_schema: {
    type: 'object',
    properties: {
      lines: {
        type: 'array',
        items: { type: 'string', description: 'One short statement with [[kind|name]] marks.' },
        minItems: 2,
        maxItems: 4,
      },
    },
    required: ['lines'],
  },
};

interface Reply {
  content: { type: string; id?: string; name?: string; input?: { lines?: unknown } }[];
}

export async function writeWrap(env: Env, facts: WeekFacts): Promise<string> {
  const key = await env.ANTHROPIC_API_KEY.get();
  const messages: { role: 'user' | 'assistant'; content: unknown }[] = [
    { role: 'user', content: `This week's facts, as JSON:\n${JSON.stringify(facts, null, 1)}` },
  ];
  let lastProblems: string[] = [];

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        system: SYSTEM,
        tools: [TOOL],
        tool_choice: { type: 'tool', name: TOOL.name },
        messages,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`anthropic answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const reply = (await res.json()) as Reply;
    const call = reply.content.find((c) => c.type === 'tool_use');
    // the lines are kept as one string, a line per row (check.ts splits them)
    const lines = Array.isArray(call?.input?.lines) ? call.input.lines.filter((l): l is string => typeof l === 'string') : [];
    const sentence = lines.map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean).join('\n');

    lastProblems = sentence ? checkWrap(sentence, facts) : ['The sentence was empty.'];
    if (!lastProblems.length) return sentence;

    // send the problems back and let it fix them
    messages.push(
      { role: 'assistant', content: reply.content },
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: call?.id ?? '',
            is_error: true,
            content: `That doesn't check out:\n- ${lastProblems.join('\n- ')}\nWrite it again.`,
          },
        ],
      }
    );
  }
  throw new Error(`no usable sentence after ${ATTEMPTS} tries: ${lastProblems.join(' ')}`);
}
