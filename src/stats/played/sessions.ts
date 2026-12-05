/*
  how i'd build this: every other minute, ask lanyard what i'm playing and
  compare it with the open session in D1:

    playing, nothing open        → open a session (start = discord's own
                                   start time), post "started"
    playing the same game        → note that it was still seen
    playing something else       → close the old one, open the new one
    not playing, something open  → close it, post "stopped"

  if the check goes quiet for a while (lanyard down) and the game is gone
  when it comes back, the session ends where it was last seen, so an
  outage doesn't turn into a 9-hour session. if the game is still running,
  the session just carries on. when a
  session closes, this month's played summary is redone, so the hours show
  up on the site right away instead of overnight.

  from scratch: a polling loop and a two-state machine (playing / not),
  with the state kept in a table instead of in memory, because a worker
  forgets everything between runs.
*/
import type { Collector } from '../../collectors';
import { discordTime, postToChannel } from '../../discord/post';
import { monthKey } from '../../lib/months';
import { gameFrom, type Activity, type Game } from '../../lib/presence/game';
import { DISCORD_USER_ID } from '../../lib/presence/knobs';
import { resummarizePlayed } from './collector';
import { PLAYING_CHANNEL_ID, SESSION_EVERY_MINUTES, STALE_AFTER_MINUTES } from './knobs';

interface Session {
  id: number;
  game: string;
  started_at: string;
  last_seen_at: string;
}

const minutesBetween = (from: string, to: string) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 60_000));

const duration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} hr${m ? ` ${m} min` : ''}` : `${Math.max(1, m)} min`;
};

async function whatAmIPlaying(): Promise<Game | null> {
  const res = await fetch(`https://api.lanyard.rest/v1/users/${DISCORD_USER_ID}`, { signal: AbortSignal.timeout(5000) });
  const body = (await res.json()) as { success: boolean; data?: { activities: Activity[] } };
  // an error here throws, and the session is left alone until the next check
  if (!res.ok || !body.success || !body.data) throw new Error(`lanyard answered ${res.status}`);
  return gameFrom(body.data.activities);
}

export const sessions: Collector = {
  name: 'sessions',
  quiet: true, // runs 720 times a day: only log runs that changed something
  due: (now) => now.getUTCMinutes() % SESSION_EVERY_MINUTES === 0,

  async run(env, now) {
    const db = env.DB;
    const nowIso = now.toISOString();
    const game = await whatAmIPlaying();
    const open = await db
      .prepare('SELECT id, game, started_at, last_seen_at FROM play_sessions WHERE ended_at IS NULL ORDER BY id DESC LIMIT 1')
      .first<Session>();
    let changes = 0;

    const close = async (session: Session, at: string) => {
      await db.prepare('UPDATE play_sessions SET ended_at = ? WHERE id = ?').bind(at, session.id).run();
      const played = minutesBetween(session.started_at, at);
      await postToChannel(
        env,
        PLAYING_CHANNEL_ID,
        `⏹️ Stopped **${session.game}** · ${discordTime(at)} · ${duration(played)}`
      );
      changes++;
    };

    // still the same game: keep the session going, even after an outage
    if (game && open?.game === game.name) {
      await db.prepare('UPDATE play_sessions SET last_seen_at = ? WHERE id = ?').bind(nowIso, open.id).run();
      return 0;
    }

    // a new game's start time doubles as the old one's end, when discord gives one
    const startedAt = game?.startedAt && game.startedAt <= now.getTime() ? new Date(game.startedAt).toISOString() : nowIso;

    if (open) {
      // if we lost track of it (lanyard down for a while), all we know is
      // when it was last seen, so it ends there rather than stretching to now
      const stale = minutesBetween(open.last_seen_at, nowIso) > STALE_AFTER_MINUTES;
      const end = stale ? open.last_seen_at : game ? startedAt : nowIso;
      await close(open, end < open.started_at ? open.started_at : end);
    }

    if (game) {
      await db
        .prepare('INSERT INTO play_sessions (game, details, image, started_at, last_seen_at) VALUES (?, ?, ?, ?, ?)')
        .bind(game.name, game.details, game.image, startedAt, nowIso)
        .run();
      await postToChannel(env, PLAYING_CHANNEL_ID, `🎮 Started **${game.name}** · ${discordTime(startedAt)}`);
      changes++;
    }

    // a session ended: put its hours on the site now rather than overnight
    if (open) {
      const update = await resummarizePlayed(db, monthKey(now));
      if (update) await update.run();
    }
    return changes;
  },
};
