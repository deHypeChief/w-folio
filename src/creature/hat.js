import * as THREE from 'three';
import { LEDGE_CLIP, scrollState } from '../scrollState.js';

// A fluffy Santa hat he wears through December (Creature.jsx puts it on his head bone).
// Soft red velvet that folds over and hangs down the side, a white fur brim and pompom (fur like
// his own). The cloth is simulated: it swings, bounces and settles as he moves.

export const isChristmas = () => {
  const q = new URLSearchParams(location.search).get('hat'); // dev: ?hat=1 / ?hat=0
  if (import.meta.env.DEV && q !== null) return q === '1';
  return new Date().getMonth() === 11;
};

// a little value noise, for the lumpy fluff
function h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function n3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  let r = 0;
  for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++)
    r += h3(xi + dx, yi + dy, zi + dz) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
  return r * 2 - 1;
}
// push every vertex out along its normal by layered noise: soft cotton-wool lumps
function fluff(geo, amt, freq) {
  const p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i);
    const d = n3(v.x * freq, v.y * freq, v.z * freq) * 0.6 + n3(v.x * freq * 2.7, v.y * freq * 2.7, v.z * freq * 2.7) * 0.4;
    v.addScaledVector(m, amt * (0.5 + 0.5 * d));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
// fine fibre bump for the fluff
function fibreTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * Math.PI, l = 3 + Math.random() * 6;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.35)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 2);
  return t;
}

