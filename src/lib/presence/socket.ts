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
import { live } from '../live.svelte';
import { gameFrom, type Activity } from './game';
import { DISCORD_USER_ID, RETRY_FIRST_MS, RETRY_MAX_MS, SOCKET_URL } from './knobs';

// what lanyard sends: op 1 carries the heartbeat interval, op 0 the presence
interface Message {
  op: number;
  t?: string;
  d?: { heartbeat_interval?: number; activities?: Activity[] };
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
      const msg = JSON.parse(e.data as string) as Message;
      if (msg.op === 1 && msg.d?.heartbeat_interval) {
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
