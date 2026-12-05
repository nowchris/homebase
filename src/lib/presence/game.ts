/*
  how i'd build this: turning discord's list of activities into "the game
  i'm in". shared by the page (lanyard's socket, socket.ts) and the worker
  (the every-other-minute session check), so both agree on what counts as
  a game and what it's called.
*/
import { IGNORE, INSIDE } from './knobs';

// the game i'm in right now
export interface Game {
  name: string;
  details: string | null;   // e.g. "In Game"
  startedAt: number | null; // ms since epoch, from discord
  image: string | null;
}

// the slice of a discord activity this uses: https://discord.com/developers/docs/topics/gateway-events#activity-object
export interface Activity {
  type: number; // 0 is "playing"
  name: string;
  details?: string;
  state?: string;
  application_id?: string;
  timestamps?: { start?: number };
  assets?: { large_image?: string };
}

// "mp:external/…" images are proxied by discord's media server; anything
// else is an asset the game uploaded to its discord application
function art(a: Activity): string | null {
  const image = a.assets?.large_image;
  if (image?.startsWith('mp:')) return `https://media.discordapp.net/${image.slice(3)}`;
  if (image && a.application_id) return `https://cdn.discordapp.com/app-assets/${a.application_id}/${image}.png`;
  return null;
}

export function gameFrom(activities: Activity[] = []): Game | null {
  const a = activities.find((x) => x.type === 0 && !IGNORE.includes(x.name));
  if (!a) return null;

  // tft shows up as "League of Legends" with "Teamfight Tactics" in the
  // details line: show the real game, and drop it from the details
  const inside = INSIDE.find((g) => a.name === g.client && a.details?.includes(g.game));
  const details = inside ? a.details?.replace(inside.game, '').replace(/^[\s:·(-]+|[\s)]+$/g, '') : a.details;

  return {
    name: inside?.game ?? a.name,
    details: [details, a.state].filter(Boolean).join(' · ') || null,
    startedAt: a.timestamps?.start ?? null,
    image: art(a),
  };
}

