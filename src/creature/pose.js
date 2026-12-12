import * as THREE from 'three';

// Applies a dance pose to the rig: FK for spine/arms, analytic two-bone IK for legs
// so the feet stay planted while the hips bounce and sway.

const _e = new THREE.Euler();
const _H = new THREE.Vector3();
const _T = new THREE.Vector3();
const _D = new THREE.Vector3();
const _K = new THREE.Vector3();
const _Tc = new THREE.Vector3();
const _u = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _x = new THREE.Vector3();
const _z = new THREE.Vector3();
const _Y = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4();
const _qp = new THREE.Quaternion();
const _qT = new THREE.Quaternion();
const _qS = new THREE.Quaternion();
const _qF = new THREE.Quaternion();

function rot(bone, v, order, yawAdd = 0) {
  _e.set(v[0], v[1] + yawAdd, v[2], order);
  bone.quaternion.setFromEuler(_e);
}

function frameQuat(u, fwd, M0T, out) {
  _z.copy(fwd).addScaledVector(u, -fwd.dot(u));
  if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1);
  _z.normalize();
  _x.crossVectors(u, _z);
  _m.makeBasis(_x, u, _z).multiply(M0T);
  return out.setFromRotationMatrix(_m);
}

// Two-bone arm IK: wrist to `target` (world), elbow pushed towards `pole`.
// Result is slerped over the FK pose by weight w.
const _S = new THREE.Vector3();
const _E = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qFK = new THREE.Quaternion();
function solveArm(rig, iU, target, pole, w) {
  const B = rig.bones;
  const upper = B[iU], fore = B[iU + 1];
  _S.setFromMatrixPosition(upper.matrixWorld);
  const L1 = rig.len[iU], L2 = rig.len[iU + 1];
  _D.subVectors(target, _S);
  let d = _D.length();
  _D.divideScalar(d || 1);
  d = Math.min(Math.max(d, 0.05), (L1 + L2) * 0.999);
  const a = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  _pole.copy(pole).addScaledVector(_D, -pole.dot(_D)).normalize();
  _E.copy(_S).addScaledVector(_D, Math.cos(a) * L1).addScaledVector(_pole, Math.sin(a) * L1);
  _Tc.copy(_S).addScaledVector(_D, d);

  _u.subVectors(_E, _S).normalize();
  frameQuat(_u, _pole, rig.bindFrameT[iU], _qA);
  upper.parent.getWorldQuaternion(_qp);
  _qp.invert().multiply(_qA); // local IK rotation
  _qFK.copy(upper.quaternion);
  upper.quaternion.copy(_qFK).slerp(_qp, w);

  _u.subVectors(_Tc, _E).normalize();
  frameQuat(_u, _pole, rig.bindFrameT[iU + 1], _qB);
  _qA.invert().multiply(_qB);
  _qFK.copy(fore.quaternion);
  fore.quaternion.copy(_qFK).slerp(_qA, w);
}

function solveLeg(rig, iT, off, frot, side, facing, hipYaw, kneeOut = 0) {
  const B = rig.bones;
  const thigh = B[iT], shin = B[iT + 1], foot = B[iT + 2];
  const ra = rig.rest[iT + 2];
  const cf = Math.cos(facing), sf = Math.sin(facing);
  const bx = ra.x + off[0], bz = ra.z + off[2];
  _T.set(bx * cf + bz * sf, ra.y + off[1], -bx * sf + bz * cf).applyMatrix4(rig.root.matrixWorld); // follows the root when it moves / flips

  _H.setFromMatrixPosition(thigh.matrixWorld);
  const L1 = rig.len[iT], L2 = rig.len[iT + 1];
  _D.subVectors(_T, _H);
  let d = _D.length();
  _D.divideScalar(d || 1);
  d = Math.min(Math.max(d, 0.05), (L1 + L2) * 0.9995);
  const cosA = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);
  const a = Math.acos(Math.min(1, Math.max(-1, cosA)));

  _pole.set(side * (0.22 + kneeOut), 0, 1).applyAxisAngle(_Y, facing + hipYaw * 0.5);
  _pole.addScaledVector(_D, -_pole.dot(_D)).normalize();
  _K.copy(_H).addScaledVector(_D, Math.cos(a) * L1).addScaledVector(_pole, Math.sin(a) * L1);
  _Tc.copy(_H).addScaledVector(_D, d);

  _u.subVectors(_K, _H).normalize();
  frameQuat(_u, _pole, rig.bindFrameT[iT], _qT);
  thigh.parent.getWorldQuaternion(_qp);
  thigh.quaternion.copy(_qp.invert()).multiply(_qT);

  _u.subVectors(_Tc, _K).normalize();
  frameQuat(_u, _pole, rig.bindFrameT[iT + 1], _qS);
  shin.quaternion.copy(_qT).invert().multiply(_qS);

  _e.set(frot[0], facing + frot[1], frot[2], 'YXZ');
  _qF.setFromEuler(_e);
  foot.quaternion.copy(_qS).invert().multiply(_qF);
}

