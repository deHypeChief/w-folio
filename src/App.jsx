import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, addEffect } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import Creature from './creature/Creature.jsx';
import { FUR_PRESETS, FLOWER_PRESETS } from './creature/presets.js';
import Panel from './ui/Panel.jsx';
import MusicPanel from './ui/MusicPanel.jsx';
import MusicPill from './ui/MusicPill.jsx';
import { music } from './music/MusicEngine.js';
import { attachSmoothScroll, smoothTo, jumpTo, setSnap, pumpScroll } from './smoothScroll.js';
import Nav from './ui/Nav.jsx';
import Poster, { Sky } from './ui/Poster.jsx';
import { TickerWorld } from './ui/Ticker.jsx';
import About from './ui/About.jsx';
import { scrollState, LEDGE_Z, LEDGE_CLIP } from './scrollState.js';
import { TIER, QUALITY, MIN_DPR, LAST_DPR } from './perf.js';
const _top = new THREE.Vector3();
import { JUMP_IDS, JUMPS } from './creature/entrance.js';
let jumpN = Math.floor(Math.random() * JUMP_IDS.length);
const nextJump = () => Q.get('jump') || JUMP_IDS[jumpN++ % JUMP_IDS.length];

// debug flags: ?dpr=1&shadow=0&aa=0
const Q = new URLSearchParams(location.search);
const DBG = { dpr: Q.get('dpr') ? Number(Q.get('dpr')) : null, shadow: Q.get('shadow') !== '0', aa: Q.get('aa') !== '0' };

const MAX_DPR = QUALITY.maxDpr;

// Auto quality, checked every second once things have settled.
// Slow: first drop resolution, but only down to the screen's own pixels (still sharp), then
// thin the fur (fewer strands, a rebuild), and only below 1x when even that is not enough.
// Smooth again: resolution climbs back up. Strands are never added back (a rebuild hitches).
function AdaptiveQuality({ onDpr, onLow, canThin }) {
  const s = useRef({ dpr: MAX_DPR, acc: 0, frames: 0, slow: 0, t0: performance.now() });
  useFrame((_, dt) => {
    const st = s.current;
    if (dt > 0.25) { st.acc = 0; st.frames = 0; return; } // tab hidden / throttled / resumed
    if (performance.now() - st.t0 < 5000) return; // ignore the load / fur build-in / a rebuild
    st.acc += dt;
    st.frames++;
    if (st.acc < 1) return;
    const fps = st.frames / st.acc;
    st.acc = 0;
    st.frames = 0;
    st.slow = fps < 45 ? st.slow + 1 : 0;
    let next = st.dpr;
    if (st.slow >= 2) {
      st.slow = 0;
      if (st.dpr > MIN_DPR + 0.01) next = Math.max(MIN_DPR, st.dpr * 0.85);
      else if (canThin()) { onLow(); st.t0 = performance.now(); return; }
      else if (fps < 28) next = Math.max(LAST_DPR, st.dpr * 0.92);
    } else if (fps > 57) next = Math.min(MAX_DPR, st.dpr * 1.12);
    if (Math.abs(next - st.dpr) > 0.01) {
      st.dpr = next;
      onDpr(Math.round(next * 100) / 100);
    }
  });
  return null;
}

// Stops the render loop while an opaque section (Work) covers the whole screen: nothing of
// the 3D shows, so there is nothing to draw. About.jsx says when (a 'scene-hidden' event).
function RenderGate() {
  const setFrameloop = useThree((s) => s.setFrameloop);
  useEffect(() => {
    let t;
    const on = (e) => {
      clearTimeout(t);
      if (e.detail) t = setTimeout(() => setFrameloop('never'), 120); // a last frame or two first
      else setFrameloop('always');
    };
    addEventListener('scene-hidden', on);
    return () => { removeEventListener('scene-hidden', on); clearTimeout(t); setFrameloop('always'); };
  }, [setFrameloop]);
  return null;
}

