// Real-time beat tracking from an AnalyserNode.
//  1. onset strength = positive spectral flux (log-compressed, bass weighted)
//  2. tempo = autocorrelation of the last ~8 s of onset strength (resampled to 50 Hz)
//     with a prior around 120 BPM and octave-error protection
//  3. beat phase = a free-running beat clock nudged by onsets that land near a beat (PLL)
// Also exposes loudness `energy` (0..1, auto-gained) and a `kick` pulse on bass hits.

const RATE = 50; // onset-envelope resample rate (Hz)
const WINDOW = 8; // seconds of history used for tempo
const MIN_BPM = 70;
const MAX_BPM = 180;

export class BeatTracker {
  constructor(analyser) {
    this.an = analyser;
    this.freq = new Uint8Array(analyser.frequencyBinCount);
    this.prev = new Float32Array(analyser.frequencyBinCount);
    this.reset();
  }

  reset() {
    this.env = []; // [t, onsetStrength]
    this.flux = []; // recent raw flux for adaptive threshold
    this.bassFlux = [];
    this.snFlux = [];
    this.snare = 0;
    this.lastSnT = -1;
    this.prev.fill(0);
    this.bpm = 0;
    this.conf = 0;
    this.beat = 0;
    this.lastT = null;
    this.lastTempoT = 0;
    this.lastOnsetT = -1;
    this.lastHitT = -1;
    this.pendingBpm = 0;
    this.pendingCount = 0;
    this.energy = 0;
    this.loudPeak = 1;
    this.bassPeak = 0.05;
    this.kick = 0;
    this.hit = false;
    this.level = 0.5;
    this.onset = 0;
    this.silent = true;
  }

  update(t) {
    const an = this.an;
    const dt = this.lastT == null ? 0 : Math.min(0.1, Math.max(0, t - this.lastT));
    this.lastT = t;
    an.getByteFrequencyData(this.freq);
    const f = this.freq;
    const binHz = an.context.sampleRate / an.fftSize;
    const bassHi = Math.max(2, Math.round(220 / binHz));
    const fluxHi = Math.min(f.length, Math.round(5000 / binHz));

    const snLo = Math.round(1200 / binHz), snHi = Math.round(4500 / binHz);
    let flux = 0, bflux = 0, sflux = 0, loud = 0, bass = 0;
    for (let i = 1; i < fluxHi; i++) {
      const v = f[i] * 0.03; // byte data is already dB (log) scaled
      const d = v - this.prev[i];
      this.prev[i] = v;
      if (d > 0) {
        const w = i < bassHi ? 2.5 : 1;
        flux += d * w;
        if (i < bassHi) bflux += d;
        else if (i >= snLo && i < snHi) sflux += d;
      }
      loud += f[i];
      if (i < bassHi) bass += f[i];
    }
    loud /= fluxHi * 255;
    bass /= bassHi * 255;

    // auto-gain loudness → 0..1
    this.loudPeak = Math.max(loud, this.loudPeak * Math.exp(-dt / 6), 0.02);
    // bass relative to its recent peak: mics and small speakers have very little low end
    this.bassPeak = Math.max(bass, this.bassPeak * Math.exp(-dt / 6), 0.02);
    const bassN = bass / this.bassPeak;
    const e = Math.min(1, loud / this.loudPeak);
    this.energy += (e - this.energy) * Math.min(1, dt * 4);
    this.silent = loud < 0.01;

    // adaptive threshold over ~1.2 s
    const { mean, std } = push(this.flux, flux, 72);
    const strength = Math.max(0, flux - mean);
    this.env.push([t, strength]);
    while (this.env.length && this.env[0][0] < t - WINDOW) this.env.shift();

    this.onset = 0;
    if (!this.silent && flux > mean + 1.3 * std && t - this.lastOnsetT > 0.1) {
      this.lastOnsetT = t;
      this.onset = Math.min(1, (flux - mean) / (3 * std + 1e-6));
      this.correctPhase(this.onset * 0.5, 0.18); // any onset: weak pull, tight window (hats sit at ±0.25)
    }
    const b = push(this.bassFlux, bflux, 72);
    this.hit = false;
    if (!this.silent && bflux > b.mean + 1.6 * b.std && bassN > 0.55) {
      if (this.kick < 0.45 && t - this.lastHitT > 0.18) {
        // new kick, not the tail of the last one
        this.hit = true;
        this.lastHitT = t;
        this.correctPhase(1, 0.3); // kicks define the downbeat
      }
      this.kick = Math.min(1, 0.5 + (bflux - b.mean) / (4 * b.std + 1e-6));
    } else this.kick *= Math.exp(-dt * 9);
    // snare / clap: mid-high band hit that isn't a kick
    const sn = push(this.snFlux, sflux, 72);
    if (!this.silent && !this.hit && sflux > sn.mean + 1.8 * sn.std && t - this.lastSnT > 0.15) {
      this.lastSnT = t;
      this.snare = Math.min(1, 0.5 + (sflux - sn.mean) / (4 * sn.std + 1e-6));
    } else this.snare *= Math.exp(-dt * 10);
    // slow loudness (~4 s) for picking calm vs. hype moves
    this.level += (this.energy - this.level) * Math.min(1, dt * 0.25);

    if (t - this.lastTempoT > 0.5 && this.env.length > 2 && t - this.env[0][0] > 4) {
      this.lastTempoT = t;
      this.estimateTempo(t);
    }
    if (this.bpm > 0) this.beat += (dt * this.bpm) / 60;
    if (this.silent) this.conf *= Math.exp(-dt * 0.7);
  }

