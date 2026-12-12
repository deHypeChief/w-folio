import * as THREE from 'three';
import { sampleSurface } from './skeleton';
import { flowerGeometry } from './flowerGeometry';
import { fbm3, mulberry32, hashString } from './noise';
import { HEADER, FUR_GLSL, FLOWER_GLSL } from './shaders';
import { LEDGE_CLIP } from '../scrollState.js';

// Bone matrices + dynamics vectors live in a small float texture (5 texels per
// bone row) — dynamic uniform-array indexing is very slow on ANGLE/D3D.
export function makeShared(n) {
  const data = new Float32Array(5 * 4 * n);
  const tex = new THREE.DataTexture(data, 5, n, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  const mats = Array.from({ length: n }, () => new THREE.Matrix4());
  const dyn = Array.from({ length: n }, () => new THREE.Vector3());
  return {
    mats,
    dyn,
    u: {
      uBoneTex: { value: tex },
      uTime: { value: 0 },
      uGrow: { value: 0 },
      uFloor: { value: 0.006 },
      uPointer: { value: new THREE.Vector3(0, -10, 0) },
      uPointerVel: { value: new THREE.Vector3() },
      uPointerStr: { value: 0 },
    },
    upload() {
      for (let i = 0; i < n; i++) {
        const o = i * 20;
        data.set(mats[i].elements, o);
        data[o + 16] = dyn[i].x;
        data[o + 17] = dyn[i].y;
        data[o + 18] = dyn[i].z;
      }
      tex.needsUpdate = true;
    },
    dispose() {
      tex.dispose();
    },
  };
}

function makeMaterials(key, body, uniforms, params) {
  // clipped at the intro band's top edge: nothing of him ever shows over the black below it
  const mat = new THREE.MeshStandardMaterial({ ...params, clippingPlanes: [LEDGE_CLIP] });
  mat.shadowSide = THREE.DoubleSide;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${HEADER}\n${body}`)
      .replace('#include <beginnormal_vertex>', 'vec3 crPos; vec3 objectNormal; crCompute(crPos, objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = crPos;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCrColor;\nuniform float uRim;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vCrColor, opacity );')
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight += vCrColor * uRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);\n#include <opaque_fragment>'
      );
  };
  mat.customProgramCacheKey = () => 'cr-' + key;

  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${HEADER}\n${body}`)
      .replace('#include <begin_vertex>', 'vec3 crPos; vec3 crNrm; crCompute(crPos, crNrm); vec3 transformed = crPos;');
  };
  depth.customProgramCacheKey = () => 'crd-' + key;
  return { mat, depth };
}

let RIBBON = null;
function ribbon(seg) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    pos.push(-0.5, t, 0, 0.5, t, 0);
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function instanced(base, s) {
  const g = new THREE.InstancedBufferGeometry();
  // own copies: disposing one look must not free GPU buffers another look still uses
  g.index = base.index.clone();
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k].clone());
  g.instanceCount = s.count;
  const n = s.count;
  g.setAttribute('aRoot', new THREE.InstancedBufferAttribute(s.pos.slice(0, n * 3), 3));
  g.setAttribute('aNorm', new THREE.InstancedBufferAttribute(s.nrm.slice(0, n * 3), 3));
  g.setAttribute('aBones', new THREE.InstancedBufferAttribute(s.bones.slice(0, n * 2), 2));
  g.setAttribute('aWeight', new THREE.InstancedBufferAttribute(s.weight.slice(0, n), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-2, -1, -2), new THREE.Vector3(2, 3, 2));
  return g;
}

function regionIndex(x, y, z, pat, off, k, rng) {
  const n = fbm3(x * pat.scale + off[0], y * pat.scale + off[1], z * pat.scale + off[2]);
  const v = Math.min(0.9999, Math.max(0, (n - 0.5) * pat.contrast + 0.5 + (rng() - 0.5) * pat.jitter));
  return Math.floor(v * k);
}