// soft velvet: fine pile noise plus faint vertical crush marks
function velvetTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256), d = img.data;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const v = 128 + 40 * n3(x * 0.15, y * 0.15, 3) + 22 * n3(x * 0.6, y * 0.08, 7) + 18 * (h3(x, y, 1) - 0.5);
    const o = (y * 256 + x) * 4;
    d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  return t;
}
// White fur like his own: flat strands that always face the camera, taper to a point, droop
// with gravity, curl a little, lean together in locks and run from a soft grey root to a white
// tip (the same recipe as his fur shader, on a fixed surface). sample(i) → [position, normal]
const RIB = (() => {
  const pos = [], idx = [], SEGS = 6;
  for (let i = 0; i <= SEGS; i++) pos.push(-0.5, i / SEGS, 0, 0.5, i / SEGS, 0);
  for (let i = 0; i < SEGS; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
})();
const ROOT_STATIC = /* glsl */ `
attribute vec3 aRoot; attribute vec3 aNorm; attribute vec3 aTan;
#define HF_ROOT vec3 hfR0 = aRoot; vec3 hfN0 = aNorm; vec3 hfT0 = aTan;
`;
// roots on a moving surface: its positions/normals live in two float textures (x along the
// ring, y along the tube); each strand sits at a fixed spot (aCell) and follows the cloth
const ROOT_SURFACE = /* glsl */ `
attribute vec2 aCell; uniform sampler2D uPosTex; uniform sampler2D uNrmTex;
vec3 hfFetch(sampler2D t, vec2 c) {
  ivec2 sz = textureSize(t, 0) - 1;
  ivec2 i0 = clamp(ivec2(floor(c)), ivec2(0), sz), i1 = min(i0 + 1, sz);
  vec2 f = fract(c);
  return mix(mix(texelFetch(t, i0, 0).xyz, texelFetch(t, ivec2(i1.x, i0.y), 0).xyz, f.x),
             mix(texelFetch(t, ivec2(i0.x, i1.y), 0).xyz, texelFetch(t, i1, 0).xyz, f.x), f.y);
}
#define HF_ROOT vec3 hfR0 = hfFetch(uPosTex, aCell); vec3 hfN0 = normalize(hfFetch(uNrmTex, aCell)); \
  vec3 hfT0 = hfFetch(uPosTex, aCell + vec2(0.0, 1.0)) - hfR0; hfT0 = normalize(hfT0 - hfN0 * dot(hfT0, hfN0) + 1e-6);
`;
const FUR_VERT = /* glsl */ `
attribute vec4 aRand; attribute vec3 aPar;
attribute vec3 aColA; attribute vec3 aColB;
uniform float uTime; uniform float uLen; uniform float uWidth; uniform float uCurl; uniform float uCurlFreq;
uniform float uGrav; uniform float uWig; uniform float uRootDark;
varying vec3 vHfCol;
vec3 hfStrand(float t, vec3 P, vec3 Dir, vec3 T, vec3 B, vec3 G, float len) {
  float tt = t * t;
  float ang = t * uCurlFreq + aRand.y * 6.2831853;
  vec3 p = P + Dir * (len * t);
  p += G * (uGrav * len * tt);
  p += (T * cos(ang) + B * sin(ang)) * (uCurl * len * t);
  float w = uTime * 1.6 + aRand.z * 12.0;
  p += (T * sin(w + P.y * 9.0) + B * cos(w * 1.27 + P.x * 9.0)) * (uWig * len * tt * 0.12);
  return p;
}`;
const FUR_MAIN = /* glsl */ `
  mat4 hfInv = inverse(modelMatrix);
  vec3 hfCam = (hfInv * vec4(cameraPosition, 1.0)).xyz;
  vec3 hfG = normalize((hfInv * vec4(0.0, -1.0, 0.0, 0.0)).xyz); // real down, however the hat tilts
  HF_ROOT
  vec3 hfN = hfN0;
  float hfA = aRand.x * 6.2831853;
  vec3 hfB0 = cross(hfN, hfT0);
  vec3 hfT = hfT0 * cos(hfA) + hfB0 * sin(hfA);
  vec3 hfB = cross(hfN, hfT);
  vec3 hfDir = normalize(hfN + hfT * aPar.z);
  float hfLen = aPar.x * uLen;
  float hft = position.y;
  vec3 hfP = hfStrand(hft, hfR0, hfDir, hfT, hfB, hfG, hfLen);
  float hft2 = hft < 0.9 ? hft + 0.1 : hft - 0.1;
  vec3 hfQ = hfStrand(hft2, hfR0, hfDir, hfT, hfB, hfG, hfLen);
  vec3 hfS = normalize((hft < 0.9 ? hfQ - hfP : hfP - hfQ) + 1e-6);
  vec3 hfV = normalize(hfCam - hfP);
  vec3 hfW = cross(hfS, hfV);
  float hfWl = length(hfW);
  hfW = hfWl > 1e-4 ? hfW / hfWl : hfT;
  vec3 hfPos = hfP + hfW * (position.x * aPar.y * uWidth * pow(max(1.0 - hft, 0.0), 0.75));
  vec3 objectNormal = normalize(hfN * 0.8 + hfS * 0.3 + hfV * 0.2);
  vHfCol = mix(aColA, aColB, smoothstep(0.45, 1.0, hft)) * mix(uRootDark, 1.0, smoothstep(0.0, 0.8, hft));
`;
function hatFur(count, sample, o, clip, time) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = RIB.index;
  g.setAttribute('position', RIB.attributes.position);
  g.instanceCount = count;
  const A = (n) => new Float32Array(count * n);
  const root = A(3), nrm = A(3), tan = A(3), rand = A(4), par = A(3), ca = A(3), cb = A(3), cells = A(2);
  const pal = (o.palette || ['#f6f3ec', '#ffffff', '#ebe7df', '#fbf9f4']).map((c) => new THREE.Color(c));
  const tip = new THREE.Color(o.tip || '#ffffff'), c = new THREE.Color(), t = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const cs = o.clump ?? 22;
  for (let i = 0; i < count; i++) {
    const [P, N, cell] = sample(i);
    if (cell) cells.set(cell, i * 2);
    P.toArray(root, i * 3); N.toArray(nrm, i * 3);
    t.crossVectors(N, Math.abs(N.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : up).normalize().toArray(tan, i * 3);
    // locks: neighbours share lean direction, curl phase and length
    const lA = 0.5 + 0.5 * n3(P.x * cs + 3.1, P.y * cs - 7.7, P.z * cs + 1.3);
    const lB = 0.5 + 0.5 * n3(P.x * cs - 11.2, P.y * cs + 5.4, P.z * cs - 2.6);
    rand.set([(lA * 3 + (Math.random() - 0.5) * 0.25) % 1, (lB * 2.5 + (Math.random() - 0.5) * 0.1) % 1, Math.random(), Math.random()], i * 4);
    par.set([(1 - 0.45 * Math.random()) * (0.8 + 0.4 * lB), 0.7 + 0.6 * Math.random(), o.lean], i * 3);
    c.copy(pal[Math.floor(Math.random() * pal.length)]).toArray(ca, i * 3);
    c.lerp(tip, o.tipMix ?? 0.5).toArray(cb, i * 3);
  }
  const I = (arr, n) => new THREE.InstancedBufferAttribute(arr, n);
  if (o.surface) g.setAttribute('aCell', I(cells, 2));
  else { g.setAttribute('aRoot', I(root, 3)); g.setAttribute('aNorm', I(nrm, 3)); g.setAttribute('aTan', I(tan, 3)); }
  g.setAttribute('aRand', I(rand, 4)); g.setAttribute('aPar', I(par, 3));
  g.setAttribute('aColA', I(ca, 3)); g.setAttribute('aColB', I(cb, 3));
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide, clippingPlanes: clip });
  const U = {
    uTime: time, uLen: { value: o.len }, uWidth: { value: o.width * (o.thick || 1) }, uCurl: { value: o.curl }, uCurlFreq: { value: o.curlFreq },
    uGrav: { value: o.gravity }, uWig: { value: o.wiggle ?? 0.8 }, uRootDark: { value: o.rootDark ?? 0.62 }, uRim: { value: o.rim ?? 0.35 },
    ...(o.surface ? { uPosTex: { value: o.surface.pos }, uNrmTex: { value: o.surface.nrm } } : {}),
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + (o.surface ? ROOT_SURFACE : ROOT_STATIC) + FUR_VERT)
      .replace('#include <beginnormal_vertex>', FUR_MAIN)
      .replace('#include <begin_vertex>', 'vec3 transformed = hfPos;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHfCol;\nuniform float uRim;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vHfCol, opacity );')
      .replace('#include <opaque_fragment>', 'outgoingLight += vHfCol * uRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'hatfur-strands' + (o.surface ? '-surf' : '');
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.userData.noShadow = true;
  return mesh;
}

