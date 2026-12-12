// Spotify: Authorization Code + PKCE (no backend, no client secret), Web API helpers
// and the Web Playback SDK so tracks play right inside the page (Premium only).
//
// Setup (one time):
//   1. https://developer.spotify.com/dashboard → Create app → tick "Web API" + "Web Playback SDK"
//   2. Redirect URI:  http://127.0.0.1:5180/   (Spotify no longer accepts "localhost")
//   3. Paste the Client ID in the site's Music panel, or put VITE_SPOTIFY_CLIENT_ID=... in .env.local
//
// Spotify does not expose raw audio from its player and has closed the audio-features /
// audio-analysis endpoints to new apps, so the dance syncs by listening to the sound
// (tab capture) – see MusicEngine.

const AUTH = 'https://accounts.spotify.com/authorize';
const TOKEN = 'https://accounts.spotify.com/api/token';
const API = 'https://api.spotify.com/v1';
const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-library-read',
].join(' ');
const LS = { id: 'spotify_client_id', tok: 'spotify_token', ver: 'spotify_verifier' };

export const LOOPBACK = '127.0.0.1';
const local = () => location.hostname === 'localhost' || location.hostname === LOOPBACK;
export const redirectUri = () => (local() ? `http://${LOOPBACK}:${location.port || 80}/` : location.origin + '/');
export const getClientId = () => import.meta.env.VITE_SPOTIFY_CLIENT_ID || localStorage.getItem(LS.id) || '';
export const setClientId = (id) => localStorage.setItem(LS.id, id.trim());

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function readToken() {
  try { return JSON.parse(localStorage.getItem(LS.tok)) || null; } catch { return null; }
}
function saveToken(j, prev) {
  const t = {
    access: j.access_token,
    refresh: j.refresh_token || prev?.refresh,
    expires: Date.now() + (j.expires_in - 60) * 1000,
  };
  localStorage.setItem(LS.tok, JSON.stringify(t));
  return t;
}

export const isLoggedIn = () => !!readToken();

export function logout() {
  localStorage.removeItem(LS.tok);
  disconnectPlayer();
}

export async function login() {
  // the verifier lives in localStorage, which is per-origin: do the whole dance on 127.0.0.1
  if (location.hostname === 'localhost') {
    location.href = redirectUri() + '?spotify=login';
    return;
  }
  const id = getClientId();
  if (!id) throw new Error('Add your Spotify Client ID first.');
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(64)));
  localStorage.setItem(LS.ver, verifier);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const q = new URLSearchParams({
    client_id: id,
    response_type: 'code',
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES,
  });
  location.href = `${AUTH}?${q}`;
}

// Run once at start-up: finishes a login redirect (or starts one after the localhost hop).
export async function handleRedirect() {
  const q = new URLSearchParams(location.search);
  const clean = () => {
    ['code', 'state', 'error', 'spotify'].forEach((k) => q.delete(k));
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
  };
  if (q.get('spotify') === 'login' && getClientId()) {
    clean();
    await login();
    return { redirecting: true };
  }
  if (q.get('error')) {
    const err = q.get('error');
    clean();
    return { error: 'Spotify login: ' + err };
  }
  const code = q.get('code');
  if (!code) return {};
  clean();
  const res = await fetch(TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: getClientId(),
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      code_verifier: localStorage.getItem(LS.ver) || '',
    }),
  });
  localStorage.removeItem(LS.ver);
  const j = await res.json();
  if (!res.ok) return { error: 'Spotify login failed: ' + (j.error_description || j.error) };
  saveToken(j);
  return { loggedIn: true };
}

let refreshing = null;
export async function accessToken() {
  let t = readToken();
  if (!t) throw new Error('Not connected to Spotify');
  if (Date.now() < t.expires) return t.access;
  refreshing ||= (async () => {
    const res = await fetch(TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: getClientId(), grant_type: 'refresh_token', refresh_token: t.refresh }),
    });
    const j = await res.json();
    if (!res.ok) {
      localStorage.removeItem(LS.tok);
      throw new Error('Spotify session expired — connect again.');
    }
    return saveToken(j, t);
  })().finally(() => { refreshing = null; });
  t = await refreshing;
  return t.access;
}

export async function api(path, opts = {}) {
  const res = await fetch(path.startsWith('http') ? path : API + path, {
    ...opts,
    headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Type': 'application/json', ...opts.headers },
  });
  if (res.status === 204) return null;
  const txt = await res.text();
  // player commands may answer with a plain-text body (not JSON) – that is still a success
  let j = null;
  if (txt) {
    try { j = JSON.parse(txt); } catch { j = { text: txt }; }
  }
  if (!res.ok) {
    const e = new Error(j?.error?.message || (j?.text ? `Spotify: ${j.text.slice(0, 120)}` : `Spotify error ${res.status}`));
    e.status = res.status;
    throw e;
  }
  return j;
}

