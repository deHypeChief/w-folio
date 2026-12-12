import * as THREE from 'three';
import { LEDGE_CLIP } from '../scrollState.js';
import { petalParticleGeometry, fluffParticleGeometry } from './flowerGeometry';

// Shed petals / fur tufts: CPU-simulated instanced particles that flutter, drift
// with the creature's motion, settle on the floor and fade out.

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export class Debris {
  constructor(kind, max = 1400) {
    this.kind = kind;
    this.max = max;
    this.n = 0;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.rot = new Float32Array(max * 3);
    this.spin = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size = new Float32Array(max);
    this.seed = new Float32Array(max);
    this.landed = new Uint8Array(max);
    const geo = kind === 'fluff' ? fluffParticleGeometry() : petalParticleGeometry();
    this.mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, metalness: 0, clippingPlanes: [LEDGE_CLIP] });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.raycast = () => {};
    this.palette = [new THREE.Color('#ffffff')];
  }

  setPalette(list) {
    this.palette = list.map((c) => new THREE.Color(c));
  }

  spawn(x, y, z, vx, vy, vz, size) {
    if (this.n >= this.max) return;
    const i = this.n++;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.rot[i3] = Math.random() * 6.28; this.rot[i3 + 1] = Math.random() * 6.28; this.rot[i3 + 2] = Math.random() * 6.28;
    const sp = this.kind === 'fluff' ? 3 : 7;
    this.spin[i3] = (Math.random() - 0.5) * sp;
    this.spin[i3 + 1] = (Math.random() - 0.5) * sp;
    this.spin[i3 + 2] = (Math.random() - 0.5) * sp;
    this.life[i] = 0;
    this.maxLife[i] = 2.4 + Math.random() * 3;
    this.size[i] = size;
    this.seed[i] = Math.random() * 100;
    this.landed[i] = 0;
    const c = this.palette[(Math.random() * this.palette.length) | 0];
    const b = 0.85 + Math.random() * 0.25;
    this.col[i3] = c.r * b; this.col[i3 + 1] = c.g * b; this.col[i3 + 2] = c.b * b;
  }

  kill(i) {
    const j = --this.n;
    if (i === j) return;
    const i3 = i * 3, j3 = j * 3;
    for (const a of [this.pos, this.vel, this.rot, this.spin, this.col]) {
      a[i3] = a[j3]; a[i3 + 1] = a[j3 + 1]; a[i3 + 2] = a[j3 + 2];
    }
    this.life[i] = this.life[j];
    this.maxLife[i] = this.maxLife[j];
    this.size[i] = this.size[j];
    this.seed[i] = this.seed[j];
    this.landed[i] = this.landed[j];
  }

  update(dt, t) {
    const fluff = this.kind === 'fluff';
    const g = fluff ? 0.75 : 1.35;
    const damp = Math.exp(-(fluff ? 2.4 : 1.7) * dt);
    const flut = fluff ? 0.9 : 1.5;
    const colArr = this.mesh.instanceColor.array;
    for (let i = 0; i < this.n; i++) {
      this.life[i] += dt;
      if (this.life[i] >= this.maxLife[i]) {
        this.kill(i);
        i--;
        continue;
      }
      const i3 = i * 3;
      if (!this.landed[i]) {
        const sd = this.seed[i];
        this.vel[i3 + 1] -= g * dt;
        this.vel[i3] += Math.sin(t * 2.7 + sd) * flut * dt;
        this.vel[i3 + 2] += Math.cos(t * 2.1 + sd * 1.7) * flut * dt;
        this.vel[i3] *= damp; this.vel[i3 + 1] *= damp; this.vel[i3 + 2] *= damp;
        this.pos[i3] += this.vel[i3] * dt;
        this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
        this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
        this.rot[i3] += this.spin[i3] * dt;
        this.rot[i3 + 1] += this.spin[i3 + 1] * dt;
        this.rot[i3 + 2] += this.spin[i3 + 2] * dt;
        if (this.pos[i3 + 1] < 0.004) {
          this.pos[i3 + 1] = 0.004;
          this.landed[i] = 1;
          this.maxLife[i] = Math.min(this.maxLife[i], this.life[i] + 1.4 + Math.random() * 1.2);
        }
      }
      const life = this.life[i];
      const sc = this.size[i] * Math.min(1, life / 0.12) * Math.min(1, (this.maxLife[i] - life) / 0.5);
      if (this.landed[i]) _e.set(-Math.PI / 2, 0, this.rot[i3 + 1]);
      else _e.set(this.rot[i3], this.rot[i3 + 1], this.rot[i3 + 2]);
      _q.setFromEuler(_e);
      _p.set(this.pos[i3], this.pos[i3 + 1], this.pos[i3 + 2]);
      _s.setScalar(Math.max(sc, 1e-5));
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(i, _m);
      colArr[i3] = this.col[i3]; colArr[i3 + 1] = this.col[i3 + 1]; colArr[i3 + 2] = this.col[i3 + 2];
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.dispose();
  }
}