// k: share of the full strand count this device can afford (1 = desktop, ~0.3 = phone);
// fewer strands come out a little thicker so the hat still reads just as furry
export function makeHat(k = 1) {
  k = Math.min(1, Math.max(0.2, k));
  const n = (c) => Math.round(c * k);
  const thick = 1 / Math.sqrt(k);
  const clip = [LEDGE_CLIP];
  const fibre = fibreTex();
  const white = new THREE.MeshPhysicalMaterial({ color: '#fbfaf6', roughness: 1, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.35, bumpMap: fibre, bumpScale: 1.4, clippingPlanes: clip });
  const velvet = velvetTex();
  const red = new THREE.MeshPhysicalMaterial({
    color: '#8e0a14', roughness: 1, specularIntensity: 0.08, sheen: 1, sheenColor: new THREE.Color('#ff5a60'), sheenRoughness: 0.8,
    bumpMap: velvet, bumpScale: 1.2, side: THREE.DoubleSide, clippingPlanes: clip,
  });

  const g = new THREE.Group();
  g.name = 'santa-hat';
  const furTime = { value: 0 };

  // ---- the red cloth: ONE tube from the brim to the tip (no joints, nothing to split) ----------
  // Its rest shape: straight up for the stiff bit that sits on his head, then it folds over and
  // hangs down the side, the pompom just below the brim.
  const R = 0.3, RT = 0.18, LH = 0.22, LEN = 1.0, LT = LH + LEN;
  // cloth rebuilt every frame: lighter on phones. SEG must be a multiple of 12 (the physics links)
  const SEG = k < 0.6 ? 36 : 48, RAD = k < 0.6 ? 26 : 40, ds = LT / SEG;
  const theta = (s) => (s <= LH ? 0 : 2.75 * Math.pow(Math.min(1, (s - LH) / LEN / 0.55), 1.1));
  const REST = [new THREE.Vector3()];
  for (let i = 1; i <= SEG; i++) {
    const th = theta((i - 0.5) * ds);
    REST.push(REST[i - 1].clone().add(new THREE.Vector3(Math.sin(th) * ds, Math.cos(th) * ds, -0.05 * ds * (th > 0 ? 1 : 0))));
  }
  const radius = (s) => (s <= LH ? THREE.MathUtils.lerp(R, RT, s / LH) : THREE.MathUtils.lerp(RT, 0.03, Math.pow((s - LH) / LEN, 0.6)));
  const clothGeo = new THREE.BufferGeometry();
  const cpos = new Float32Array((SEG + 1) * (RAD + 1) * 3), cuv = [], cidx = [];
  for (let i = 0; i <= SEG; i++) for (let j = 0; j <= RAD; j++) cuv.push(j / RAD, i / SEG);
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
    const a0 = i * (RAD + 1) + j, a1 = a0 + RAD + 1;
    cidx.push(a0, a0 + 1, a1, a1, a0 + 1, a1 + 1);
  }
  clothGeo.setAttribute('position', new THREE.BufferAttribute(cpos, 3));
  clothGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cuv, 2));
  clothGeo.setIndex(cidx);
  const T = new THREE.Vector3(), Bn = new THREE.Vector3(), Nn = new THREE.Vector3(), q = new THREE.Vector3();
  const Tp = new THREE.Vector3(), Tn = new THREE.Vector3(), Kd = new THREE.Vector3(), off = new THREE.Vector3();
  const tube = (P) => {
    Bn.set(0, 0, 1);
    for (let i = 0; i <= SEG; i++) {
      const sA = i * ds, k = Math.max(0, (sA - LH) / LEN);
      T.copy(P[Math.min(SEG, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
      Bn.addScaledVector(T, -Bn.dot(T)).normalize(); // parallel transport: never twists
      Nn.crossVectors(T, Bn);
      const r = radius(sA);
      // how tight it bends here: the inside of a bend squashes softly, never folds through itself
      Tp.copy(P[i]).sub(P[Math.max(0, i - 1)]);
      Tn.copy(P[Math.min(SEG, i + 1)]).sub(P[i]);
      const L2 = (Tp.length() + Tn.length()) / 2 || 1e-6;
      Kd.copy(Tn.normalize()).sub(Tp.normalize()).divideScalar(L2);
      const kap = Kd.length(), lim = kap > 1e-3 ? 0.7 / kap : 1e9;
      if (kap > 1e-3) Kd.divideScalar(kap);
      for (let j = 0; j <= RAD; j++) {
        const ph = (j / RAD) * Math.PI * 2;
        // soft velvet folds: gentle ripples round it
        const ripple = 1 + (sA <= LH ? 0.035 * Math.sin(Math.PI * sA / LH) : 0.05 * Math.sin(Math.PI * Math.min(1, k * 1.6)))
          * (Math.sin(ph * 6 + sA * 14) * 0.6 + Math.sin(ph * 11 - sA * 23) * 0.4);
        off.copy(Nn).multiplyScalar(Math.cos(ph) * r * ripple).addScaledVector(Bn, Math.sin(ph) * r * ripple);
        const d = kap > 1e-3 ? off.dot(Kd) : 0;
        if (d > 0) off.addScaledVector(Kd, lim * Math.tanh(d / lim) - d);
        q.copy(P[i]).add(off);
        const o = (i * (RAD + 1) + j) * 3;
        cpos[o] = q.x; cpos[o + 1] = q.y; cpos[o + 2] = q.z;
      }
    }
    clothGeo.attributes.position.needsUpdate = true;
    clothGeo.computeVertexNormals();
  };
  tube(REST);
  { // make sure the faces point outward (the fur grows along the normals)
    const nn = clothGeo.attributes.normal, o = (Math.round(SEG / 2) * (RAD + 1)) * 3;
    const out = new THREE.Vector3(cpos[o], cpos[o + 1], cpos[o + 2]).sub(REST[Math.round(SEG / 2)]);
    if (out.dot(new THREE.Vector3(nn.getX(o / 3), nn.getY(o / 3), nn.getZ(o / 3))) < 0) {
      for (let k = 0; k < cidx.length; k += 3) { const t = cidx[k + 1]; cidx[k + 1] = cidx[k + 2]; cidx[k + 2] = t; }
      clothGeo.setIndex(cidx);
      clothGeo.computeVertexNormals();
    }
  }
  g.add(new THREE.Mesh(clothGeo, red));
  // the cloth's shape as two float textures, so the red fur can grow from it as it moves
  const TW = RAD + 1, TH = SEG + 1;
  const posData = new Float32Array(TW * TH * 4), nrmData = new Float32Array(TW * TH * 4);
  const mkTex = (d) => { const t = new THREE.DataTexture(d, TW, TH, THREE.RGBAFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.NearestFilter; return t; };
  const posTex = mkTex(posData), nrmTex = mkTex(nrmData);
  const syncTex = () => {
    const nn = clothGeo.attributes.normal.array;
    for (let v = 0, n = TW * TH; v < n; v++) {
      posData[v * 4] = cpos[v * 3]; posData[v * 4 + 1] = cpos[v * 3 + 1]; posData[v * 4 + 2] = cpos[v * 3 + 2];
      nrmData[v * 4] = nn[v * 3]; nrmData[v * 4 + 1] = nn[v * 3 + 1]; nrmData[v * 4 + 2] = nn[v * 3 + 2];
    }
    posTex.needsUpdate = nrmTex.needsUpdate = true;
  };
  syncTex();
  // short red pile all over it, like his own fur (more where the cloth is wider)
  const rows = [];
  for (let i = 0; i < SEG; i++) { const sA = (i + 0.5) * ds; if (sA > 0.07 && sA < LT - 0.06) rows.push([i, radius(sA)]); }
  const rsum = rows.reduce((t, r) => t + r[1], 0);
  g.add(hatFur(n(16000), () => {
    let x = Math.random() * rsum, row = rows[0];
    for (const r of rows) { x -= r[1]; if (x <= 0) { row = r; break; } }
    return [new THREE.Vector3(), new THREE.Vector3(0, 1, 0), [Math.random() * RAD, row[0] + Math.random()]];
  }, {
    surface: { pos: posTex, nrm: nrmTex }, len: 0.04, width: 0.007, thick, curl: 0.2, curlFreq: 5, gravity: 0.3, lean: 0.7, clump: 30,
    rootDark: 0.5, rim: 0.3, palette: ['#b3101b', '#c81d29', '#a00c17', '#bd1622'], tip: '#ff6a70', tipMix: 0.25, wiggle: 0.6,
  }, clip, furTime));

  // pompom at the tip
  const pom = new THREE.Mesh(fluff(new THREE.IcosahedronGeometry(0.095, 5), 0.035, 18), white);
  pom.position.copy(REST[SEG]);
  g.add(pom);
  pom.add(hatFur(n(2600), () => {
    const n = new THREE.Vector3().randomDirection();
    return [n.clone().multiplyScalar(0.1), n];
  }, { len: 0.085, width: 0.009, thick, curl: 0.3, curlFreq: 6, gravity: 0.35, lean: 0.8, clump: 26 }, clip, furTime));
  // the fur brim
  const brimGeo = fluff(new THREE.TorusGeometry(R, 0.075, 28, 96).rotateX(Math.PI / 2), 0.04, 14);
  g.add(new THREE.Mesh(brimGeo, white));
  const TR = 0.075 + 0.025;
  g.add(hatFur(n(9000), () => {
    const u = Math.random() * Math.PI * 2, v = -0.7 * Math.PI + Math.random() * Math.PI * 1.5; // not into his head
    const n = new THREE.Vector3(Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u));
    return [new THREE.Vector3(Math.cos(u) * R, 0, Math.sin(u) * R).addScaledVector(n, TR), n];
  }, { len: 0.1, width: 0.01, thick, curl: 0.25, curlFreq: 5, gravity: 0.4, lean: 0.9, clump: 20 }, clip, furTime));

  g.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.noShadow; o.raycast = () => {}; o.frustumCulled = false; } });

  // ---- physics: the cloth's spine as a chain of masses (position-based, world space) -----------
  // The bit on his head is fixed to it. Past that, each link keeps its bend relative to the link
  // above (stiff near the cone, floppy at the tip) – nothing pulls it back to a fixed pose – so
  // gravity, his moves and the pompom's weight swing it, and damping settles it. Corrections are
  // shared by mass, which keeps it stable (no jitter). It also stays off his head and the brim.
  const NODES = 13, STEP = SEG / (NODES - 1), PIN = 3; // nodes 0..2 sit on his head
  const rp = (i) => REST[i * STEP];
  const node = Array.from({ length: NODES }, (_, i) => ({
    p: new THREE.Vector3(), o: new THREE.Vector3(), w: i < PIN ? 0 : i === NODES - 1 ? 0.6 : 1,
  }));
  const segL = [0], restDir = [new THREE.Vector3(0, 1, 0)];
  for (let i = 1; i < NODES; i++) { segL.push(rp(i).distanceTo(rp(i - 1))); restDir.push(rp(i).clone().sub(rp(i - 1)).normalize()); }
  const kb = (i) => { const k = (i - PIN) / (NODES - 1 - PIN); return 0.32 * Math.pow(1 - k, 1.4) + 0.05; };
  const gq = new THREE.Quaternion(), rq = new THREE.Quaternion(), d0 = new THREE.Vector3(), d1 = new THREE.Vector3();
  const dv = new THREE.Vector3(), tmp = new THREE.Vector3(), lp = new THREE.Vector3(), cp = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  const local = Array.from({ length: NODES }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3(local, false, 'catmullrom', 0.5);
  const P = REST.map((v) => v.clone());
  let ready = false, acc = 0;
  const collide = (v, r) => { // v in hat space
    cp.set(0, -0.18, 0); // his head
    tmp.copy(v).sub(cp);
    let d = tmp.length(), rr = 0.38 + r;
    if (d < rr) v.addScaledVector(tmp, (rr - d) / (d || 1e-6));
    const h = Math.hypot(v.x, v.z) || 1e-6; // the brim ring
    cp.set((v.x / h) * R, 0, (v.z / h) * R);
    tmp.copy(v).sub(cp);
    d = tmp.length(); rr = 0.11 + r;
    if (d < rr) v.addScaledVector(tmp, (rr - d) / (d || 1e-6));
  };
  // Worn softly: the hat isn't bolted to his head bone (that made it shake with every beat).
  // The bone carries an empty mount; the hat lives in the scene and eases after the mount –
  // it follows his head's moves but smooths out the fast jitter, and never drifts more than a
  // few cm (hidden in his fur).
  const mount = new THREE.Object3D();
  mount.name = 'santa-hat-mount';
  const mP = new THREE.Vector3(), mQ = new THREE.Quaternion(), mS = new THREE.Vector3();
  let worn = false;
  mount.addEventListener('removed', () => { g.removeFromParent(); worn = false; });
  const wear = (dt) => {
    let top = mount, shown = mount.visible;
    while (top.parent) { top = top.parent; shown = shown && top.visible; }
    if (top === mount) return false;
    if (g.parent !== top) { top.add(g); worn = false; }
    g.visible = shown;
    mount.updateWorldMatrix(true, false);
    mount.matrixWorld.decompose(mP, mQ, mS);
    if (!worn) { g.position.copy(mP); g.quaternion.copy(mQ); worn = true; }
    const a = 1 - Math.exp(-dt * 11);
    g.position.lerp(mP, a);
    tmp.copy(g.position).sub(mP);
    if (tmp.length() > 0.05 * mS.x) g.position.copy(mP).addScaledVector(tmp, (0.05 * mS.x) / tmp.length());
    g.quaternion.slerp(mQ, 1 - Math.exp(-dt * 9));
    if (g.quaternion.angleTo(mQ) > 0.25) g.quaternion.rotateTowards(mQ, g.quaternion.angleTo(mQ) - 0.25);
    g.scale.copy(mS);
    return true;
  };
  mount.userData.update = (dt) => { if (dt && wear(Math.min(dt, 0.1))) g.userData.update(dt); };

  g.userData.update = (dt) => {
    if (!dt) return;
    furTime.value += dt;
    g.updateWorldMatrix(true, false);
    g.getWorldQuaternion(gq);
    const sc = tmp.setFromMatrixScale(g.matrixWorld).x;
    if (!ready || node[PIN].p.distanceTo(lp.copy(rp(PIN)).applyMatrix4(g.matrixWorld)) > 0.5 * sc) {
      node.forEach((n, i) => { n.p.copy(rp(i)).applyMatrix4(g.matrixWorld); n.o.copy(n.p); });
      ready = true;
    }
    inv.copy(g.matrixWorld).invert();
    const h = 1 / 120, G = 4.0 * sc * h * h;
    acc = Math.min(acc + dt, 1 / 20);
    while (acc >= h) {
      acc -= h;
      for (let i = 0; i < NODES; i++) {
        const n = node[i];
        if (i < PIN) { n.p.copy(rp(i)).applyMatrix4(g.matrixWorld); n.o.copy(n.p); continue; }
        tmp.copy(n.p).sub(n.o).multiplyScalar(0.978); // momentum, with damping
        n.o.copy(n.p);
        n.p.add(tmp);
        n.p.y -= G;
      }
      for (let it = 0; it < 5; it++) {
        for (let i = PIN; i < NODES; i++) { // bend, relative to the link above
          const A = node[i - 1], B = node[i];
          d0.copy(restDir[i - 1]).applyQuaternion(gq);
          tmp.copy(A.p).sub(node[i - 2].p).normalize();
          rq.setFromUnitVectors(d0, tmp);
          d1.copy(restDir[i]).applyQuaternion(gq).applyQuaternion(rq);
          dv.copy(A.p).addScaledVector(d1, segL[i] * sc).sub(B.p).multiplyScalar(kb(i));
          const ws = A.w + B.w;
          B.p.addScaledVector(dv, B.w / ws);
          A.p.addScaledVector(dv, -A.w / ws);
        }
        for (let i = PIN; i < NODES; i++) { // lengths
          const A = node[i - 1], B = node[i];
          tmp.copy(B.p).sub(A.p);
          const d = tmp.length() || 1e-6, f = (d - segL[i] * sc) / d / (A.w + B.w);
          A.p.addScaledVector(tmp, f * A.w);
          B.p.addScaledVector(tmp, -f * B.w);
        }
        for (let i = PIN + 1; i < NODES; i++) { // off his head and the brim
          lp.copy(node[i].p).applyMatrix4(inv);
          collide(lp, i === NODES - 1 ? 0.1 : 0.04);
          node[i].p.copy(lp).applyMatrix4(g.matrixWorld);
        }
      }
    }
    node.forEach((n, i) => local[i].copy(n.p).applyMatrix4(inv));
    for (let i = 0; i <= SEG; i++) curve.getPoint(i / SEG, P[i]);
    tube(P);
    syncTex();
    // its highest point (cloth + fur), so the page can keep text clear of it
    let ty = -1e9;
    for (const n of node) ty = Math.max(ty, n.p.y);
    scrollState.topY = ty + 0.12 * sc;
    pom.position.copy(P[SEG]);
  };
  return mount;
}
