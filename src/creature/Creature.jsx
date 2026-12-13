import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { createRig, attachBody, NUM_BONES } from './skeleton';
import { DanceController } from './dance';
import { entranceFrame, JUMPS } from './entrance.js';
import { scrollState, LEDGE_Z, LEDGE_CLIP } from '../scrollState.js';
import { music } from '../music/MusicEngine.js';
import { applyPose } from './pose';
import { buildLook, makeShared } from './looks';
import { Debris } from './debris';
import { BoneDynamics } from './dynamics';
import { Acts } from './acts.js';
import { makeHat, isChristmas } from './hat.js';
import { QUALITY } from '../perf.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _n = new THREE.Vector3();
const _n2 = new THREE.Vector3();
const _P = new THREE.Vector3();
const _N = new THREE.Vector3();
const _v = new THREE.Vector3();
const _hb = new THREE.Vector3();
const _prev = new THREE.Vector3();
const _col = new THREE.Color();
const DBGQ = new URLSearchParams(location.search);

function makeBlob() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(0.5, 'rgba(0,0,0,0.25)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = -1;
  m.raycast = () => {};
  return m;
}

// size and seat the hat to the coat he's wearing: thick fur makes his head much bigger than
// flowers do (his head shell is ~0.2 round, its top ~0.36 above the head bone)
function fitHat(hat, look) {
  const coat = look ? look.surfaceOffset : 0.14;
  const head = 0.2 + coat;
  const k = 0.82 * (head / 0.34);
  hat.scale.setScalar(k);
  hat.position.set(0, 0.36 + coat - 0.11 * k, -0.02);
}

