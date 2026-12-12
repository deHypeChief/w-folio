import { useCallback, useEffect, useRef, useState } from 'react';
import { music } from '../music/MusicEngine.js';
import * as sp from '../music/spotify.js';

const SOURCES = [
  { id: 'demo', label: 'Demo beat', title: 'Built-in synth groove – no permissions needed' },
  { id: 'file', label: 'Audio file', title: 'Play an mp3 / wav / m4a from your computer' },
  { id: 'capture', label: 'Tab audio', title: 'Share a browser tab (Spotify web, YouTube…) or your system audio' },
];

function useEngine() {
  const [, force] = useState(0);
  useEffect(() => music.on(() => force((n) => n + 1)), []);
  return music;
}

// pulsing dot + live BPM, animated outside React for smoothness
function BeatDot({ onLive }) {
  const dot = useRef();
  const bpm = useRef();
  useEffect(() => {
    let raf, lastSent = '';
    const loop = () => {
      const o = music.out;
      const on = o.active && o.bpm > 0 && !o.silent;
      const ph = on ? o.beat % 1 : 0;
      const p = on ? Math.pow(1 - ph, 3) : 0;
      if (dot.current) {
        dot.current.style.transform = `scale(${1 + p * 0.9 + o.kick * 0.4})`;
        dot.current.style.opacity = o.active ? 0.45 + 0.55 * p : 0.25;
      }
      const txt = !o.active ? '—' : o.bpm > 0 && o.conf > 0.05 ? Math.round(o.bpm) + ' BPM' : 'listening…';
      if (bpm.current && bpm.current.textContent !== txt) bpm.current.textContent = txt;
      const key = o.active && o.bpm > 0 ? String(Math.round(o.bpm)) : '';
      if (key !== lastSent) { lastSent = key; onLive?.(key ? Number(key) : 0); }
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [onLive]);
  return (
    <span className="beat">
      <i ref={dot} />
      <b ref={bpm}>—</b>
    </span>
  );
}

export default function MusicPanel({ onLive }) {
  const m = useEngine();
  const [open, setOpen] = useState(window.innerWidth > 720 || new URLSearchParams(location.search).has('code'));
  const fileRef = useRef();

  // ---- spotify state
  const [clientId, setCid] = useState(sp.getClientId());
  // the Client ID setup is for you, the site owner (dev server or ?setup) – visitors only ever
  // see "Connect Spotify", or no Spotify section at all if the site has no Client ID built in
  const setup = import.meta.env.DEV || new URLSearchParams(location.search).has('setup');
  const [cidDraft, setCidDraft] = useState('');
  const [logged, setLogged] = useState(sp.isLoggedIn());
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('playlists');
  const [lists, setLists] = useState([]);
  const [tracks, setTracks] = useState([]);
  const [listCtx, setListCtx] = useState(null); // playlist being shown
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(null);
  const [where, setWhere] = useState(null); // { name, local, why }
  const [playOn, setPlayOnState] = useState(sp.getPlayOn()); // 'app' | 'page'
  const choosePlayOn = (v) => { sp.setPlayOn(v); setPlayOnState(v); setErr(''); };
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const fail = (e) => setErr(e?.message || String(e));

  useEffect(() => {
    sp.handleRedirect().then((r) => {
      if (r.error) setErr(r.error);
      if (r.loggedIn) { setLogged(true); setOpen(true); }
    }, fail);
  }, []);

  useEffect(() => {
    if (!logged) return;
    sp.me().then(setUser, (e) => { fail(e); if (e.status === 401) setLogged(false); });
    sp.playlists().then(setLists, fail);
    if (playOn === 'page') sp.connectPlayer(setNow, setErr).catch(() => {}); // warm up the in-page player
    else sp.watchNowPlaying(setNow); // show what the Spotify app is playing
  }, [logged, playOn]);

  // the mic is on by default: on the first click / tap / key he starts listening to whatever is
  // playing around you (browsers only allow it after a click). Turning Listen off is remembered.
  // Waits a moment so a click that starts other music (the play pill, a move) wins.
  useEffect(() => {
    if (localStorage.getItem('music_listen') === 'off') return;
    const go = () => setTimeout(() => { if (!music.kind && !music.busy) music.start('mic', { label: 'Listening' }); }, 120);
    window.addEventListener('click', go, { once: true });
    window.addEventListener('keydown', go, { once: true });
    return () => { window.removeEventListener('click', go); window.removeEventListener('keydown', go); };
  }, []);

  const listen = async () => {
    if (m.kind === 'mic') { m.stop(); localStorage.setItem('music_listen', 'off'); return; }
    if (await m.start('mic', { label: 'Listening' })) localStorage.setItem('music_listen', 'mic');
  };

  const startSource = async (id) => {
    if (id === 'file') return fileRef.current.click();
    if (m.kind === id) return m.stop();
    await m.start(id);
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) await m.start('file', { file: f, label: f.name.replace(/\.[^.]+$/, '') });
  };

  const openPlaylist = async (pl) => {
    setBusy(true); setErr('');
    try { setTracks(await sp.playlistTracks(pl.id)); setListCtx(pl); setTab('tracks'); } catch (e) { fail(e); }
    setBusy(false);
  };
  const showLiked = async () => {
    setTab('liked'); setBusy(true); setErr('');
    try { setTracks(await sp.likedTracks()); setListCtx(null); } catch (e) { fail(e); }
    setBusy(false);
  };
  const doSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setTab('search'); setBusy(true); setErr('');
    try { setTracks(await sp.search(query)); setListCtx(null); } catch (e2) { fail(e2); }
    setBusy(false);
  };

  // first play: ask to hear this tab, so the dance can lock to the actual song
  const playTrack = useCallback(async (t) => {
    setErr('');
    const go = sp.play({ uri: t.uri, contextUri: listCtx?.uri, list: tracks.map((x) => x.uri), on: playOn });
    queueRef.current = tracks;
    // start listening in the same click (browsers only allow mic / tab sharing from a click)
    if (playOn === 'app') {
      if (m.kind !== 'mic' && m.kind !== 'capture') m.start('mic', { label: 'Listening' }).then((ok) => ok && localStorage.setItem('music_listen', 'mic'));
    } else if (sp.hasPlayer() && m.kind !== 'capture') m.start('capture', { thisTab: true, label: 'Spotify' });
    try {
      const w = await go;
      setWhere(w);
      if (!w.local && m.kind === 'capture') m.stop();
    } catch (e) { fail(e); }
  }, [listCtx, m, playOn, tracks]);

  // next / previous: ask Spotify; if it has no list loaded, step through the list shown here
  const queueRef = useRef([]);
  const step = async (dir) => {
    setErr('');
    try {
      await (dir > 0 ? sp.nextTrack() : sp.prevTrack());
    } catch (e) {
      const q = queueRef.current.length ? queueRef.current : tracks;
      const i = q.findIndex((x) => x.uri === now?.track?.uri);
      const t = i >= 0 ? q[(i + dir + q.length) % q.length] : null;
      if (!t) return fail(e);
      try { setWhere(await sp.play({ uri: t.uri, list: q.map((x) => x.uri), on: playOn })); } catch (e2) { fail(e2); }
    }
  };
  const toggle = () => { setErr(''); Promise.resolve(sp.togglePlay()).catch(fail); };

  const syncSpotify = () => ((playOn === 'app' || (where && !where.local)) ? m.start('mic', { label: 'Listening' }) : m.start('capture', { thisTab: true, label: 'Spotify' }));

  const saveCid = (e) => {
    e.preventDefault();
    if (!cidDraft.trim()) return;
    sp.setClientId(cidDraft);
    setCid(sp.getClientId());
    setCidDraft('');
  };

  const showList = tab === 'tracks' || tab === 'liked' || tab === 'search';

  return (
    <div className={'music' + (open ? ' open' : '')}>
      <button className="music-head" onClick={() => setOpen((o) => !o)}>
        <span className="note">♪</span>
        <span className="ttl">{m.kind ? m.label : 'Music'}</span>
        <BeatDot onLive={onLive} />
        <span className="caret">{open ? '–' : '+'}</span>
      </button>

      {open && (
        <div className="music-body">
          <button className={'listen' + (m.kind === 'mic' ? ' on' : '')} onClick={listen}>
            <span className="mic-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" /><path d="M6 11a6 6 0 0 0 12 0M12 17v4M8.5 21h7" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" /></svg>
            </span>
            <span className="meta">
              <b>{m.kind === 'mic' ? 'Listening… tap to stop' : 'Listen to music'}</b>
              <span>{m.kind === 'mic' ? 'Play anything near the mic' : 'Spotify on your PC, a speaker, a phone — anything'}</span>
            </span>
          </button>
          <div className="src">
            {SOURCES.map((s) => (
              <button key={s.id} title={s.title} className={'chip' + (m.kind === s.id ? ' on' : '')} onClick={() => startSource(s.id)}>
                {s.label}
              </button>
            ))}
            <input ref={fileRef} type="file" accept="audio/*" hidden onChange={onFile} />
          </div>
          {m.kind && (
            <div className="src-row">
              <span className="dim">
                {m.kind === 'capture' ? 'Listening to shared audio' : m.kind === 'mic' ? 'Listening through the mic' : 'Dancing to the beat'}
              </span>
              <span>
                {(m.kind === 'file' || m.kind === 'demo') && (
                  <button className="mini" onClick={() => m.togglePause()}>{m.paused ? 'Play' : 'Pause'}</button>
                )}
                <button className="mini" onClick={() => m.stop()}>Stop</button>
              </span>
            </div>
          )}
          {m.kind && (
            <div className="tune">
              <span className="dim">Speed</span>
              {[0.5, 1, 2].map((x) => (
                <button key={x} className={'mini' + (m.tempoMul === x ? ' on' : '')} onClick={() => m.setTempoMul(x)} title="Use if it dances at half / double the song's speed">
                  {x === 0.5 ? '½×' : x === 1 ? '1×' : '2×'}
                </button>
              ))}
              <label className="sync-ms" title="Move the dance earlier / later to line up with the beat (speaker + mic delay)">
                <span className="dim">Sync</span>
                <input type="range" min={-150} max={300} step={10} value={Math.round(m.lead * 1000)} onChange={(e) => m.setLead(Number(e.target.value) / 1000)} />
                <b>{Math.round(m.lead * 1000)}ms</b>
              </label>
            </div>
          )}
          {m.error && <div className="err">{m.error}</div>}

          {(clientId || setup) && <div className="sp">
            <div className="sp-head">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <circle cx="12" cy="12" r="12" fill="#1ed760" />
                <path d="M6.5 9.3c3.7-1.1 7.9-.8 11 1M7.2 12.4c3-.9 6.4-.6 9.1.9M7.8 15.3c2.4-.6 4.9-.4 7 .7" stroke="#000" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              </svg>
              <b>Spotify</b>
              {logged && user && <span className="dim">· {user.display_name || user.id}</span>}
              {logged && <button className="mini push" onClick={() => { sp.logout(); setLogged(false); setUser(null); setNow(null); }}>Log out</button>}
            </div>

            {!clientId && setup && (
              <form className="cid" onSubmit={saveCid}>
                <p className="dim">
                  Create an app at <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">developer.spotify.com</a> (Web API + Web Playback SDK), add the redirect URI <code>{sp.redirectUri()}</code>, then paste its Client ID:
                </p>
                <div className="cid-row">
                  <input value={cidDraft} onChange={(e) => setCidDraft(e.target.value)} placeholder="Client ID" spellCheck={false} />
                  <button className="mini on">Save</button>
                </div>
              </form>
            )}

            {clientId && !logged && (
              <div className="connect">
                <button className="action primary sp-btn" onClick={() => sp.login().catch(fail)}>Connect Spotify</button>
                {setup && !import.meta.env.VITE_SPOTIFY_CLIENT_ID && <button className="mini" onClick={() => { localStorage.removeItem('spotify_client_id'); setCid(''); }}>Change Client ID</button>}
              </div>
            )}

            {logged && (
              <>
                <div className="playon">
                  <span className="dim">Play on</span>
                  <button className={playOn === 'app' ? 'on' : ''} onClick={() => choosePlayOn('app')}>Spotify app</button>
                  <button className={playOn === 'page' ? 'on' : ''} onClick={() => choosePlayOn('page')}>This page</button>
                </div>
                {now?.track && (
                  <div className="now">
                    {now.track.art && <img src={now.track.art} alt="" />}
                    <div className="meta">
                      <b>{now.track.name}</b>
                      <span className="dim">{now.track.artist}</span>
                    </div>
                    <div className="ctl">
                      <button className="mini" onClick={() => step(-1)}>⏮</button>
                      <button className="mini" onClick={toggle}>{now.paused ? '▶' : '⏸'}</button>
                      <button className="mini" onClick={() => step(1)}>⏭</button>
                    </div>
                  </div>
                )}
                {now?.track && m.kind !== 'capture' && m.kind !== 'mic' && (
                  <button className="sync" onClick={syncSpotify}>
                    {playOn === 'app' || (where && !where.local)
                      ? <>Sync the dance → listen with the <b>mic</b> (or use Tab audio → Entire screen + system audio)</>
                      : <>Sync the dance → share <b>this tab</b> with audio</>}
                  </button>
                )}
                {where && !where.local && where.why && (
                  <div className="dim note-sm">Playing on <b>{where.name}</b>. {where.why}</div>
                )}

                <div className="tabs">
                  <button className={tab === 'playlists' || tab === 'tracks' ? 'on' : ''} onClick={() => setTab('playlists')}>Playlists</button>
                  <button className={tab === 'liked' ? 'on' : ''} onClick={showLiked}>Liked</button>
                  <form onSubmit={doSearch} className="search">
                    <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tracks" />
                  </form>
                </div>

                <div className="list">
                  {busy && <div className="dim pad">Loading…</div>}
                  {!busy && tab === 'playlists' && lists.map((pl) => (
                    <button key={pl.id} className="item" onClick={() => openPlaylist(pl)}>
                      {pl.art ? <img src={pl.art} alt="" /> : <span className="ph" />}
                      <span className="meta"><b>{pl.name}</b></span>
                    </button>
                  ))}
                  {!busy && tab === 'tracks' && listCtx && (
                    <button className="item back" onClick={() => setTab('playlists')}>← {listCtx.name}</button>
                  )}
                  {!busy && showList && tracks.map((t, i) => (
                    <button key={t.uri + i} className={'item' + (now?.track?.uri === t.uri ? ' playing' : '')} onClick={() => playTrack(t)}>
                      {t.art ? <img src={t.art} alt="" /> : <span className="ph" />}
                      <span className="meta"><b>{t.name}</b><span className="dim">{t.artist}</span></span>
                    </button>
                  ))}
                  {!busy && showList && !tracks.length && <div className="dim pad">Nothing here.</div>}
                </div>
              </>
            )}
            {err && <div className="err">{err}</div>}
          </div>}
          {!(clientId || setup) && err && <div className="err">{err}</div>}
        </div>
      )}
    </div>
  );
}
