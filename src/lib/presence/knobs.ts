/*
  the knobs for the live "playing now" marker.
*/

// my discord user id; lanyard watches it because i'm in the lanyard server
export const DISCORD_USER_ID = '364436773486723072';

// lanyard's answer for that id: once over REST, or live over its socket
export const LANYARD_URL = `https://api.lanyard.rest/v1/users/${DISCORD_USER_ID}`;
export const SOCKET_URL = 'wss://api.lanyard.rest/socket';

// after a dropped connection, wait this long before trying again, doubling
// each time up to the cap, so a lanyard outage doesn't turn into a retry storm
export const RETRY_FIRST_MS = 2_000;
export const RETRY_MAX_MS = 60_000;

// apps discord reports as "playing" that aren't games
export const IGNORE = ['Visual Studio Code', 'Spotify', 'Crunchyroll'];

// games that run inside another game's client: discord reports the client's
// name and puts the real game in the details line, so the card swaps them.
// { client, game }: when the details mention `game`, show `game` as the title.
export const INSIDE = [{ client: 'League of Legends', game: 'Teamfight Tactics' }];
