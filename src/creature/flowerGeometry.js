import * as THREE from 'three';

// Procedural low-poly flower heads. Each flower lies in the XY plane, facing +Z,
// radius ~1 (scaled per instance). Extra attributes drive colouring in the shader:
//   aMix    0 = petal colour, 1 = accent colour
//   aShade  brightness multiplier (fake AO towards the centre)
//   aRadial 0 at centre -> 1 at petal tip (flutter amount)

class Builder {
  constructor() {
    this.pos = [];
    this.mix = [];
    this.shade = [];
    this.rad = [];
    this.idx = [];
  }
  get count() {
    return this.pos.length / 3;
  }
  vert(x, y, z, m, s, r) {
    this.pos.push(x, y, z);
    this.mix.push(m);
    this.shade.push(s);
    this.rad.push(r);
  }
  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aMix', new THREE.Float32BufferAttribute(this.mix, 1));
    g.setAttribute('aShade', new THREE.Float32BufferAttribute(this.shade, 1));
    g.setAttribute('aRadial', new THREE.Float32BufferAttribute(this.rad, 1));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

function profile(shape, u) {
  if (shape === 'round') return Math.pow(Math.max(0, Math.sin(Math.PI * (0.1 + 0.9 * u))), 0.5);
  if (shape === 'strap') return Math.pow(Math.max(0, Math.sin(Math.PI * (0.12 + 0.88 * u))), 0.3);
  // 'point'
  return Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.85) * (1 - 0.3 * u);
}

export function addPetal(B, o) {
  const {
    angle = 0, length = 1, width = 0.4, elev = 0.2, cup = 0.1, across = 0.1,
    shape = 'round', nu = 4, nv = 2, base = 0, z0 = 0,
    mix = () => 0, shade = () => 1,
  } = o;
  const start = B.count;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const ce = Math.cos(elev), se = Math.sin(elev);
  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    const w = profile(shape, u) * width;
    for (let j = 0; j <= nv; j++) {
      const v = (j / nv) * 2 - 1;
      const r = base + u * length;
      const y = v * w;
      const z = cup * u * u * length + across * v * v * w;
      const x1 = r * ce - z * se;
      const z1 = r * se + z * ce + z0;
      B.vert(x1 * ca - y * sa, x1 * sa + y * ca, z1, mix(u, v), shade(u, v), u);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = start + i * (nv + 1) + j;
      const b = a + 1;
      const c = a + nv + 1;
      const d = c + 1;
      B.idx.push(a, c, b, b, c, d);
    }
  }
}

export function addDome(B, { radius, height, z0 = 0, rings = 3, segs = 8, mix = 1, shade = 0.9 }) {
  const start = B.count;
  B.vert(0, 0, z0 + height, mix, shade, 0);
  for (let k = 1; k <= rings; k++) {
    const t = k / rings;
    const rr = radius * t;
    const z = z0 + height * (1 - t * t);
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      B.vert(rr * Math.cos(a), rr * Math.sin(a), z, mix, shade * (1 - 0.25 * t), 0);
    }
  }
  for (let s = 0; s < segs; s++) {
    const s1 = (s + 1) % segs;
    B.idx.push(start, start + 1 + s, start + 1 + s1);
  }
  for (let k = 1; k < rings; k++) {
    const r0 = start + 1 + (k - 1) * segs;
    const r1 = start + 1 + k * segs;
    for (let s = 0; s < segs; s++) {
      const s1 = (s + 1) % segs;
      const a = r0 + s, b = r0 + s1, c = r1 + s, d = r1 + s1;
      B.idx.push(a, c, b, b, c, d);
    }
  }
}