// Camera director.
//  hero:   close-up where the bottom edge of the screen cuts him at the chest, so he
//          peeks up from below; on load the shot slides down so he seems to rise into view.
//  studio: the full-body dance-studio shot, nudged up above the control panel; once it
//          arrives, OrbitControls takes over (onSettled).
const FOV = 34;
const HALF = Math.tan(((FOV / 2) * Math.PI) / 180);
// landing coat: deep red, crimson and gold with a little cream – reads hot against the sky
const EMBER = FUR_PRESETS.find((p) => p.id === 'fur-ember');
const HERO_PRESET = {
  ...EMBER,
  id: 'fur-chief',
  name: 'Chief',
  palette: ['#a80c0a', '#e0261a', '#f2a314', '#f3e2c4'],
  tip: '#ffd27a',
  tipMix: 0.16,
  particles: ['#ffd27a', '#e0261a', '#ffffff'],
  fur: { ...EMBER.fur, gravity: 0.12, lean: 0.7 }, // strands stand out more – reads better from below
};
// tap him on the main page for a random costume: his landing coat or any fur / flower one
const HERO_LOOKS = [HERO_PRESET, ...FUR_PRESETS.filter((p) => p.id !== 'fur-ember'), ...FLOWER_PRESETS];
function CameraRig({ view, onSettled, entrance }) {
  const { camera, size } = useThree();
  const s = useRef({ t0: performance.now(), tgt: new THREE.Vector3(0, 3, 0), pos: new THREE.Vector3(), off: 0, settled: false, view: null });
  useFrame((_, rawDt) => {
    const st = s.current;
    const dt = Math.min(rawDt, 0.05);
    if (st.view !== view) { st.view = view; st.settled = false; st.since = performance.now(); st.el = 0; }
    st.el = (st.el || 0) + dt; // time actually animated (not wall time: the first frames can stall while the fur builds)
    if (st.settled) return; // OrbitControls owns the camera
    const aspect = size.width / size.height;
    let k = 1 - Math.exp(-dt * (view === 'studio' ? 3.2 : 4.5)); // a slower, smoother glide into Play
    let off;
    if (view === 'hero') {
      // low-angle "poster" shot: camera near the ground looking up, figure fills the frame.
      // On load the whole shot starts high, so he rises up from below the screen edge.
      const dist = 3.65 * Math.max(1, 0.78 / aspect);
      const t = (performance.now() - st.t0) / 1000;
      const intro = t < 3.4;
      // impact shake when he lands
      const dl = entrance?.landedAt ? (performance.now() - entrance.landedAt) / 1000 : 9;
      const amp = (JUMPS[entrance?.style] || JUMPS.pop).shake;
      const lift = dl < 0.8 ? -amp * Math.exp(-dl * 7) * Math.cos(dl * 46) : 0;
      const bob = 0.035 * Math.sin(t * 1.1);
      // scroll: the whole shot rises so he sinks until just his head peeks over the bottom edge
      scrollState.smooth += (scrollState.p - scrollState.smooth) * (1 - Math.exp(-dt * 10));
      const sp = scrollState.smooth;
      const spe = sp * sp * (3 - 2 * sp);
      scrollState.stageSmooth += (scrollState.stage - scrollState.stageSmooth) * (1 - Math.exp(-dt * 10));
      const sg = scrollState.stageSmooth;
      const sge = sg * sg * (3 - 2 * sg);
      const sink = 1.0 * spe;
      const near = 1 - 0.27 * spe; // and the camera moves in, so the peeking head reads bigger
      const dip = 0; // the floor (his base) always stays below the bottom edge
      st.pos.set(0.12 * Math.sin(t * 0.23), 0.77 + lift + bob - dip * 0.8 + sink, dist * near);
      _look.set(0, 1.39 + lift + bob * 0.5 - dip + sink * 1.05, 0);
      // acts (acts.js): pull back to a wider, slightly higher shot so the floor and his props are in
      // view, and pan a little to follow him as he walks / rides about
      scrollState.actSm = (scrollState.actSm || 0) + ((scrollState.actW || 0) - (scrollState.actSm || 0)) * (1 - Math.exp(-dt * 2.2));
      scrollState.actXs = (scrollState.actXs || 0) + ((scrollState.actX || 0) - (scrollState.actXs || 0)) * (1 - Math.exp(-dt * 1.5));
      const aw = scrollState.actSm * scrollState.actSm * (3 - 2 * scrollState.actSm);
      if (aw > 0.001) {
        const px = Math.max(-0.9, Math.min(0.9, scrollState.actXs * 0.3));
        st.pos.lerp(_stage.set(px + 0.25, 1.35, dist * 1.42), aw);
        _look.lerp(_stageL.set(px, 0.92, 0), aw);
      }
      // selfie act: the shot becomes the camera in his raised hand (acts.js)
      const SF = scrollState.selfie;
      st.selfie = SF.w > 0.001 ? SF.w * SF.w * (3 - 2 * SF.w) : 0;
      if (st.selfie > 0) {
        st.pos.lerp(SF.pos, st.selfie);
        _look.lerp(SF.look, st.selfie);
        k = Math.max(k, st.selfie); // in his hand: no lag behind it
      }
      // intro section: rise back out of the peek to a level, full-body shot (the black band
      // that comes up from the bottom covers his legs)
      if (sge > 0.001) {
        // frame him so his head sits just under the nav (10% down) and the band's top edge
        // cuts him at the hips, however tall the band is on this screen
        scrollState.growSmooth += (Math.min(0.7, Math.max(0.3, scrollState.bandTop)) - scrollState.growSmooth) * (1 - Math.exp(-dt * 8));
        const bt = scrollState.growSmooth || 0.6;
        const TOP = 2.02, CUT = 1.05;
        const H = (TOP - CUT) / (bt - 0.1);                 // world units visible top→bottom
        const d2 = (H / (2 * Math.tan((FOV * Math.PI) / 360))) * Math.max(1, 0.8 / aspect);
        const sy = TOP - 0.4 * H;
        st.pos.lerp(_stage.set(0, sy, d2), sge);
        _look.lerp(_stageL.set(0, sy, 0), sge);
      }
      // stack section: frame him, full body, inside the see-through window in its left column
      const W = scrollState.win;
      if (W.on && W.w > 10 && W.h > 10) {
        const s = Math.min(W.h / 2.25, W.w / 2.5);          // screen px per world unit (room for swinging arms)
        const V = W.H / s;                                   // world height visible on screen
        const dist2 = V / (2 * Math.tan((FOV * Math.PI) / 360));
        const cx = W.x + W.w / 2, cy = W.y + W.h / 2;
        const camX = -(cx - W.W / 2) / s, camY = 1.0 + (cy - W.H / 2) / s; // he is ~0..2 tall, centre ~1.0
        st.pos.set(camX, camY, dist2);
        _look.set(camX, camY, 0);
        k = 1; // follow the window exactly as the page scrolls
      }
      // footer: the about-section peek again – just his head over the bottom of the screen,
      // carried up with the page and rising the last bit as you reach the very bottom
      const F = scrollState.foot;
      if (F.on) {
        const fe = F.f * F.f * (3 - 2 * F.f);
        const d = dist * 0.86;
        const ppu = size.height / (2 * d * Math.tan((FOV * Math.PI) / 360)); // screen px per world unit at his head
        // fully in: head and hands up out of the strip – but never up over the footer's text:
        // st.footAdj lowers him just enough that the top of his head (or hat) sits under it
        // (measured on screen below, each frame)
        const shift = F.dy / ppu + (1 - fe) * 0.5 - 0.3 + (st.footAdj || 0);
        st.footPpu = ppu;
        st.pos.set(0.12 * Math.sin(t * 0.23), 1.77 + bob + shift, d);
        _look.set(0, 2.44 + bob * 0.5 + shift, 0);
        k = 1;
      }
      if (intro) k = 1;
      off = 0;
    } else {
      const f = aspect < 1 ? Math.min(1.4, 0.88 / aspect) : 1;
      // full body with room around him: clear of the hint above and the dock below
      st.pos.set(0, 1.4 * f, 6.6 * f);
      _look.set(0, 1.02, 0);
      off = aspect < 1 ? 0.065 : 0.1; // phones: centred in the gap between the music card and the dock
    }
    camera.position.lerp(st.pos, k);
    st.tgt.lerp(_look, k);
    st.off += (off - st.off) * k;
    camera.lookAt(st.tgt);
    // footer: where does the top of his head / hat land on screen? ease him toward sitting
    // 18px under the footer's text (only ever lower than his usual peek, never higher)
    if (view === 'hero' && scrollState.foot.on && scrollState.foot.clear > 0 && scrollState.topY) {
      camera.updateMatrixWorld();
      const sy = (1 - _top.set(0, scrollState.topY, 0).project(camera).y) * 0.5 * size.height;
      const err = (scrollState.foot.clear + 18 - sy) / (st.footPpu || 200); // + = he is too high
      st.footAdj = Math.max(0, (st.footAdj || 0) + err * (1 - Math.exp(-dt * 4)));
    }
    // selfie: wide lens and a tilted, handheld angle
    const sw = view === 'hero' ? st.selfie || 0 : 0;
    if (sw > 0) camera.rotateZ(scrollState.selfie.roll * sw);
    const fov = FOV + (scrollState.selfie.fov - FOV) * sw;
    if (camera.fov !== fov) camera.fov = fov;
    // only touch the page's styles when the value changes (a style write every frame makes the
    // browser re-check the page's styles every frame)
    const flash = view === 'hero' ? scrollState.selfie.flash.toFixed(3) : '0';
    if (st.flash !== flash) {
      st.flash = flash;
      const sh = document.querySelector('.shutter');
      if (sh) sh.style.opacity = flash;
    }
    camera.setViewOffset(size.width, size.height, 0, size.height * st.off, size.width, size.height);
    camera.updateProjectionMatrix();
    // hand over to orbit only once the glide has actually arrived (from the footer it is a long way)
    if (view === 'studio' && st.el > 0.9 && (camera.position.distanceTo(st.pos) < 0.02 || st.el > 4)) { st.settled = true; onSettled(); }
  });
  return null;
}
// The intro's black band, drawn in 3D as a plane just in front of him so his hands can rest
// on top of it. Its top edge tracks the HTML band's top edge (whose own background is clear).
function Band3D() {
  const { camera } = useThree();
  const ref = useRef();
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const bt = scrollState.bandTop; // measured this frame, before the scene updates (About.jsx)
    m.visible = scrollState.stageSmooth > 0.005 && bt < 1.05 && !scrollState.win.on;
    LEDGE_CLIP.constant = 1000;
    if (!m.visible) return;
    _bv.set(0, 1 - 2 * bt, 0.5).unproject(camera).sub(camera.position);
    const y = camera.position.y + _bv.y * ((LEDGE_Z - camera.position.z) / _bv.z);
    scrollState.ledgeY = y;
    LEDGE_CLIP.constant = -(y - 0.06); // keep what is above the edge (fists may hang just over it)
    m.position.set(0, y - 15, LEDGE_Z);
  });
  return (
    <mesh ref={ref} visible={false} renderOrder={-1}>
      <planeGeometry args={[60, 30]} />
      <meshBasicMaterial color="#000" toneMapped={false} />
    </mesh>
  );
}
const _bv = new THREE.Vector3();

