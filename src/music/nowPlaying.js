// "What David is listening to", with no server and no visitor login.
//
// ListenBrainz (free, no API key): sign up at listenbrainz.org, connect Spotify under
// Settings → Connect services, then set VITE_LISTENBRAINZ_USER in .env.
// Last.fm also works (needs Pro for an API key now): VITE_LASTFM_USER + VITE_LASTFM_KEY.
//
// For the sound, Apple's public music search gives a 30-second preview of the song. It comes
// with open CORS headers, so the dancer can hear it and lock onto the beat.

const LB = import.meta.env.VITE_LISTENBRAINZ_USER || 'dehypechief';
const USER = import.meta.env.VITE_LASTFM_USER || '';
const KEY = import.meta.env.VITE_LASTFM_KEY || '';
export const OWNER = import.meta.env.VITE_LASTFM_NAME || 'David';

// dev only: ?np=Artist|Title fakes a now-playing song, to try the card without a Last.fm key
const FAKE = import.meta.env.DEV ? new URLSearchParams(location.search).get('np') : null;

export const nowPlayingOn = () => !!(LB || (USER && KEY) || FAKE);

const lbTrack = (l, live) => {
  const m = l?.track_metadata;
  const url = m?.additional_info?.origin_url || '';
  return m?.track_name ? { title: m.track_name, artist: m.artist_name || '', art: '', live, url: /open\.spotify\.com/.test(url) ? url : '' } : null;
};
async function listenBrainz() {
  const base = 'https://api.listenbrainz.org/1/user/' + encodeURIComponent(LB);
  const now = await fetch(base + '/playing-now').then((r) => r.json()).catch(() => null);
  const t = lbTrack(now?.payload?.listens?.[0], true);
  if (t) return t;
  const last = await fetch(base + '/listens?count=1').then((r) => r.json()).catch(() => null);
  return lbTrack(last?.payload?.listens?.[0], false);
}

// → { title, artist, art, live } or null
export async function nowPlaying() {
  if (FAKE) {
    const [artist, title] = FAKE.split('|');
    return { title: title || artist, artist: title ? artist : '', art: '', live: true };
  }
  if (LB) return listenBrainz();
  if (!USER || !KEY) return null;
  const q = new URLSearchParams({ method: 'user.getrecenttracks', user: USER, api_key: KEY, format: 'json', limit: '1' });
  const r = await fetch('https://ws.audioscrobbler.com/2.0/?' + q);
  if (!r.ok) return null;
  const t = (await r.json())?.recenttracks?.track?.[0];
  if (!t) return null;
  const art = (t.image || []).map((i) => i['#text']).filter(Boolean).pop() || '';
  return {
    title: t.name,
    artist: t.artist?.['#text'] || t.artist?.name || '',
    // Last.fm's placeholder star image means "no cover"
    art: /2a96cbd8b46e442fc41c2b86b821562f/.test(art) ? '' : art,
    live: t['@attr']?.nowplaying === 'true',
  };
}

// → { preview, art } from Apple's search (cached per song)
const cache = new Map();
export function findPreview(title, artist) {
  const k = artist + '|' + title;
  if (!cache.has(k)) {
    const q = new URLSearchParams({ term: `${artist} ${title}`, media: 'music', entity: 'song', limit: '5' });
    cache.set(k, fetch('https://itunes.apple.com/search?' + q)
      .then((r) => r.json())
      .then((j) => {
        const low = (s) => (s || '').toLowerCase();
        const list = j.results || [];
        const t = list.find((x) => low(x.trackName).includes(low(title).slice(0, 12))) || list[0];
        return t ? { preview: t.previewUrl || '', art: (t.artworkUrl100 || '').replace('100x100', '300x300') } : null;
      })
      .catch(() => null));
  }
  return cache.get(k);
}

export const spotifyLink = (title, artist, url) => url || 'https://open.spotify.com/search/' + encodeURIComponent(`${artist} ${title}`.trim());