const TYPES = {
  blossom() {
    const B = new Builder();
    for (let k = 0; k < 5; k++) {
      addPetal(B, {
        angle: (k / 5) * Math.PI * 2, length: 0.95, width: 0.52, elev: 0.28, cup: 0.18, across: 0.12,
        shape: 'round', base: 0.05, nu: 4, nv: 2,
        mix: (u) => 0.4 * Math.pow(1 - u, 3), shade: (u) => 0.72 + 0.28 * u,
      });
    }
    addDome(B, { radius: 0.18, height: 0.1, z0: 0.06, mix: 1, shade: 0.95 });
    return B.toGeometry();
  },
  daisy() {
    const B = new Builder();
    const n = 13;
    for (let k = 0; k < n; k++) {
      addPetal(B, {
        angle: (k / n) * Math.PI * 2, length: 0.95, width: 0.13, elev: 0.12, cup: -0.12, across: 0.05,
        shape: 'strap', base: 0.12, nu: 4, nv: 1,
        mix: () => 0, shade: (u) => 0.8 + 0.2 * u,
      });
    }
    addDome(B, { radius: 0.3, height: 0.16, z0: 0.02, mix: 1, shade: 0.9 });
    return B.toGeometry();
  },
  rosette() {
    const B = new Builder();
    const layers = [
      [9, 1.0, 0.27, 0.3, 0],
      [7, 0.78, 0.25, 0.7, 0.35],
      [5, 0.55, 0.22, 1.1, 0.1],
      [3, 0.32, 0.18, 1.35, 0.5],
    ];
    layers.forEach(([n, len, w, elev, off], li) => {
      for (let k = 0; k < n; k++) {
        addPetal(B, {
          angle: ((k + off) / n) * Math.PI * 2, length: len, width: w, elev, cup: 0.15, across: 0.3,
          shape: 'point', nu: 3, nv: 2,
          mix: (u) => u * u * 0.95, shade: (u) => (0.5 + 0.5 * u) * (1 - li * 0.06),
        });
      }
    });
    return B.toGeometry();
  },
  pom() {
    const B = new Builder();
    const layers = [
      [14, 1.0, 0.21, 0.25, 0],
      [11, 0.78, 0.2, 0.65, 0.5],
      [8, 0.55, 0.18, 1.0, 0.2],
    ];
    layers.forEach(([n, len, w, elev, off], li) => {
      for (let k = 0; k < n; k++) {
        addPetal(B, {
          angle: ((k + off) / n) * Math.PI * 2, length: len, width: w, elev, cup: 0.2, across: 0.15,
          shape: 'round', nu: 3, nv: 2,
          mix: (u) => Math.min(1, li * 0.3 + 0.25 * (1 - u)), shade: (u) => 0.68 + 0.32 * u,
        });
      }
    });
    addDome(B, { radius: 0.14, height: 0.12, z0: 0.12, mix: 1, shade: 0.85 });
    return B.toGeometry();
  },
  leaf() {
    const B = new Builder();
    for (let k = 0; k < 3; k++) {
      addPetal(B, {
        angle: (k / 3) * Math.PI * 2 + 0.3, length: 1.35, width: 0.36, elev: 0.06, cup: -0.15, across: 0.2,
        shape: 'point', nu: 4, nv: 2,
        mix: (u) => u * 0.55, shade: (u) => 0.55 + 0.45 * u,
      });
    }
    return B.toGeometry();
  },
};

const cache = {};
export function flowerGeometry(type) {
  if (!cache[type]) cache[type] = TYPES[type]();
  return cache[type];
}

// ---- falling debris shapes ------------------------------------------------
export function petalParticleGeometry() {
  const B = new Builder();
  addPetal(B, {
    angle: 0, length: 1, width: 0.5, elev: 0, cup: 0.25, across: 0.2, shape: 'round',
    base: -0.5, nu: 4, nv: 2, shade: (u) => 0.85 + 0.15 * u,
  });
  return B.toGeometry();
}

export function fluffParticleGeometry() {
  const B = new Builder();
  for (const a of [-0.22, 0, 0.25]) {
    addPetal(B, {
      angle: a, length: 1, width: 0.045, elev: 0.1, cup: 0.25, across: 0, shape: 'point',
      base: -0.5, nu: 6, nv: 1, shade: (u) => 0.75 + 0.25 * u,
    });
  }
  return B.toGeometry();
}