export default function Creature({ preset, detail, move, style = 'mix', gaze = 0.5, entrance = null, bpm, energy, burstKey, shakeKey, onStatus }) {
  const rig = useMemo(() => createRig(), []);
  // December: a fluffy Santa hat on his head (hat.js)
  const hat = useMemo(() => (isChristmas() ? makeHat(Math.sqrt(QUALITY.detail)) : null), []);
  useEffect(() => {
    if (!hat) return;
    const head = rig.bones.find((b) => b.name === 'head');
    hat.rotation.set(-0.12, 0, -0.18);  // worn at a jaunty angle
    fitHat(hat, st.current?.look); // st is set up below; effects run after it
    head.add(hat);
    return () => head.remove(hat);
  }, [hat, rig]);
  const shared = useMemo(() => makeShared(NUM_BONES), []);
  const looksRoot = useMemo(() => new THREE.Group(), []);
  const dance = useMemo(() => {
    const d = new DanceController();
    if (DBGQ.has('beat')) d.fixed = Number(DBGQ.get('beat')); // debug: freeze the pose at a beat
    return d;
  }, []);
  const dynamics = useMemo(() => new BoneDynamics(rig), [rig]);
  const debris = useMemo(() => ({ petal: new Debris('petal', 1600), fluff: new Debris('fluff', 1200) }), []);
  const blob = useMemo(() => makeBlob(), []);
  const acts = useMemo(() => new Acts(), []);
  if (import.meta.env.DEV) { window.__acts = acts; window.__ss = scrollState; }
  const three = useThree();
  if (import.meta.env.DEV) window.__cr = { rig, dance, dynamics, shared, three };
  useMemo(
    () => attachBody(rig, DBGQ.has('core') ? new THREE.MeshStandardMaterial({ color: '#c9b8a6', roughness: 0.8, clippingPlanes: [LEDGE_CLIP] }) : null),
    [rig]
  );

  const st = useRef(null);
  if (!st.current) {
    st.current = {
      look: null, key: null, phase: 'in', grow: 0, time: 0, shake: 0,
      emitAcc: 0, energySm: 0, musicE: 1, burst: false, cache: new Map(), lastActive: '',
      ptr: { target: new THREE.Vector3(0, -10, 0), pos: new THREE.Vector3(0, -10, 0), vel: new THREE.Vector3(), active: false, str: 0, click: null },
    };
  }
  const props = useRef();
  props.current = { preset, detail, move, style, gaze, entrance, bpm, energy, onStatus };

  useEffect(() => { if (burstKey) st.current.burst = true; }, [burstKey]);
  useEffect(() => { if (shakeKey) st.current.shake = 1; }, [shakeKey]);
  // the mouse anywhere on the page (UI included) – the head follows it
  useEffect(() => {
    const S = st.current;
    S.mouse = { x: 0, y: 0.2, sx: 0, sy: 0.2 };
    const onMove = (e) => {
      S.mouse.x = (e.clientX / innerWidth) * 2 - 1;
      S.mouse.y = 1 - (e.clientY / innerHeight) * 2;
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);
  useEffect(() => () => {
    for (const l of st.current.cache.values()) l.dispose();
    debris.petal.dispose();
    debris.fluff.dispose();
    shared.dispose();
  }, [debris, shared]);

  function skinPoint(s, i, outP, outN) {
    const M = shared.mats;
    const ma = M[s.bones[i * 2]], mb = M[s.bones[i * 2 + 1]], w = s.weight[i];
    _a.fromArray(s.pos, i * 3).applyMatrix4(ma);
    _b.fromArray(s.pos, i * 3).applyMatrix4(mb);
    outP.copy(_b).lerp(_a, w);
    _n.fromArray(s.nrm, i * 3).transformDirection(ma);
    _n2.fromArray(s.nrm, i * 3).transformDirection(mb);
    outN.copy(_n2).lerp(_n, w).normalize();
  }

  function emit(look, count, power, near = null, radius = 0.25) {
    if (!look?.sample) return;
    const s = look.sample;
    const d = look.kind === 'fur' ? debris.fluff : debris.petal;
    let spawned = 0;
    for (let tries = 0; spawned < count && tries < count * (near ? 12 : 1); tries++) {
      const i = (Math.random() * s.count) | 0;
      skinPoint(s, i, _P, _N);
      if (near && _P.distanceToSquared(near) > radius * radius) continue;
      const bv = dynamics.vel[s.bones[i * 2]];
      _P.addScaledVector(_N, look.surfaceOffset * (0.4 + Math.random() * 0.6));
      const out = (0.25 + Math.random() * 0.6) * power;
      d.spawn(
        _P.x, _P.y, _P.z,
        bv.x * 0.8 + _N.x * out + (Math.random() - 0.5) * 0.4 * power,
        bv.y * 0.8 + _N.y * out + 0.35 * power,
        bv.z * 0.8 + _N.z * out + (Math.random() - 0.5) * 0.4 * power,
        look.particleSize * (0.7 + Math.random() * 0.6)
      );
      spawned++;
    }
  }

  // keep: an auto-quality change of the same coat (fewer strands): swap it in place, no
  // shedding and growing back in (that read as his fur dropping out for no reason)
  function swapIn(S, P, keep = false) {
    if (S.look) looksRoot.remove(S.look.group);
    const key = P.preset.id + '@' + P.detail;
    let look = S.cache.get(key);
    if (!look) {
      look = buildLook(P.preset, P.detail, shared);
      S.cache.set(key, look);
      // keep GPU memory bounded
      if (S.cache.size > 6) {
        for (const [k, l] of S.cache) {
          if (k !== key) { l.dispose(); S.cache.delete(k); break; }
        }
      }
    }
    if (!DBGQ.has('nolook')) looksRoot.add(look.group);
    if (DBGQ.has('basic')) look.group.traverse((o) => o.isMesh && (o.material.envMap = null, o.material.lights = false, o.receiveShadow = false));
    S.look = look;
    if (hat) fitHat(hat, look);
    S.key = key;
    if (!keep) {
      S.phase = 'in';
      S.grow = 0;
    }
    (look.kind === 'fur' ? debris.fluff : debris.petal).setPalette(look.particleColors);
  }

  useFrame((state, rawDt) => {
    const S = st.current;
    const P = props.current;
    // up to 1/20s a frame: capped at 1/30 he danced in slow motion whenever a phone dropped
    // under 30fps (the springs below sub-step, so a longer frame stays stable)
    const dt = Math.min(Math.max(rawDt, 1e-4), 1 / 20);
    S.time += dt;
    shared.u.uTime.value = S.time;

    // ---- look switching: shrink out (shedding) -> grow in from the feet up
    const want = P.preset.id + '@' + P.detail;
    if (!S.look) swapIn(S, P);
    else if (want !== S.key && S.phase !== 'out' && want.split('@')[0] === S.key.split('@')[0]) swapIn(S, P, true);
    else if (want !== S.key && S.phase !== 'out') {
      S.phase = 'out';
      emit(S.look, 260, 1.8);
    }
    if (S.phase === 'out') {
      S.grow -= dt * 2.6;
      if (S.grow <= 0) swapIn(S, P);
    } else if (S.phase === 'in') {
      S.grow += dt * 0.8;
      if (S.grow >= 1.25) { S.grow = 1.25; S.phase = 'idle'; }
    }
    shared.u.uGrow.value = Math.max(0, S.grow);

    // ---- dance
    S.shake = Math.max(0, S.shake - dt / 1.6);
    const m = music.update(performance.now() / 1000);
    const live = m && !m.silent;
    // music: amplitude follows loudness, quiet passages calm the dance down
    S.musicE += ((live ? 0.4 + 0.8 * m.energy : m ? 0.35 : 1) - S.musicE) * (1 - Math.exp(-dt * 3));
    // no music playing (or it has gone quiet for a moment) → he just stands and breathes
    S.quietT = live && m.conf > 0.05 ? 0 : (S.quietT ?? 9) + dt;
    // no music playing → he just stands and breathes; except on the intro "stage", where he dances
    const onStage = P.entrance && scrollState.stageSmooth > 0.4;
    // on Play, a move you pick always plays (at the Tempo slider's speed when there is no music)
    const idle = S.quietT > 1.2 && !onStage && !(!P.entrance && P.move !== 'auto');
    const pose = idle
      ? dance.update(dt, 'idle', P.bpm, 1, null, P.style)
      : dance.update(dt, P.move, P.bpm, P.energy * S.musicE, m, P.entrance && scrollState.foot.on ? 'stage' : P.entrance && scrollState.win.on ? 'mix' : onStage ? 'stage' : P.style); // full body in the stack window
    // landing page: every so often he does a little act (acts.js); scrolling fades it out
    // so he glides into the peek pose
    const fadeA = scrollState.win.on || scrollState.foot.on ? 0 : 1 - Math.min(1, Math.max(0, (scrollState.smooth - 0.02) / 0.2)) * 1;
    const act = acts.update(dt, pose, !!(P.entrance && P.entrance.over), (P.entrance ? 1 : 0) * fadeA * (1 - Math.min(1, scrollState.stageSmooth * 4)), state.size.width / state.size.height);
    if (act.w < 0.001) pose.handT = null;
    if (live && m.kick > 0.01) {
      // bounce on every kick drum
      const k = m.kick * Math.min(1.2, P.energy);
      pose.hip[1] -= 0.035 * k;
      pose.chest[0] += 0.07 * k;
      pose.head[0] += 0.09 * k;
    }
    if (live && m.snare > 0.01) {
      // snare / clap: chest pops, shoulders lift
      const s = m.snare * Math.min(1.2, P.energy);
      pose.chest[0] -= 0.07 * s;
      pose.neck[0] -= 0.05 * s;
      pose.armL[2] += 0.12 * s;
      pose.armR[2] -= 0.12 * s;
    }
    if (S.shake > 0) {
      const k = Math.sin(Math.PI * S.shake);
      const w = S.time * 27;
      pose.hipR[1] += 0.22 * k * Math.sin(w);
      pose.chest[1] += 0.45 * k * Math.sin(w + 0.8);
      pose.neck[1] += 0.3 * k * Math.sin(w + 1.4);
      pose.head[1] += 0.45 * k * Math.sin(w + 2.0);
      pose.armL[2] += 0.35 * k * Math.sin(w + 1.0);
      pose.armR[2] -= 0.35 * k * Math.sin(w + 1.0);
      pose.hip[1] -= 0.04 * k;
    }
    // ---- entrance: jump in from below the screen (styles in entrance.js)
    let jy = 0, gazeK = 1, waiting = false;
    const E = P.entrance;
    if (E && !E.over) {
      const t = DBGQ.has('jt') ? Number(DBGQ.get('jt')) : (performance.now() - E.t0) / 1000 - E.delay;
      waiting = t < 0; // still out of sight below the screen, waiting for his cue
      const info = entranceFrame(E.style, t, pose, S.entInfo || (S.entInfo = {}));
      if (!info) { E.over = true; E.dip = 0; }
      else {
        jy = info.y;
        gazeK = 1 - info.weight * 0.85;
        E.dip = info.landed ? Math.max(0, -0.07 - pose.hip[1]) : 0; // how far he has crouched – the camera follows
        if (info.landed && !E.landedAt) {
          E.landedAt = performance.now();
          const J = JUMPS[E.style] || JUMPS.pop;
          emit(S.look, J.burst, E.style === 'hero' ? 2.8 : 2.2);
          dynamics.kick(rig.bones[2].getWorldPosition(_v), _n.set(0, 1, 0), E.style === 'hero' ? 4 : 3);
        } else if (!info.landed && t > 0 && Math.random() < 0.4) emit(S.look, 3, 0.7);
      }
    }
    // scrolled down: he leans up to the bottom edge of the screen and grips it, peeking over
    const FT = scrollState.foot;
    const pk = E ? Math.max(scrollState.smooth * (1 - scrollState.stageSmooth), FT.on ? 0.35 + 0.65 * FT.f : 0) : 0; // and again at the footer
    if (pk > 0.002) {
      const w = pk * pk * (3 - 2 * pk);
      const L = (key, x, y, z) => { const a = pose[key]; a[0] += (x - a[0]) * w; a[1] += (y - a[1]) * w; a[2] += (z - a[2]) * w; };
      // hands wide on either side, well clear of the face
      L('armL', 0, -0.6, 0.2); L('foreL', 0, -0.45, 1.05); L('handL', 0, 0, -0.9);
      L('armR', 0, 0.6, -0.2); L('foreR', 0, 0.45, -1.05); L('handR', 0, 0, 0.9);
      L('spine', 0.08, pose.spine[1], 0); L('chest', 0.1, pose.chest[1], 0);
      pose.hip[1] += 0.03 * w;
    }
    // intro band: he leans on its top edge, hands resting on it in front of the black
    {
      const st = scrollState.stageSmooth, bt = scrollState.bandTop;
      const lw0 = E ? Math.min(1, Math.max(0, (st - 0.3) / 0.6)) * Math.min(1, Math.max(0, (1 - bt) / 0.25)) * Math.min(1, Math.max(0, (bt - 0.36) / 0.14)) : 0; // lets go as the band carries on up past him
      const lw = lw0 * lw0 * (3 - 2 * lw0);
      pose.ledge = pose.ledge || { w: 0, y: 1.15, z: LEDGE_Z };
      pose.ledge.w = lw; pose.ledge.y = scrollState.ledgeY; pose.ledge.z = LEDGE_Z;
      if (lw > 0.002) {
        const L = (key, x, y, z) => { const a = pose[key]; a[0] += (x - a[0]) * lw; a[1] += (y - a[1]) * lw; a[2] += (z - a[2]) * lw; };
        pose.spine[0] += 0.14 * lw; pose.chest[0] += 0.2 * lw; // lean onto it
        L('handL', 0, 0, -0.6); L('handR', 0, 0, 0.6);           // fingers curl over the edge
      }
    }
    rig.root.position.set(act.root.x, jy + act.root.y, act.root.z);
    scrollState.actW = act.wide === false ? 0 : act.w; scrollState.actX = act.root.x; // the camera widens out and follows
    rig.root.rotation.x = act.root.rx;
    gazeK *= 1 - 0.85 * act.w;
    // no visible floor in the stack window / footer: don't flatten the fur under his feet there
    // the floor stays on the ground when he jumps / flips (it only follows him while he rises from below it)
    shared.u.uFloor.value = scrollState.win.on || scrollState.foot.on ? -5 : 0.006 + Math.min(0, jy);

    // gaze: turn neck + head (and a little chest) towards the mouse
    if (P.gaze > 0 && S.mouse && gazeK > 0.01) {
      const mo = S.mouse;
      const k = 1 - Math.exp(-dt * 7);
      mo.sx += (mo.x - mo.sx) * k;
      mo.sy += (mo.y - mo.sy) * k;
      const yaw = Math.max(-1, Math.min(1, mo.sx)) * 0.95 * P.gaze * gazeK;
      const pitch = -Math.max(-1, Math.min(1, mo.sy - 0.35)) * 0.5 * P.gaze * gazeK;
      pose.chest[1] += yaw * 0.18;
      pose.neck[1] += yaw * 0.37;
      pose.head[1] += yaw * 0.45;
      pose.neck[0] += pitch * 0.4;
      pose.head[0] += pitch * 0.6;
      pose.head[2] -= yaw * 0.08;
    }
    applyPose(rig, pose);
    acts.place(rig, state.camera, dt);
    // the hat eases after his head, so it must follow where the head is *this* frame (before,
    // it read last frame's: on the first frames it flashed up where he stands, then dropped
    // out of sight). While he waits below the screen to jump in, it stays hidden.
    if (hat) {
      hat.visible = !waiting;
      rig.root.updateMatrixWorld();
      hat.userData.update(dt);
    }

    // where he is on screen (canvas px), so a tap on him can change his coat (App.jsx)
    {
      const cam = state.camera, W = state.size.width, H = state.size.height;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < NUM_BONES; i++) {
        rig.bones[i].getWorldPosition(_hb).project(cam);
        const sx = (_hb.x + 1) * 0.5 * W, sy = (1 - _hb.y) * 0.5 * H;
        if (sx < x0) x0 = sx; if (sx > x1) x1 = sx;
        if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
      }
      const d = rig.bones[0].getWorldPosition(_hb).distanceTo(cam.position);
      const pad = 0.42 * (H / (2 * d * Math.tan((cam.fov * Math.PI) / 360))); // his fur reaches ~0.4 out
      scrollState.box = { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad * 0.4 };
      // top of his head with its coat, world height (the hat writes its own top instead)
      if (!hat) scrollState.topY = rig.bones.find((b) => b.name === 'head').getWorldPosition(_hb).y + 0.36 + (st.current.look?.surfaceOffset ?? 0.14);
    }

    // ---- GPU skin matrices + secondary motion
    for (let i = 0; i < NUM_BONES; i++) {
      shared.mats[i].multiplyMatrices(rig.bones[i].matrixWorld, rig.bindInv[i]);
    }
    dynamics.update(dt, shared.mats, shared.dyn);
    shared.upload();

    // ---- pointer (ruffle)
    const ptr = S.ptr;
    ptr.str += ((ptr.active ? 1 : 0) - ptr.str) * (1 - Math.exp(-dt * 8));
    _prev.copy(ptr.pos);
    if (ptr.pos.y < -5) ptr.pos.copy(ptr.target);
    ptr.pos.lerp(ptr.target, 1 - Math.exp(-dt * 25));
    _v.subVectors(ptr.pos, _prev).divideScalar(dt);
    if (_v.lengthSq() > 36) _v.setLength(6);
    ptr.vel.lerp(_v, 0.3);
    shared.u.uPointer.value.copy(ptr.pos);
    shared.u.uPointerVel.value.copy(ptr.vel);
    shared.u.uPointerStr.value = ptr.str;

    // ---- shedding
    S.energySm += (dynamics.energy - S.energySm) * (1 - Math.exp(-dt * 3));
    if (S.look && S.phase !== 'out') {
      const growK = Math.min(1, S.grow);
      const rate =
        S.look.emit * growK *
        (1.2 + Math.max(0, S.energySm - 2.5) * 4 + S.shake * 90 + ptr.str * Math.min(ptr.vel.length(), 4) * 10);
      S.emitAcc += rate * dt;
      const k = Math.floor(S.emitAcc);
      S.emitAcc -= k;
      if (k > 0) emit(S.look, Math.min(k, 40), 1);
    }
    if (m && m.hit && S.look && S.phase !== 'out') {
      emit(S.look, Math.round(6 + 10 * m.kick * P.energy), 0.9 + 0.6 * m.kick);
      dynamics.kick(rig.bones[2].getWorldPosition(_v), _n.set(0, 1, 0), 0.7 + m.kick);
    }
    if (ptr.click) {
      const { point, dir } = ptr.click;
      emit(S.look, 70, 1.6, point, 0.3);
      dynamics.kick(point, dir, 4);
      ptr.click = null;
    }
    if (S.burst) {
      S.burst = false;
      emit(S.look, 320, 2.4);
      dynamics.kick(rig.bones[2].getWorldPosition(_v), _n.set(0, 1, 0), 3);
    }
    debris.petal.update(dt, S.time);
    debris.fluff.update(dt, S.time);

    // ---- cosmetics
    const hp = rig.bones[0].getWorldPosition(_v);
    // contact shadow: stays on the floor, shrinks and fades as he leaves it
    const air = Math.max(0, rig.root.position.y);
    blob.position.set(hp.x, 0.003, hp.z);
    const bs = (1.3 + Math.min(0, hp.y - 0.88) * 2) * (1 - 0.45 * Math.min(1, air / 1.2));
    blob.scale.set(bs, bs * 0.8, 1);
    // …and there is none while he is down below the floor (waiting to jump in from under the
    // screen): it fades in only as he comes up to it
    const under = Math.min(1, Math.max(0, 1 + rig.root.position.y / 0.4));
    blob.visible = !waiting && under > 0.001;
    blob.material.opacity = Math.max(0, 1 - air / 1.1) * under;

    if (P.onStatus && dance.active !== S.lastActive) {
      S.lastActive = dance.active;
      P.onStatus(dance.active);
    }
  });

  const onPointerMove = (e) => {
    e.stopPropagation();
    st.current.ptr.target.copy(e.point);
    st.current.ptr.active = true;
    document.body.style.cursor = 'grab';
  };
  const onPointerOut = () => {
    st.current.ptr.active = false;
    document.body.style.cursor = '';
  };
  const onClick = (e) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    st.current.ptr.click = { point: e.point.clone(), dir: e.ray.direction.clone() };
  };

  return (
    <>
      <primitive object={rig.root} onPointerMove={onPointerMove} onPointerOut={onPointerOut} onClick={onClick} />
      <primitive object={looksRoot} />
      <primitive object={debris.petal.mesh} />
      <primitive object={debris.fluff.mesh} />
      <primitive object={blob} />
      <primitive object={acts.group} />
    </>
  );
}
