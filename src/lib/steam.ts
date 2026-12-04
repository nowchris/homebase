/*
  how i'd build this: the two steam endpoints the played and wished stats
  use, in one place. the key and my steam id live in the cloudflare
  secrets store; a secrets store binding hands them over with .get(), so
  they're never in the code or the repo.
*/
const API = 'https://api.steampowered.com';
const TIMEOUT_MS = 10_000;

export interface OwnedGame {
  appid: number;
  name: string;
  playtime_forever: number; // minutes
}

export async function steamCredentials(env: Env) {
  const [key, steamid] = await Promise.all([env.STEAM_API_KEY.get(), env.STEAM_ID64.get()]);
  return { key, steamid };
}

export async function getOwnedGames(env: Env): Promise<OwnedGame[]> {
  const { key, steamid } = await steamCredentials(env);
  const url = `${API}/IPlayerService/GetOwnedGames/v1/?key=${key}&steamid=${steamid}&include_appinfo=1&include_played_free_games=1`;
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`steam owned games answered ${res.status}`);
  const json = (await res.json()) as { response: { games?: OwnedGame[] } };
  return json.response.games ?? [];
}

export interface WishlistItem {
  appid: number;
  date_added: number; // unix seconds
}

export async function getWishlist(env: Env): Promise<WishlistItem[]> {
  const { key, steamid } = await steamCredentials(env);
  const url = `${API}/IWishlistService/GetWishlist/v1/?key=${key}&steamid=${steamid}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`steam wishlist answered ${res.status}`);
  const json = (await res.json()) as { response: { items?: WishlistItem[] } };
  return json.response.items ?? [];
}

// the store's name for a game; one request per game, so only call it for new ones
export async function getAppName(appid: number): Promise<string | null> {
  const res = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=basic`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as Record<string, { success: boolean; data?: { name: string } }>;
  return json[appid]?.data?.name ?? null;
}

// steam's wide banner art for a game, the same url pattern the store uses
export const headerImage = (appid: number) => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`;