// fires once the scene has drawn a few smooth frames in a row (or after 5s, whatever happens)
function SceneReady({ onReady }) {
  const s = useRef({ smooth: 0, frames: 0, t0: performance.now(), done: false });
  useFrame((_, dt) => {
    const st = s.current;
    if (st.done) return;
    st.frames++;
    st.smooth = dt < 0.06 ? st.smooth + 1 : 0;
    if ((st.frames > 2 && st.smooth >= 3) || performance.now() - st.t0 > 5000) {
      st.done = true;
      onReady();
    }
  });
  return null;
}
const _look = new THREE.Vector3();
const _stage = new THREE.Vector3();
const _stageL = new THREE.Vector3();

function Environment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.5;
    return () => {
      scene.environment = null;
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene]);
  return null;
}

function KeyLight() {
  const ref = useRef();
  useLayoutEffect(() => {
    const l = ref.current;
    const cam = l.shadow.camera;
    cam.left = -1.8; cam.right = 1.8; cam.top = 2.4; cam.bottom = -0.6;
    cam.near = 1; cam.far = 14;
    cam.updateProjectionMatrix();
    l.shadow.mapSize.set(TIER >= 2 ? 2048 : 1024, TIER >= 2 ? 2048 : 1024);
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.015;
    l.target.position.set(0, 0.9, 0);
    l.target.updateMatrixWorld();
  }, []);
  return <directionalLight ref={ref} position={[2.6, 5.2, 3.6]} intensity={2.3} castShadow />;
}

