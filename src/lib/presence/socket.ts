/*
  how i'd build this: lanyard already watches my discord status, and
  besides its REST api it offers a websocket that pushes every change. so
  instead of asking "what am i playing?" on a timer, the page opens one
  connection while someone's looking and lanyard tells it the moment a
  game starts or stops. nothing polls, and nothing runs when nobody's on
  the page (the socket closes when the tab is hidden).

  the protocol is four small messages:
    lanyard → op 1 "hello", with how often to send a heartbeat
    page    → op 2 "initialize", with which user to watch
    page    → op 3 heartbeat, every heartbeat_interval ms, or lanyard hangs up
    lanyard → op 0 events: INIT_STATE (now) and PRESENCE_UPDATE (changes)

  from scratch this is the whole thing: the browser's built-in WebSocket,
  JSON messages, a setInterval for the heartbeat and a setTimeout to
  reconnect. no library.
*/
import { live, type Game } from '../live.svelte';
import { DISCORD_USER_ID, IGNORE, INSIDE, RETRY_FIRST_MS, RETRY_MAX_MS, SOCKET_URL } from './knobs';

// the slice of a discord activity this uses: https://discord.com/developers/docs/topics/gateway-events#activity-object
interface Activity {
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

// exported so it can be tested on its own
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

export function watchPresence(): () => void {
  let ws: WebSocket | null = null;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let wait = RETRY_FIRST_MS;
  let stopped = false;

  const open = () => {
    if (stopped || ws) return;
    ws = new WebSocket(SOCKET_URL);

    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data as string) as { op: number; t?: string; d?: any };
      if (msg.op === 1) {
        heartbeat = setInterval(() => ws?.send(JSON.stringify({ op: 3 })), msg.d.heartbeat_interval);
        ws?.send(JSON.stringify({ op: 2, d: { subscribe_to_id: DISCORD_USER_ID } }));
      } else if (msg.op === 0 && (msg.t === 'INIT_STATE' || msg.t === 'PRESENCE_UPDATE')) {
        wait = RETRY_FIRST_MS; // a working connection resets the backoff
        const next = gameFrom(msg.d?.activities);
        // a game that just stopped becomes "was seen playing … just now"
        if (live.game && !next) live.ended = { name: live.game.name, at: new Date().toISOString(), image: live.game.image, url: null };
        live.game = next;
      }
    };

    ws.onclose = () => {
      clearInterval(heartbeat);
      ws = null;
      if (stopped || document.visibilityState !== 'visible') return;
      retry = setTimeout(open, wait);
      wait = Math.min(wait * 2, RETRY_MAX_MS);
    };
  };

  const shut = () => {
    clearTimeout(retry);
    ws?.close();
  };

  // only while the tab is showing: a background tab doesn't need live updates
  const onVisible = () => (document.visibilityState === 'visible' ? open() : shut());
  document.addEventListener('visibilitychange', onVisible);
  open();

  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', onVisible);
    shut();
  };
}
