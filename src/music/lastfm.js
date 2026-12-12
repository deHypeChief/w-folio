// "What David is listening to": Last.fm records what you play on Spotify (connect them once in
// Last.fm → Settings → Applications), and its public read-only API says what you are playing
// right now. No server and no visitor login.
//
// Setup: in .env set VITE_LASTFM_USER (your Last.fm username) and VITE_LASTFM_KEY
// (a free API key from https://www.last.fm/api/account/create – read-only, safe to ship).
//
// For the sound, Apple's public music search gives a 30-second preview of the song. It comes
// with open CORS headers, so the dancer can hear it and lock onto the beat.

const USER = import.meta.env.VITE_LASTFM_USER || '';
const KEY = import.meta.env.VITE_LASTFM_KEY || '';
export const OWNER = import.meta.env.VITE_LASTFM_NAME || 'David';

// dev only: ?np=Artist|Title fakes a now-playing song, to try the card without a Last.fm key
const FAKE = import.meta.env.DEV ? new URLSearchParams(location.search).get('np') : null;

export const lastfmOn = () => !!((USER && KEY) || FAKE);

// → { title, artist, art, live } or null
export async function nowPlaying() {
  if (FAKE) {
    const [artist, title] = FAKE.split('|');
    return { title: title || artist, artist: title ? artist : '', art: '', live: true };
  }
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

export const spotifyLink = (title, artist) => 'https://open.spotify.com/search/' + encodeURIComponent(`${artist} ${title}`.trim());
