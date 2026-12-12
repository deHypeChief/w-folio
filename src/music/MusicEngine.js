// One audio graph for every music source. Whatever is playing is fed into an
// AnalyserNode, and BeatTracker turns it into { bpm, beat, energy, kick } for the dancer.
//   demo    – built-in synth beat (no permissions needed)
//   file    – a local audio file
//   mic     – microphone (music playing in the room / speakers)
//   capture – tab or system audio via screen-share (Spotify web player, YouTube, the
//             Spotify player embedded in this page, …)
import { BeatTracker } from './BeatTracker.js';

class MusicEngine {
  constructor() {
    this.ctx = null;
    this.an = null;
    this.tracker = null;
    this.kind = null; // active source kind
    this.label = '';
    this.error = '';
    this.cleanup = null;
    this.audioEl = null;
    this.listeners = new Set();
    this.tempoMul = 1; // ½× / 2× when the detector picks half or double time
    this.lead = Number(localStorage.getItem('music_lead') ?? 0.08); // s: dance this far ahead of what it hears
    this.out = { snare: 0, active: false, bpm: 0, beat: 0, energy: 0, level: 0.5, kick: 0, hit: false, conf: 0 };
  }

  ensure() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.an = this.ctx.createAnalyser();
      this.an.fftSize = 1024;
      this.an.smoothingTimeConstant = 0; // raw frames: spectral flux needs them
      this.an.minDecibels = -85;
      this.an.maxDecibels = -15;
      this.tracker = new BeatTracker(this.an);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this); }

  async start(kind, opts = {}) {
    this.busy = kind; // a source is starting (the default mic waits for it)
    try { return await this.startNow(kind, opts); } finally { if (this.busy === kind) this.busy = null; }
  }

  async startNow(kind, opts) {
    this.stop(false);
    this.error = '';
    const ctx = this.ensure();
    try {
      if (kind === 'demo') this.cleanup = startDemo(ctx, this.an, opts.bpm || 122);
      else if (kind === 'file') this.cleanup = await this.startFile(opts.file, opts);
      else if (kind === 'mic') this.cleanup = await startStream(ctx, this.an, await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      }));
      else if (kind === 'capture') this.cleanup = await startCapture(ctx, this.an, opts, () => this.stop());
      else throw new Error('unknown source ' + kind);
    } catch (e) {
      this.kind = null;
      this.error = friendly(e, kind);
      this.emit();
      return false;
    }
    this.kind = kind;
    this.tempoMul = 1;
    this.label = opts.label || LABELS[kind];
    this.tracker.reset();
    this.emit();
    return true;
  }

  // a local file, or a track hosted with the site (opts.url); opts.onEnded: play the next one.
  // opts.fade = { in, out } seconds: fade in at the start and out before the end (song previews
  // stop at 30 s – this lets them bow out instead of cutting off). Skipping always fades quickly.
  async startFile(file, opts = {}) {
    const ctx = this.ctx;
    const el = new Audio();
    el.src = opts.url || URL.createObjectURL(file);
    el.loop = !opts.onEnded;
    if (opts.onEnded) el.addEventListener('ended', opts.onEnded);
    el.crossOrigin = 'anonymous';
    const src = ctx.createMediaElementSource(el);
    // through a gain, so the dancer hears the fade too and eases off with it
    const g = ctx.createGain();
    const fade = opts.fade;
    g.gain.value = fade?.in ? 0 : 1;
    src.connect(g);
    g.connect(this.an);
    g.connect(ctx.destination);
    let timer = 0;
    if (fade) {
      timer = setInterval(() => {
        const t = el.currentTime, d = el.duration;
        if (!(d > 0) || el.paused) return;
        const v = Math.max(0, Math.min(1, fade.in ? t / fade.in : 1, fade.out ? (d - t) / fade.out : 1));
        g.gain.setTargetAtTime(v * v, ctx.currentTime, 0.05); // eased: softer near silence
      }, 50);
    }
    await el.play();
    this.audioEl = el;
    return () => {
      clearInterval(timer);
      this.audioEl = null;
      // fade out over ~0.3 s, then let go – the next song can start underneath
      g.gain.cancelScheduledValues(ctx.currentTime);
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      setTimeout(() => {
        el.pause();
        src.disconnect();
        g.disconnect();
        if (!opts.url) URL.revokeObjectURL(el.src);
      }, 400);
    };
  }

  setLead(s) { this.lead = s; localStorage.setItem('music_lead', String(s)); this.emit(); }
  setTempoMul(m) { this.tempoMul = m; this.emit(); }

  togglePause() {
    if (this.audioEl) this.audioEl.paused ? this.audioEl.play() : this.audioEl.pause();
    else if (this.ctx) this.ctx.state === 'running' ? this.ctx.suspend() : this.ctx.resume();
    setTimeout(() => this.emit(), 50);
  }

  get paused() {
    if (this.audioEl) return this.audioEl.paused;
    return this.kind === 'demo' && this.ctx?.state === 'suspended';
  }

  stop(notify = true) {
    if (this.cleanup) { try { this.cleanup(); } catch { /* already gone */ } }
    this.cleanup = null;
    this.kind = null;
    this.label = '';
    this.out.active = false;
    if (notify) this.emit();
  }

  // called once per rendered frame
  update(t) {
    const o = this.out;
    if (!this.kind) { o.active = false; return null; }
    const tr = this.tracker;
    tr.update(t);
    o.active = true;
    const mul = this.tempoMul;
    o.bpm = tr.bpm * mul;
    o.beat = (tr.beat + (this.lead * tr.bpm) / 60) * mul;
    o.snare = tr.snare;
    o.energy = tr.energy;
    o.level = tr.level;
    o.kick = tr.kick;
    o.hit = tr.hit;
    o.conf = tr.conf;
    o.silent = tr.silent;
    return o;
  }
}