export function applyPose(rig, P) {
  const B = rig.bones, R = rig.rest;
  const f = P.facing;
  const cf = Math.cos(f), sf = Math.sin(f);
  const hx = P.hip[0], hz = P.hip[2];
  B[0].position.set(R[0].x + hx * cf + hz * sf, R[0].y + P.hip[1], R[0].z - hx * sf + hz * cf);
  rot(B[0], P.hipR, 'YXZ', f);
  rot(B[1], P.spine, 'YXZ');
  rot(B[2], P.chest, 'YXZ');
  rot(B[3], P.neck, 'YXZ');
  rot(B[4], P.head, 'YXZ');
  rot(B[5], P.armL, 'XYZ');
  rot(B[6], P.foreL, 'XYZ');
  rot(B[7], P.handL, 'XYZ');
  rot(B[8], P.armR, 'XYZ');
  rot(B[9], P.foreR, 'XYZ');
  rot(B[10], P.handR, 'XYZ');
  rig.root.updateMatrixWorld(true);
  solveLeg(rig, 11, P.footL, P.footLR, 1, f, P.hipR[1], P.knee[0]);
  solveLeg(rig, 14, P.footR, P.footRR, -1, f, P.hipR[1], P.knee[0]);
  rig.root.updateMatrixWorld(true);

  // hands planted on (just above) the knees, elbows flared out and back
  const w = P.armIK[0];
  if (w > 0.001) {
    for (const [iU, iShin, side] of [[5, 12, 1], [8, 15, -1]]) {
      _T.setFromMatrixPosition(B[iShin].matrixWorld);
      _T.y += 0.13;
      _T.x += side * 0.035 * cf; // slightly to the outside of the knee
      _T.z -= side * 0.035 * sf;
      _pole.set(side * 1.0, 0.35, -0.5).applyAxisAngle(_Y, f);
      solveArm(rig, iU, _T, _pole.clone(), w);
    }
    rig.root.updateMatrixWorld(true);
  }

  // hands resting on a ledge in front of him (the intro's black band), elbows out
  const lg = P.ledge;
  if (lg && lg.w > 0.001) {
    for (const [iU, side] of [[5, 1], [8, -1]]) {
      _T.set(side * 0.3, lg.y + 0.03, lg.z + 0.05);
      _pole.set(side * 1.0, -0.35, -0.5);
      solveArm(rig, iU, _T, _pole.clone(), lg.w);
    }
    rig.root.updateMatrixWorld(true);
  }

  // hands to world targets (acts: carrying, dribbling, handlebars, phone)
  const H = P.handT;
  if (H && (H.w[0] > 0.001 || H.w[1] > 0.001)) {
    if (H.w[0] > 0.001) solveArm(rig, 5, H.L, H.poleL.clone(), H.w[0]);
    rig.root.updateMatrixWorld(true);
    if (H.w[1] > 0.001) solveArm(rig, 8, H.R, H.poleR.clone(), H.w[1]);
    rig.root.updateMatrixWorld(true);
  }
}
