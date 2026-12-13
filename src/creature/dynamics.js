import * as THREE from 'three';

// Per-bone damped springs driven by the bone's acceleration. The resulting "lag"
// vectors (minus a drag term along velocity) bend every strand / tilt every flower
// so the coat trails, overshoots and jiggles as the creature dances.

const _v = new THREE.Vector3();
const _a = new THREE.Vector3();

export class BoneDynamics {
  constructor(rig) {
    this.probes = rig.probes;
    const n = (this.n = this.probes.length);
    const mk = () => Array.from({ length: n }, () => new THREE.Vector3());
    this.pos = mk();
    this.prev = mk();
    this.vel = mk();
    this.prevVel = mk();
    this.acc = mk();
    this.lag = mk();
    this.lagVel = mk();
    this.frames = 0;
    this.energy = 0;
    this.K = 150;
    this.C = 10;
    this.G = 1.0;
    this.drag = 0.035;
  }

  update(dt, mats, out) {
    this.frames++;
    let e = 0;
    for (let i = 0; i < this.n; i++) {
      const p = this.pos[i].copy(this.probes[i]).applyMatrix4(mats[i]);
      if (this.frames < 3) {
        this.prev[i].copy(p);
        out[i].set(0, 0, 0);
        continue;
      }
      _v.subVectors(p, this.prev[i]).divideScalar(dt);
      this.prev[i].copy(p);
      this.vel[i].lerp(_v, 0.5);
      _a.subVectors(this.vel[i], this.prevVel[i]).divideScalar(dt);
      this.prevVel[i].copy(this.vel[i]);
      if (_a.lengthSq() > 3600) _a.setLength(60);
      this.acc[i].lerp(_a, 0.4);

      const lag = this.lag[i], lv = this.lagVel[i], acc = this.acc[i];
      const steps = Math.max(2, Math.ceil(dt * 120)), h = dt / steps; // <= 1/120s each
      for (let s = 0; s < steps; s++) {
        lv.x += (-this.K * lag.x - this.C * lv.x - acc.x * this.G) * h;
        lv.y += (-this.K * lag.y - this.C * lv.y - acc.y * this.G) * h;
        lv.z += (-this.K * lag.z - this.C * lv.z - acc.z * this.G) * h;
        lag.addScaledVector(lv, h);
      }
      if (lag.lengthSq() > 0.09) lag.setLength(0.3);
      out[i].copy(lag).addScaledVector(this.vel[i], -this.drag);
      if (out[i].lengthSq() > 0.09) out[i].setLength(0.3);
      e += this.vel[i].length();
    }
    this.energy = e;
  }

  /** Poke: push nearby bones' springs along `dir`. */
  kick(point, dir, strength) {
    for (let i = 0; i < this.n; i++) {
      const d2 = this.pos[i].distanceToSquared(point);
      this.lagVel[i].addScaledVector(dir, strength * Math.exp(-d2 / 0.06));
    }
  }
}