// ------------------------------------------------------------- library ----
const trackOf = (t) => t && t.type !== 'episode' && t.uri ? {
  uri: t.uri,
  name: t.name,
  artist: (t.artists || []).map((a) => a.name).join(', '),
  art: t.album?.images?.at(-1)?.url || t.album?.images?.[0]?.url || '',
  ms: t.duration_ms,
} : null;

export const me = () => api('/me');

export async function playlists() {
  const j = await api('/me/playlists?limit=50');
  return (j.items || []).filter(Boolean).map((p) => ({ id: p.id, uri: p.uri, name: p.name, art: p.images?.at(-1)?.url || p.images?.[0]?.url || '' }));
}

export async function playlistTracks(id) {
  let j;
  try {
    j = await api(`/playlists/${id}/items?limit=100`); // Feb-2026 name
  } catch (e) {
    if (e.status !== 404 && e.status !== 403) throw e;
    j = await api(`/playlists/${id}/tracks?limit=100`);
  }
  return (j.items || []).map((it) => trackOf(it.track ?? it.item)).filter(Boolean);
}

export async function likedTracks() {
  const j = await api('/me/tracks?limit=50');
  return (j.items || []).map((it) => trackOf(it.track)).filter(Boolean);
}

export async function search(q) {
  const j = await api(`/search?type=track&limit=20&q=${encodeURIComponent(q)}`);
  return (j.tracks?.items || []).map(trackOf).filter(Boolean);
}

// -------------------------------------------------------- web playback ----
// Plays inside the page when possible (Web Playback SDK: Premium + a browser with DRM).
// Otherwise falls back to another Spotify device of the user's (desktop app, phone…).
let player = null;
let deviceId = null;
let connecting = null;
let sdkPromise = null;
let target = null; // { id, name, local }
let stateCb = () => {};
let errCb = () => {};
let poll = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const timeout = (p, ms, msg) => Promise.race([p, sleep(ms).then(() => { throw new Error(msg); })]);

function loadSdk() {
  sdkPromise ||= new Promise((resolve, reject) => {
    if (window.Spotify) return resolve();
    window.onSpotifyWebPlaybackSDKReady = resolve;
    const s = document.createElement('script');
    s.src = 'https://sdk.scdn.co/spotify-player.js';
    s.onerror = () => reject(new Error('Could not load the Spotify player script.'));
    document.head.appendChild(s);
  });
  return sdkPromise;
}

const trackFromSdk = (t) => t && { uri: t.uri, name: t.name, artist: t.artists.map((a) => a.name).join(', '), art: t.album.images?.[0]?.url || '' };

// one player per page; later callers just swap the callbacks. Resolves to the device id.
export function connectPlayer(onState, onError) {
  if (onState) stateCb = onState;
  if (onError) errCb = onError;
  if (deviceId) return Promise.resolve(deviceId);
  connecting ||= (async () => {
    await loadSdk();
    player = new window.Spotify.Player({
      name: 'Fluff & Bloom',
      getOAuthToken: (cb) => accessToken().then(cb, () => {}),
      volume: 0.8,
    });
    const ready = new Promise((resolve, reject) => {
      player.addListener('ready', ({ device_id }) => { deviceId = device_id; resolve(device_id); });
      player.addListener('not_ready', () => { deviceId = null; });
      player.addListener('initialization_error', ({ message }) => reject(new Error('Spotify player: ' + message + ' (this browser may not support protected playback).')));
      player.addListener('authentication_error', ({ message }) => reject(new Error('Spotify auth: ' + message + ' — log out and connect again.')));
      player.addListener('account_error', () => reject(new Error('Playing inside the page needs Spotify Premium.')));
    });
    player.addListener('playback_error', ({ message }) => errCb(message));
    player.addListener('player_state_changed', (st) => {
      if (!target?.local) return;
      stateCb(st ? { paused: st.paused, track: trackFromSdk(st.track_window?.current_track) } : null);
    });
    if (!(await player.connect())) throw new Error('Spotify player could not connect.');
    return timeout(ready, 15000, 'The in-page Spotify player did not start (needs Chrome/Edge/Firefox with protected content allowed).');
  })().catch((e) => { connecting = null; throw e; });
  return connecting;
}

function startPolling() {
  clearInterval(poll);
  const tick = async () => {
    try {
      const j = await api('/me/player');
      const t = j?.item;
      stateCb(t ? { paused: !j.is_playing, track: { uri: t.uri, name: t.name, artist: (t.artists || []).map((a) => a.name).join(', '), art: t.album?.images?.[0]?.url || '' } } : null);
    } catch { /* ignore */ }
  };
  tick();
  poll = setInterval(tick, 3000);
}

// where to play: 'app' = the user's Spotify app (PC / phone), 'page' = inside this page
const LS_ON = 'spotify_play_on';
export const getPlayOn = () => localStorage.getItem(LS_ON) || 'app';
export const setPlayOn = (v) => localStorage.setItem(LS_ON, v);

async function pickAppDevice() {
  const { devices = [] } = (await api('/me/player/devices').catch(() => null)) || {};
  const ok = devices.filter((x) => !x.is_restricted && x.id !== deviceId);
  return (
    ok.find((x) => x.type === 'Computer' && x.is_active) ||
    ok.find((x) => x.type === 'Computer') ||
    ok.find((x) => x.is_active) ||
    ok[0] ||
    null
  );
}