  // PLL: onsets close to the predicted beat pull the clock towards them
  correctPhase(strength, win) {
    if (!this.bpm) return;
    const err = this.beat - Math.round(this.beat); // beats; > 0 = our clock is ahead
    if (Math.abs(err) < win) {
      this.beat -= err * (0.12 + 0.25 * strength); // phase
      this.bpm -= err * 1.5 * (0.5 + strength); // frequency: autocorrelation is only ±1 BPM accurate
    }
  }

  estimateTempo(t) {
    const N = Math.floor(WINDOW * RATE);
    const x = new Float32Array(N);
    const t0 = t - WINDOW;
    for (const [ti, v] of this.env) {
      const k = Math.floor((ti - t0) * RATE);
      if (k >= 0 && k < N && v > x[k]) x[k] = v;
    }
    let m = 0;
    for (let i = 0; i < N; i++) m += x[i];
    m /= N;
    for (let i = 0; i < N; i++) x[i] -= m;
    const ac = (L) => {
      let s = 0;
      for (let i = 0; i + L < N; i++) s += x[i] * x[i + L];
      return s / (N - L);
    };
    const r0 = ac(0) + 1e-9;
    const lo = Math.floor((60 * RATE) / MAX_BPM);
    const hi = Math.ceil((60 * RATE) / MIN_BPM);
    const r = [];
    for (let L = lo - 1; L <= hi * 2 + 1; L++) r[L] = ac(L);
    let best = -1, bestScore = -Infinity;
    for (let L = lo; L <= hi; L++) {
      const bpm = (60 * RATE) / L;
      const prior = Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.55) ** 2);
      const score = (r[L] + 0.5 * (r[2 * L] ?? 0)) * (0.4 + 0.6 * prior);
      if (score > bestScore) { bestScore = score; best = L; }
    }
    if (best < 0) return;
    // parabolic refinement
    const a = r[best - 1], b = r[best], c = r[best + 1];
    const den = a - 2 * b + c;
    const Lr = best + (den !== 0 ? (0.5 * (a - c)) / den : 0);
    let bpm = (60 * RATE) / Lr;
    const conf = Math.max(0, Math.min(1, b / r0));

    if (!this.bpm) {
      this.bpm = bpm;
      this.beat = 0;
    } else {
      // treat half/double-time as the same tempo
      for (const k of [0.5, 2]) if (Math.abs(bpm * k - this.bpm) / this.bpm < 0.04) bpm *= k;
      const rel = Math.abs(bpm - this.bpm) / this.bpm;
      if (rel < 0.06) {
        this.bpm += (bpm - this.bpm) * 0.03; // fine tuning is left to the PLL
        this.pendingCount = 0;
      } else if (Math.abs(bpm - this.pendingBpm) / bpm < 0.04 && ++this.pendingCount >= 3) {
        this.bpm = bpm; // tempo really changed
        this.pendingCount = 0;
      } else if (Math.abs(bpm - this.pendingBpm) / bpm >= 0.04) {
        this.pendingBpm = bpm;
        this.pendingCount = 1;
      }
    }
    this.conf += (conf - this.conf) * 0.4;
  }
}

function push(arr, v, n) {
  arr.push(v);
  if (arr.length > n) arr.shift();
  let m = 0;
  for (const a of arr) m += a;
  m /= arr.length;
  let s = 0;
  for (const a of arr) s += (a - m) * (a - m);
  return { mean: m, std: Math.sqrt(s / arr.length) };
}