export default function App() {
  const [mode, setMode] = useState('fur');
  const [view, setView] = useState(Q.get('view') === 'play' || Q.has('code') || Q.has('move') ? 'studio' : 'hero'); // hero | studio
  const [orbit, setOrbit] = useState(false);
  // jump-in: first load waits for the title; coming back from Play he jumps in again
  // the intro waits until the 3D scene is built and drawing smoothly (building the fur blocks the
  // page for a moment); then: name rises in → he jumps in (1.7s) → name docks (3.3s)
  const [go, setGo] = useState(false);
  const [entrance, setEntrance] = useState(() => ({ t0: 1e15, delay: 1.7, style: nextJump() }));
  const startIntro = useCallback(() => {
    setGo((g) => {
      if (!g) setEntrance((e) => ({ ...e, t0: performance.now() }));
      return true;
    });
  }, []);
  useEffect(() => { const t = setTimeout(startIntro, 6000); return () => clearTimeout(t); }, [startIntro]); // never wait forever
  const seenView = useRef(view);
  useEffect(() => {
    if (view === 'hero' && seenView.current !== 'hero') setEntrance({ t0: performance.now(), delay: 1.1, style: nextJump() });
    seenView.current = view;
    if (view === 'studio') {
      // leave the main page behind cleanly: no stack window / footer peek / band clip carried into Play
      scrollState.p = scrollState.smooth = scrollState.stage = scrollState.stageSmooth = 0;
      scrollState.win.on = false; scrollState.foot.on = false; scrollState.actW = 0;
      LEDGE_CLIP.constant = 1000;
      appRef.current?.removeAttribute('data-dark'); appRef.current?.removeAttribute('data-foot');
      // the page fades out first (CSS), then goes back to the top behind the scenes
      const t = setTimeout(() => jumpTo(0), 500);
      return () => clearTimeout(t);
    }
  }, [view]);
  const [toast, setToast] = useState('');
  useEffect(() => attachSmoothScroll(scrollerRef.current), []); // glide, don't jump
  // every frame, before the scene updates: scroll the page, then measure it (About.jsx), so the
  // camera, the 3D band and the page all agree on where the page is this frame
  useEffect(() => addEffect((t) => { pumpScroll(t); scrollState.measure?.(); }), []);
  // the first scroll down from the landing screen glides to the About peek, then lets go
  useEffect(() => {
    setSnap(view === 'hero' ? () => scrollerRef.current?.clientHeight ?? null : null);
    return () => setSnap(null);
  }, [view]);
  const appRef = useRef();
  const [ready, setReady] = useState(false); // intro finished: corner labels may show
  useEffect(() => {
    if (!go) return;
    const t = setTimeout(() => setReady(true), 3800);
    return () => clearTimeout(t);
  }, [go]);
  const scrollerRef = useRef();
  const onNav = useCallback((id) => {
    if (id === 'play') { setView('studio'); return; }
    setOrbit(false);
    setView('hero');
    const sc = scrollerRef.current;
    if (sc) {
      const top = id === 'about' ? sc.clientHeight : id === 'work' ? sc.querySelector('#work')?.offsetTop ?? 0 : 0;
      smoothTo(top);
    }
  }, []);
  const [furIdx, setFurIdx] = useState(0);
  const [flowerIdx, setFlowerIdx] = useState(2);
  const [move, setMove] = useState(Q.get('move') || 'auto');
  const [style, setStyleState] = useState(localStorage.getItem('dance_style') || 'mix');
  const setStyle = useCallback((s) => { localStorage.setItem('dance_style', s); setStyleState(s); setMove('auto'); }, []);
  const [activeMove, setActiveMove] = useState('chill');
  const [bpm, setBpm] = useState(116);
  const [liveBpm, setLiveBpm] = useState(0); // detected from music, 0 = none
  const [energy, setEnergy] = useState(1);
  const [detail, setDetail] = useState(QUALITY.detail);
  const [dpr, setDpr] = useState(DBG.dpr ?? MAX_DPR);
  const detailRef = useRef(QUALITY.detail);
  detailRef.current = detail;
  const canThin = useCallback(() => detailRef.current > QUALITY.minDetail + 0.01, []);
  const onLow = useCallback(() => setDetail((d) => Math.max(QUALITY.minDetail, Math.round(d * 0.75 * 100) / 100)), []);
  // picking a move with nothing playing: start the demo beat so he has something to dance to,
  // and say where to bring your own music
  const toastT = useRef();
  const flash = useCallback((msg) => { setToast(msg); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 4200); }, []);
  const pickMove = useCallback((id) => {
    setMove(id);
    if (id !== 'auto' && !music.kind) {
      music.start('demo', { bpm }).then((ok) => flash(ok ? 'Demo beat on · add your own music in Music ↗' : 'Add a sound in Music ↗ to dance to'));
    }
  }, [bpm, flash]);
  const [burstKey, setBurstKey] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);

  const chosen = mode === 'fur' ? FUR_PRESETS[furIdx] : FLOWER_PRESETS[flowerIdx];
  // landing page: starts in his warm red/orange coat; tap him for a random costume
  const [heroLook, setHeroLook] = useState(0);
  const preset = view === 'hero' ? HERO_LOOKS[heroLook] : chosen;
  const burst = useCallback(() => setBurstKey((k) => k + 1), []);
  const shake = useCallback(() => setShakeKey((k) => k + 1), []);
  // a random costume each tap – never the one he has on
  const nextLook = useCallback(() => {
    setHeroLook((i) => (i + 1 + Math.floor(Math.random() * (HERO_LOOKS.length - 1))) % HERO_LOOKS.length);
    burst(); shake();
  }, [burst, shake]);
  // tapping him where he peeks out of the footer
  useEffect(() => {
    window.addEventListener('dancer-poke', nextLook);
    return () => window.removeEventListener('dancer-poke', nextLook);
  }, [nextLook]);
  // tapping him anywhere on the main page (not on text, links or buttons over him)
  useEffect(() => {
    const sc = scrollerRef.current;
    if (!sc || view !== 'hero') return;
    const SKIP = 'a,button,input,textarea,label,p,h1,h2,h3,h4,li,img,figure,video,nav,.pill,.menu,.work,.stack-list';
    const onHim = (e) => {
      const b = scrollState.box, c = document.querySelector('canvas')?.getBoundingClientRect();
      if (!b || !c || e.target.closest?.(SKIP)) return false;
      const x = e.clientX - c.left, y = e.clientY - c.top;
      return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
    };
    const click = (e) => { if (onHim(e)) nextLook(); };
    const move = (e) => { sc.style.cursor = onHim(e) ? 'pointer' : ''; };
    sc.addEventListener('click', click);
    sc.addEventListener('pointermove', move, { passive: true });
    return () => { sc.removeEventListener('click', click); sc.removeEventListener('pointermove', move); sc.style.cursor = ''; };
  }, [view, nextLook]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (k === 'escape') { setOrbit(false); setView('hero'); return; }
      if (k === 'f') setMode((m) => (m === 'fur' ? 'flower' : 'fur'));
      else if (['1', '2', '3', '4'].includes(k)) {
        const i = Number(k) - 1;
        if (mode === 'fur') setFurIdx(i);
        else setFlowerIdx(i);
      } else if (k === ' ') { e.preventDefault(); shake(); }
      else if (k === 'b') burst();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, burst, shake]);

  return (
    <div ref={appRef} className={'app ' + view + (ready ? ' ready' : '') + (view === 'studio' && preset.dark ? ' dark' : '')} style={view === 'studio' ? (preset.dark ? { '--bg1': '#2a2a2a', '--bg2': '#070707' } : { '--bg1': '#ffffff', '--bg2': '#e7e7e7' }) : { '--bg1': '#ffffff', '--bg2': '#ffffff' }}>
      <Sky />
      <div className="shutter" aria-hidden="true" />
      <Canvas
        shadows={DBG.shadow && QUALITY.shadows ? { type: THREE.PCFShadowMap } : false}
        dpr={dpr}
        camera={{ position: [0, 3.4, 3.1], fov: FOV, near: 0.1, far: 60 }}
        gl={{ antialias: DBG.aa && QUALITY.aa, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.localClippingEnabled = true; // particles clip at the intro band's edge
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = 1.0;
          gl.setClearColor(0x000000, 0);
        }}
      >
        <Environment />
        <CameraRig view={view} entrance={entrance} onSettled={() => setOrbit(true)} />
        {!go && <SceneReady onReady={startIntro} />}
        {view === 'hero' && <Band3D />}
        {view === 'hero' && <TickerWorld />}
        {!DBG.dpr && <AdaptiveQuality onDpr={setDpr} onLow={onLow} canThin={canThin} />}
        <RenderGate />
        <hemisphereLight args={['#ffffff', '#6d6255', 0.55]} />
        <KeyLight />
        <directionalLight position={[-4, 2.5, -1]} intensity={0.55} color="#c4d4ff" />
        <directionalLight position={[0, 3.5, -5]} intensity={1.5} color="#fff1dc" />
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[30, 30]} />
          <shadowMaterial opacity={view === 'hero' ? 0 : preset.dark ? 0.45 : 0.22} />
        </mesh>
        <Creature
          preset={preset}
          detail={detail}
          move={view === 'hero' ? 'auto' : move}
          style={view === 'hero' ? 'peek' : style}
          gaze={view === 'hero' ? 1 : 0.45}
          entrance={view === 'hero' ? entrance : null}
          bpm={bpm}
          energy={view === 'hero' ? Math.min(energy, 0.85) : energy}
          burstKey={burstKey}
          shakeKey={shakeKey}
          onStatus={setActiveMove}
        />
        {orbit && view === 'studio' && <OrbitControls
          target={[0, 1, 0]}
          enablePan={false}
          minDistance={2.2}
          maxDistance={14}
          minPolarAngle={0.35}
          maxPolarAngle={Math.PI * 0.52}
          enableDamping
        />}
      </Canvas>

      <Nav view={view === 'studio' ? 'play' : 'home'} onNav={onNav} go={go} />

      <About ref={scrollerRef} appRef={appRef} onNav={onNav} />
      <Poster onPlay={() => setView('studio')} />
      <MusicPill onNav={onNav} flash={flash} />
      {toast && <div className="toast">{toast}</div>}

      {/* studio UI stays mounted (Spotify login finishes in MusicPanel) – hidden on the landing view */}
      <div className="studio-ui" aria-hidden={view !== 'studio'}>
      <Panel
        mode={mode} setMode={setMode}
        furIdx={furIdx} setFurIdx={setFurIdx}
        flowerIdx={flowerIdx} setFlowerIdx={setFlowerIdx}
        move={move} setMove={pickMove} activeMove={activeMove}
        style={style} setStyle={setStyle}
        bpm={bpm} setBpm={setBpm} liveBpm={liveBpm}
        energy={energy} setEnergy={setEnergy}
        detail={detail} setDetail={setDetail}
        onBurst={burst} onShake={shake}
      />
      <MusicPanel onLive={setLiveBpm} />
      </div>
    </div>
  );
}
