import { useEffect, useRef, useState } from 'react';
import { music } from '../music/MusicEngine.js';
import { TRACKS } from '../music/tracks.js';
import * as sp from '../music/spotify.js';
import { nowPlayingOn, recentSongs, findPreview, spotifyLink, songKey, OWNER } from '../music/nowPlaying.js';

// Main-page music pill: play / pause, next, what's playing, and a Spotify button.
//  - default: your own tracks (music/tracks.js), or the demo beat while there are none
//  - mic: he listens to whatever plays around you (on by default after the first click)
//  - Spotify: connect, then it controls your Spotify and he dances by listening
//  - ListenBrainz / Last.fm: your recent songs – next / previous step through them, play = a
//    30-second preview of each (it rolls on to the next song), the Spotify button opens the song
export default function MusicPill({ onNav, flash }) {
  const [, force] = useState(0);
  useEffect(() => music.on(() => force((n) => n + 1)), []);
  const [idx, setIdx] = useState(0);
  const [spot, setSpot] = useState(false); // Spotify mode
  const [now, setNow] = useState(null); // Spotify now playing { name, artist, art, paused }
  const bars = useRef();
  const [src, setSrc] = useState('own');
  const [micMode, setMicMode] = useState(false); // you picked the mic: he dances to the music around you // which file is playing: your tracks, or the 'np' preview

  // your recent songs (ListenBrainz or Last.fm), refreshed every 20 s; cur = the one shown
  const [list, setList] = useState([]);
  const [cur, setCur] = useState(0);
  const curKey = useRef('');
  useEffect(() => {
    if (!nowPlayingOn()) return;
    let live = true;
    const tick = async () => {
      if (document.hidden) return;
      const l = await recentSongs(10).catch(() => null);
      if (!live || !l?.length) return;
      setList(l);
      // stay on the song you were looking at; on the newest one, follow new songs as they come
      const i = curKey.current ? l.findIndex((t) => songKey(t) === curKey.current) : 0;
      setCur(i < 0 ? 0 : i);
    };
    tick();
    const id = setInterval(tick, 20000);
    return () => { live = false; clearInterval(id); };
  }, []);
  const song = list[cur] || null;
  // cover + preview for the song shown (Apple's search)
  const [info, setInfo] = useState({});
  useEffect(() => {
    if (!song) return;
    const k = songKey(song);
    if (info[k]) return;
    findPreview(song.title, song.artist).then((p) => setInfo((o) => ({ ...o, [k]: p || { preview: '', art: '' } })));
  }, [song?.title, song?.artist]);
  const songInfo = song ? info[songKey(song)] : null;
  const art = song ? song.art || songInfo?.art || '' : '';

  // scrolling down: the bar folds into the Spotify logo, then the logo sinks away;
  // scrolling up: the logo rises, then unfolds back into the bar
  const [away, setAway] = useState(false);
  useEffect(() => {
    const sc = document.querySelector('.scroller');
    if (!sc) return;
    let last = sc.scrollTop;
    const on = () => {
      const top = sc.scrollTop, dy = top - last;
      if (Math.abs(dy) < 4) return;
      last = top;
      setAway(dy > 0 && top > 60);
    };
    sc.addEventListener('scroll', on, { passive: true });
    return () => sc.removeEventListener('scroll', on);
  }, []);

  // equaliser bars that move with the beat and loudness
  useEffect(() => {
    let raf;
    const loop = () => {
      const o = music.out, el = bars.current;
      if (el) {
        const on = o.active && !o.silent;
        const p = on && o.bpm > 0 ? Math.pow(1 - (o.beat % 1), 2) : 0;
        [...el.children].forEach((b, i) => {
          const h = on ? 0.25 + 0.75 * Math.min(1, (o.energy || 0.3) * (0.55 + 0.45 * Math.abs(Math.sin(o.beat * Math.PI * (1 + i * 0.5) + i))) + p * (i % 2 ? 0.3 : 0.5)) : 0.18;
          b.style.transform = `scaleY(${h.toFixed(3)})`;
        });
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Spotify mode: show what your Spotify is playing
  useEffect(() => {
    if (!spot) return;
    let live = true;
    const tick = async () => {
      try {
        const j = await sp.api('/me/player');
        const t = j?.item;
        if (live) setNow(t ? { name: t.name, artist: (t.artists || []).map((a) => a.name).join(', '), art: t.album?.images?.at(-1)?.url || '', paused: !j.is_playing } : null);
      } catch { /* ignore */ }
    };
    tick();
    const id = setInterval(tick, 3000);
    return () => { live = false; clearInterval(id); };
  }, [spot]);

  const own = music.kind === 'file' || music.kind === 'demo';
  // anything else that starts music leaves mic mode
  useEffect(() => { if (micMode && music.kind && music.kind !== 'mic') setMicMode(false); });

  const mic = async () => {
    if (micMode) { // off: stop listening (and don't switch it back on by itself)
      setMicMode(false);
      localStorage.setItem('music_listen', 'off');
      if (music.kind === 'mic') music.stop();
      return;
    }
    setSpot(false);
    localStorage.removeItem('music_listen');
    const ok = music.kind === 'mic' || (await music.start('mic', { label: 'Listening' }));
    if (ok) { setMicMode(true); flash?.('Listening – play music near you and he dances to it'); }
    else flash?.('Allow the microphone so he can hear your music');
  };
  const playing = own && !music.paused;

  const startOwn = (i = idx) => {
    setSpot(false);
    setSrc('own');
    if (!TRACKS.length) return music.start('demo', { label: 'Demo beat' });
    const k = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    const t = TRACKS[k];
    setIdx(k);
    return music.start('file', { url: t.src, label: t.title, onEnded: () => startOwn(k + 1) }).then((ok) => {
      if (!ok) flash?.("That track couldn't play – check its file in public/music");
    });
  };

  // show song i (wraps around); keeps playing if a preview is playing
  const show = (i) => {
    const k = ((i % list.length) + list.length) % list.length;
    setCur(k);
    curKey.current = k === 0 ? '' : songKey(list[k]);
    return k;
  };
  // play song i's 30-second preview, then roll on to the next song; skip songs without one
  const playSong = async (i, tries = 0) => {
    const k = show(i), t = list[k];
    setSpot(false);
    setSrc('np');
    const p = await findPreview(t.title, t.artist);
    if (!p?.preview) {
      if (tries < list.length - 1) return playSong(k + 1, tries + 1);
      flash?.('No previews for these songs – open them in Spotify');
      return;
    }
    music.start('file', { url: p.preview, label: t.title, fade: { in: 1.2, out: 4 }, onEnded: () => playSong(k + 1) });
  };
  const previewOn = music.kind === 'file' && src === 'np';

  const toggle = () => {
    if (micMode) return mic();
    if (spot) return Promise.resolve(sp.togglePlay()).then(() => setNow((n) => n && { ...n, paused: !n.paused }), (e) => flash?.(e.message));
    if (own) return music.togglePause();
    if (song) return playSong(cur); // nothing playing yet: your song first
    startOwn();
  };
  const step = (d) => {
    if (spot) return Promise.resolve(d > 0 ? sp.nextTrack() : sp.prevTrack()).catch((e) => flash?.(e.message));
    if (list.length && !(own && src === 'own')) return previewOn ? playSong(cur + d) : show(cur + d);
    startOwn(idx + d);
  };

  const spotify = () => {
    if (song && !sp.isLoggedIn()) { window.open(spotifyLink(song.title, song.artist, song.url), '_blank', 'noopener'); return; }
    if (spot) { setSpot(false); return; } // back to your songs
    if (!sp.isLoggedIn()) {
      if (sp.getClientId()) return sp.login();
      onNav('play');
      flash?.('Connect Spotify in the Music panel ↗');
      return;
    }
    // play in your Spotify (app or this page); he dances by listening through the mic
    if (own) music.stop();
    if (music.kind !== 'mic' && music.kind !== 'capture') music.start('mic', { label: 'Listening' });
    setSpot(true);
  };

  let title, sub;
  if (spot) { title = now?.name || 'Spotify'; sub = now ? now.artist : 'Play a song in Spotify'; }
  else if (previewOn && song) { title = song.title; sub = `${song.artist} · 30-sec preview`; }
  else if (music.kind === 'file') { title = TRACKS[idx]?.title || music.label; sub = TRACKS[idx]?.artist || ''; }
  else if (music.kind === 'demo') { title = 'Demo beat'; sub = 'Built-in groove'; }
  else if (music.kind === 'capture') { title = music.label || 'Tab audio'; sub = 'Shared audio'; }
  else if (micMode) { title = 'Listening'; sub = 'Dancing to the music around you'; }
  else if (song) { title = song.title; sub = `${OWNER} ${song.live ? 'is listening now' : cur === 0 ? 'played this last' : 'played this lately'} · ${song.artist}`; }
  else if (music.kind === 'mic') { title = 'Listening'; sub = 'Dancing to the music around you'; }
  else { title = 'Play music'; sub = 'He dances to it'; }
  const npShown = song && !spot && !micMode && !(own && src === 'own') && music.kind !== 'capture';
  const isPlaying = spot ? !!now && !now.paused : playing || music.kind === 'mic' || music.kind === 'capture';
  // pause icon while something you can pause is playing (in Spotify mode: your Spotify song)
  const showPause = spot ? isPlaying : micMode || playing;

  return (
    <div className={'pill' + (isPlaying ? ' on' : '') + (spot ? ' spot' : '') + (away ? ' away' : '')} role="region" aria-label="Music">
      <span className="pill-logo" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="M7 9.4c3.4-1 7.2-.7 10 .9M7.6 12.4c2.8-.8 5.8-.5 8.2.8M8.2 15.2c2.2-.6 4.4-.4 6.3.6" fill="none" stroke="var(--pill-bg)" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </span>
      <button className="pill-play" onClick={toggle} aria-label={showPause ? 'Pause' : 'Play'}>
        {showPause ? (
          <svg viewBox="0 0 24 24" width="14" height="14"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" /><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width="14" height="14"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
        )}
      </button>
      {spot && now?.art ? <img className="pill-art" src={now.art} alt="" /> : npShown && art ? (
        <span className="pill-cover"><img className="pill-art" src={art} alt="" />{song.live && <i className="pill-live" title="Live" />}</span>
      ) : (
        <span className="pill-eq" ref={bars} aria-hidden="true"><i /><i /><i /><i /></span>
      )}
      <span className="pill-txt">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      <button className="pill-btn pill-prev" onClick={() => step(-1)} aria-label="Previous song" title="Previous">
        <svg viewBox="0 0 24 24" width="14" height="14" style={{ transform: 'scaleX(-1)' }}><path d="M6 6v12l8.5-6z" fill="currentColor" /><rect x="16" y="6" width="2.4" height="12" rx="1" fill="currentColor" /></svg>
      </button>
      <button className="pill-btn" onClick={() => step(1)} aria-label="Next song" title="Next">
        <svg viewBox="0 0 24 24" width="14" height="14"><path d="M6 6v12l8.5-6z" fill="currentColor" /><rect x="16" y="6" width="2.4" height="12" rx="1" fill="currentColor" /></svg>
      </button>
      <button className={'pill-btn pill-mic' + (micMode ? ' on' : '')} onClick={mic} aria-label={micMode ? 'Stop listening' : 'Listen through the mic'} title={micMode ? 'Stop listening' : 'Dance to the music around you (mic)'} aria-pressed={micMode}>
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>
      </button>
      {/* Spotify only when the site has a Client ID built in (or you are setting it up) */}
      {(song || sp.getClientId() || import.meta.env.DEV) && <>
      <span className="pill-sep" />
      <button className={'pill-btn pill-sp' + (spot ? ' on' : '')} onClick={spotify} aria-label={spot ? 'Back to my songs' : song && !sp.isLoggedIn() ? 'Open in Spotify' : 'Spotify'} title={spot ? 'Back to my songs' : song && !sp.isLoggedIn() ? 'Open this song in Spotify' : sp.isLoggedIn() ? 'Play from your Spotify' : 'Connect Spotify'}>
        <svg viewBox="0 0 24 24" width="17" height="17"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="M7 9.4c3.4-1 7.2-.7 10 .9M7.6 12.4c2.8-.8 5.8-.5 8.2.8M8.2 15.2c2.2-.6 4.4-.4 6.3.6" fill="none" stroke="var(--pill-bg)" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      </>}
    </div>
  );
}