const LABELS = { demo: 'Demo beat', file: 'Audio file', mic: 'Microphone', capture: 'Tab / system audio' };

function friendly(e, kind) {
  const n = e?.name || '';
  if (n === 'NotAllowedError') return kind === 'mic' ? 'Microphone permission was blocked.' : 'Sharing was cancelled.';
  if (n === 'NotFoundError') return 'No audio device found.';
  return e?.message || String(e);
}

async function startStream(ctx, an, stream) {
  const src = ctx.createMediaStreamSource(stream);
  src.connect(an); // analyse only – never route a live input to the speakers (feedback)
  return () => {
    src.disconnect();
    stream.getTracks().forEach((t) => t.stop());
  };
}

async function startCapture(ctx, an, opts, onEnded) {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true, // Chrome needs video to offer audio; we drop it right away
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false },
    preferCurrentTab: !!opts.thisTab,
    selfBrowserSurface: opts.thisTab ? 'include' : 'exclude',
    systemAudio: 'include',
    surfaceSwitching: 'include',
  });
  const audio = stream.getAudioTracks();
  stream.getVideoTracks().forEach((t) => t.stop());
  if (!audio.length) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error('No audio was shared — pick a tab (or "Entire screen") and tick "Share audio".');
  }
  audio[0].addEventListener('ended', onEnded);
  return startStream(ctx, an, new MediaStream(audio));
}

// --------------------------------------------------------------- demo beat --
// A little 4-on-the-floor groove synthesised live: kick, clap, hats, bass.
function startDemo(ctx, an, bpm) {
  const out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(an);
  out.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  const spb = 60 / bpm;
  const step = spb / 4; // 16th notes
  const BASS = [0, 0, 7, 0, 10, 0, 7, 5]; // semitones over A1, per 8th note
  let next = ctx.currentTime + 0.1;
  let n = 0;

  const kick = (t, v = 1) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1.1 * v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + 0.42);
  };
  const burst = (t, dur, type, freq, q, v) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  };
  const bass = (t, semi) => {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 55 * Math.pow(2, semi / 12);
    f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(180, t + step * 1.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + step * 1.9);
    o.connect(f).connect(g).connect(out);
    o.start(t); o.stop(t + step * 2);
  };

  const tick = () => {
    while (next < ctx.currentTime + 0.12) {
      const s16 = n % 16; // position in the bar
      const bar = Math.floor(n / 16) % 8;
      const breakdown = bar === 7; // every 8th bar: no kick, just hats
      if (s16 % 4 === 0 && !breakdown) kick(next);
      if (s16 === 4 || s16 === 12) burst(next, 0.18, 'bandpass', 1600, 0.8, 0.55);
      if (s16 % 4 === 2) burst(next, 0.06, 'highpass', 8000, 0.5, 0.32);
      else if (s16 % 2 === 1) burst(next, 0.03, 'highpass', 9000, 0.5, 0.12);
      if (s16 % 2 === 1 && !breakdown) bass(next, BASS[(s16 >> 1) % 8]);
      next += step;
      n++;
    }
  };
  tick();
  const id = setInterval(tick, 25);
  return () => {
    clearInterval(id);
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    setTimeout(() => out.disconnect(), 200);
  };
}

export const music = new MusicEngine();
if (import.meta.env.DEV) window.__music = music;
