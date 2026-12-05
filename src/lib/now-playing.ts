/*
  how i'd build this: two services describe a song in two different shapes,
  so each gets a small function that turns its shape into ours. the route
  and the card only ever see `Track`, and swapping a source later means
  writing one more of these, nothing else.

  from scratch: open each api in the browser, copy one response, and write
  down the few fields you need. that's what these types are, the rest of
  each response is ignored on purpose.
*/

export interface Track {
  name: string;
  artists: string[];
  album: string;
  image: string | null;
  url: string | null;
}

export type NowPlaying =
  | { status: 'playing'; track: Track; source: 'statsfm' | 'lanyard' }
  // pool: the last few songs, so the intro can mention one at random
  | { status: 'recent'; track: Track; endedAt: string; source: 'statsfm'; pool?: { track: Track; endedAt: string }[] }
  | { status: 'unavailable' };

/* stats.fm: only the fields we read */
interface StatsfmTrack {
  name: string;
  artists: { name: string }[];
  albums: { name: string; image: string | null }[];
  externalIds?: { spotify?: string[] };
}

export interface StatsfmCurrent {
  item: { isPlaying?: boolean; track: StatsfmTrack } | null;
}

export interface StatsfmRecent {
  items: { endTime: string; track: StatsfmTrack }[];
}

/* lanyard: spotify activity from discord presence */
export interface LanyardPresence {
  success: boolean;
  data?: {
    listening_to_spotify: boolean;
    spotify: {
      song: string;
      artist: string;
      album: string;
      album_art_url: string | null;
      track_id: string | null;
    } | null;
  };
}

const spotifyUrl = (id?: string | null) => (id ? `https://open.spotify.com/track/${id}` : null);

export function fromStatsfm(track: StatsfmTrack): Track {
  const album = track.albums[0];
  return {
    name: track.name,
    artists: track.artists.map((a) => a.name),
    album: album?.name ?? '',
    image: album?.image ?? null,
    url: spotifyUrl(track.externalIds?.spotify?.[0]),
  };
}

export function fromLanyard(spotify: NonNullable<NonNullable<LanyardPresence['data']>['spotify']>): Track {
  return {
    name: spotify.song,
    // lanyard joins multiple artists with "; "
    artists: spotify.artist.split('; '),
    album: spotify.album,
    image: spotify.album_art_url,
    url: spotifyUrl(spotify.track_id),
  };
}