// Try the playlist context first, then the plain list of tracks. Spotify only lets dev-mode
// apps load playlists the user owns, and a lone track gives next/prev nothing to move to
// ("Cannot perform operation; no list was loaded").
async function sendPlay(dev, bodies) {
  let last;
  for (const b of bodies) {
    try {
      await api(`/me/player/play?device_id=${dev}`, { method: 'PUT', body: JSON.stringify(b) });
      return;
    } catch (e) {
      if (/device/i.test(e.message)) throw e; // device problems are handled by the caller
      last = e;
    }
  }
  throw last;
}

async function playOn(d, body, why = '') {
  await sendPlay(d.id, body);
  target = { id: d.id, name: d.name, local: false, why };
  startPolling();
  return target;
}

// Returns where it is playing: { id, name, local }
export async function play({ uri, contextUri, list, on = getPlayOn() }) {
  let uris = (list?.length ? list : [uri]).filter((u) => u?.startsWith('spotify:track:'));
  const at = Math.max(0, uris.indexOf(uri));
  uris = uris.slice(Math.max(0, at - 20), at + 80); // the API takes at most 100
  if (!uris.includes(uri)) uris = [uri];
  const body = [{ uris, offset: { uri } }];
  if (contextUri) body.unshift({ context_uri: contextUri, offset: { uri } });
  if (on === 'app') {
    const d = await pickAppDevice();
    if (!d) throw new Error('Spotify app not found — open Spotify on your PC (or phone), then click the song again.');
    return playOn(d, body);
  }
  player?.activateElement?.(); // autoplay unlock, must run synchronously inside the click
  let localErr = null;
  try {
    const dev = await connectPlayer();
    // A brand-new SDK device can take a moment to show up on Spotify's side ("Device not found"):
    // hand playback to it and retry.
    for (let i = 0; i < 4; i++) {
      try {
        await sendPlay(dev, body);
        clearInterval(poll);
        target = { id: dev, name: 'this page', local: true };
        return target;
      } catch (e) {
        if (e.status !== 404) throw e;
        await api('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [dev], play: false }) }).catch(() => {});
        await sleep(700 * (i + 1));
      }
    }
    localErr = new Error('Spotify could not find the in-page player.');
  } catch (e) {
    localErr = e;
  }
  // fallback: another of the user's Spotify devices
  const d = await pickAppDevice();
  if (!d) throw new Error(localErr.message + ' Open the Spotify app on this computer (or phone) and try again — it will play there.');
  return playOn(d, body, localErr.message);
}

// show what the Spotify app is playing even if it was started there, not from this page
export function watchNowPlaying(onState) {
  if (onState) stateCb = onState;
  if (!target?.local) startPolling();
}

export const getTarget = () => target;
// controls: the in-page SDK player when it is the one playing, the Web API otherwise
// (also covers songs started from the Spotify app itself). These throw; the UI decides.
const viaSdk = () => !!(target?.local && player);
const remote = (path, method) => api(path + (target?.id ? `?device_id=${target.id}` : ''), { method });
// "No active device": nothing is playing anywhere right now. Wake a device up and hand the
// user's last song to it – this page's own player when it can play here, else their Spotify app.
async function wakeDevice() {
  let dev = null, local = false;
  if (getPlayOn() === 'page') {
    try { dev = await connectPlayer(); local = true; } catch { /* fall back to the app */ }
  }
  if (!dev) {
    const d = await pickAppDevice();
    if (!d) throw new Error('Spotify isn\'t open anywhere — open Spotify on your PC or phone, then press play again.');
    dev = d.id;
    target = { id: d.id, name: d.name, local: false };
  } else target = { id: dev, name: 'this page', local: true };
  await api('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [dev], play: true }) });
  if (!local) startPolling();
  return target;
}
const noDevice = (e) => e?.status === 404 || /no active device/i.test(e?.message || '');

export async function togglePlay() {
  if (viaSdk()) return player.togglePlay();
  const j = await api('/me/player').catch(() => null);
  if (!j?.device || !j?.item) return wakeDevice(); // idle: resume the last song on a device
  try { await remote(j.is_playing ? '/me/player/pause' : '/me/player/play', 'PUT'); }
  catch (e) { if (noDevice(e)) await wakeDevice(); else throw e; }
}
async function skip(path, sdk) {
  if (viaSdk()) return sdk();
  try { await remote(path, 'POST'); }
  catch (e) { if (!noDevice(e)) throw e; await wakeDevice(); await remote(path, 'POST'); }
}
export const nextTrack = () => skip('/me/player/next', () => player.nextTrack());
export const prevTrack = () => skip('/me/player/previous', () => player.previousTrack());
export const hasPlayer = () => !!deviceId;
export function disconnectPlayer() {
  clearInterval(poll);
  player?.disconnect();
  player = null;
  deviceId = null;
  connecting = null;
  target = null;
}