const HAND_BONES = new Set([7, 10]);

function buildFur(preset, detail, shared, rng) {
  const F = preset.fur;
  const s = sampleSurface(Math.round(F.count * detail), rng);
  if (!RIBBON) RIBBON = ribbon(8);
  const g = instanced(RIBBON, s);
  const cs = F.clumpScale ?? 9; // clump (lock) size: higher = smaller locks
  const n = s.count;
  const rand = new Float32Array(n * 4);
  const params = new Float32Array(n * 4);
  const colA = new Float32Array(n * 3);
  const colB = new Float32Array(n * 3);
  const pal = preset.palette.map((c) => new THREE.Color(c));
  const tip = new THREE.Color(preset.tip);
  const off = [rng() * 50, rng() * 50, rng() * 50];
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = s.pos[i * 3], y = s.pos[i * 3 + 1], z = s.pos[i * 3 + 2];
    // shaggy locks: neighbouring strands share lean direction, curl phase and length
    const cA = fbm3(x * cs + 3.1, y * cs - 7.7, z * cs + 1.3);
    const cB = fbm3(x * cs - 11.2, y * cs + 5.4, z * cs - 2.6);
    const clump = F.clump ?? 0.8;
    rand[i * 4] = (cA * 3.0 + (rng() - 0.5) * (1 - clump)) % 1;
    rand[i * 4 + 1] = (cB * 2.5 + (rng() - 0.5) * 0.25 * (1 - clump)) % 1;
    rand[i * 4 + 2] = rng(); rand[i * 4 + 3] = rng();
    let lf = (1 - F.lenJitter * Math.pow(rng(), 1.4)) * (0.7 + 0.6 * fbm3(x * cs * 0.6 + 9, y * cs * 0.6, z * cs * 0.6));
    if (HAND_BONES.has(s.bones[i * 2])) lf *= 1.2;
    if (s.bones[i * 2] === 4 && s.nrm[i * 3 + 1] > 0.5) lf *= 1.15; // tuft on top of head
    params[i * 4] = lf;
    params[i * 4 + 1] = 0.7 + 0.6 * rng();
    params[i * 4 + 3] = F.lean * (0.55 + 0.45 * rng());
    const idx = regionIndex(x, y, z, preset.pattern, off, pal.length, rng);
    c.copy(pal[idx]).multiplyScalar(0.8 + 0.32 * rng());
    colA[i * 3] = c.r; colA[i * 3 + 1] = c.g; colA[i * 3 + 2] = c.b;
    c.lerp(tip, preset.tipMix * (0.5 + rng()));
    colB[i * 3] = c.r; colB[i * 3 + 1] = c.g; colB[i * 3 + 2] = c.b;
  }
  g.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 4));
  g.setAttribute('aParams', new THREE.InstancedBufferAttribute(params, 4));
  g.setAttribute('aColA', new THREE.InstancedBufferAttribute(colA, 3));
  g.setAttribute('aColB', new THREE.InstancedBufferAttribute(colB, 3));

  const uniforms = {
    ...shared.u,
    uLen: { value: F.len },
    uWidth: { value: F.width / Math.sqrt(detail) },
    uCurl: { value: F.curl },
    uCurlFreq: { value: F.curlFreq },
    uGravity: { value: F.gravity },
    uWiggle: { value: F.wiggle },
    uRootDark: { value: F.rootDark },
    uFlex: { value: F.flex },
    uRim: { value: F.rim },
  };
  const { mat, depth } = makeMaterials('fur', FUR_GLSL, uniforms, {
    roughness: 0.78, metalness: 0, envMapIntensity: 0.7, side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.customDepthMaterial = depth;
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.raycast = () => {};
  const group = new THREE.Group();
  group.add(mesh);
  return {
    kind: 'fur', group, sample: s, surfaceOffset: F.len * 0.55,
    particleSize: 0.075, particleColors: preset.particles, emit: preset.emit,
    bodyColor: avgColor(preset.palette, 0.55),
    dispose() { g.dispose(); mat.dispose(); depth.dispose(); },
  };
}

function buildFlowers(preset, detail, shared, rng) {
  const group = new THREE.Group();
  const disposables = [];
  let main = null;
  const sizeK = 1 / Math.sqrt(detail);
  preset.layers.forEach((L, li) => {
    const s = sampleSurface(Math.round(L.count * detail), rng);
    const g = instanced(flowerGeometry(L.type), s);
    const n = s.count;
    const rand = new Float32Array(n * 4);
    const params = new Float32Array(n * 4);
    const colA = new Float32Array(n * 3);
    const colB = new Float32Array(n * 3);
    const sets = L.colors.map(([a, b]) => [new THREE.Color(a), new THREE.Color(b)]);
    const off = [rng() * 50 + li * 7, rng() * 50, rng() * 50];
    const ca = new THREE.Color(), cb = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = s.pos[i * 3], y = s.pos[i * 3 + 1], z = s.pos[i * 3 + 2];
      rand[i * 4] = rng(); rand[i * 4 + 1] = rng(); rand[i * 4 + 2] = rng(); rand[i * 4 + 3] = rng();
      params[i * 4] = (L.scale[0] + (L.scale[1] - L.scale[0]) * rng()) * sizeK;
      params[i * 4 + 3] = 0.15 + 0.4 * rng();
      const k = rng() < 0.22 ? Math.floor(rng() * sets.length) : regionIndex(x, y, z, preset.pattern, off, sets.length, rng);
      const br = 0.85 + 0.25 * rng();
      ca.copy(sets[k][0]).multiplyScalar(br);
      cb.copy(sets[k][1]).multiplyScalar(br);
      colA[i * 3] = ca.r; colA[i * 3 + 1] = ca.g; colA[i * 3 + 2] = ca.b;
      colB[i * 3] = cb.r; colB[i * 3 + 1] = cb.g; colB[i * 3 + 2] = cb.b;
    }
    g.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 4));
    g.setAttribute('aParams', new THREE.InstancedBufferAttribute(params, 4));
    g.setAttribute('aColA', new THREE.InstancedBufferAttribute(colA, 3));
    g.setAttribute('aColB', new THREE.InstancedBufferAttribute(colB, 3));
    const uniforms = {
      ...shared.u,
      uLift: { value: L.lift },
      uFlutter: { value: L.flutter ?? 0.12 },
      uFlex: { value: L.flex ?? 1.5 },
      uRim: { value: L.type === 'leaf' ? 0.05 : 0.14 },
    };
    const { mat, depth } = makeMaterials('flower', FLOWER_GLSL, uniforms, {
      roughness: L.type === 'leaf' ? 0.6 : 0.5, metalness: 0, envMapIntensity: 0.8, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    group.add(mesh);
    disposables.push(g, mat, depth);
    if (L.type !== 'leaf' && (!main || n > main.count)) main = s;
  });
  return {
    kind: 'flower', group, sample: main, surfaceOffset: 0.025,
    particleSize: 0.026, particleColors: preset.particles, emit: preset.emit,
    bodyColor: avgColor(preset.layers.flatMap((l) => l.colors.map((c) => c[0])), 0.5),
    dispose() { disposables.forEach((d) => d.dispose()); },
  };
}

export function buildLook(preset, detail, shared) {
  const rng = mulberry32(hashString(preset.id));
  return preset.kind === 'fur' ? buildFur(preset, detail, shared, rng) : buildFlowers(preset, detail, shared, rng);
}

// Inner core colour = darkened average of the coat, so any gap reads as deeper coat.
function avgColor(hexes, k) {
  const c = new THREE.Color(0, 0, 0);
  const t = new THREE.Color();
  for (const h of hexes) c.add(t.set(h));
  return c.multiplyScalar(k / hexes.length);
}
