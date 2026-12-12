import { NUM_BONES } from './skeleton';

// Injected into MeshStandardMaterial / MeshDepthMaterial vertex shaders.
// Every instance is skinned on the GPU (2-bone blend) and gets secondary motion
// from per-bone spring "lag" vectors (uDyn) plus pointer push.
export const HEADER = /* glsl */ `
#define NUM_BONES ${NUM_BONES}
uniform highp sampler2D uBoneTex;
uniform float uTime;
uniform float uGrow;
uniform float uFloor;
uniform vec3 uPointer;
uniform vec3 uPointerVel;
uniform float uPointerStr;
uniform float uFlex;
attribute vec3 aRoot;
attribute vec3 aNorm;
attribute vec2 aBones;
attribute float aWeight;
attribute vec4 aRand;
attribute vec4 aParams;
attribute vec3 aColA;
attribute vec3 aColB;
varying vec3 vCrColor;

vec3 crAnyTangent(vec3 n) {
  vec3 up = abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  return normalize(cross(up, n));
}

mat4 crBone(int i) {
  return mat4(
    texelFetch(uBoneTex, ivec2(0, i), 0),
    texelFetch(uBoneTex, ivec2(1, i), 0),
    texelFetch(uBoneTex, ivec2(2, i), 0),
    texelFetch(uBoneTex, ivec2(3, i), 0)
  );
}

void crSkin(out vec3 P, out vec3 N, out vec3 T, out vec3 D) {
  int ia = int(aBones.x + 0.5);
  int ib = int(aBones.y + 0.5);
  mat4 A = crBone(ia);
  mat4 B = crBone(ib);
  float w = aWeight;
  P = mix((B * vec4(aRoot, 1.0)).xyz, (A * vec4(aRoot, 1.0)).xyz, w);
  mat3 RA = mat3(A);
  mat3 RB = mat3(B);
  N = normalize(mix(RB * aNorm, RA * aNorm, w));
  vec3 tr = crAnyTangent(aNorm);
  T = mix(RB * tr, RA * tr, w);
  T = normalize(T - N * dot(T, N) + 1e-5);
  D = mix(texelFetch(uBoneTex, ivec2(4, ib), 0).xyz, texelFetch(uBoneTex, ivec2(4, ia), 0).xyz, w);
}

float crGrow() {
  float delay = clamp(aRoot.y / 1.95, 0.0, 1.0) * 0.6 + aRand.w * 0.25;
  return smoothstep(0.0, 1.0, clamp((uGrow - delay) / 0.35, 0.0, 1.0));
}

vec3 crPointer(vec3 P, vec3 N) {
  vec3 d = P - uPointer;
  float f = exp(-dot(d, d) / 0.05) * uPointerStr;
  vec3 dir = normalize(d + N * 0.08);
  return (dir * 0.75 + uPointerVel * 0.12) * f;
}
`;

export const FUR_GLSL = /* glsl */ `
uniform float uLen;
uniform float uWidth;
uniform float uCurl;
uniform float uCurlFreq;
uniform float uGravity;
uniform float uWiggle;
uniform float uRootDark;

vec3 crStrand(float t, vec3 P, vec3 Dir, vec3 T, vec3 B, vec3 dyn, vec3 push, float len) {
  float tt = t * t;
  float ang = t * uCurlFreq + aRand.y * 6.2831853;
  vec3 p = P + Dir * (len * t);
  p.y -= uGravity * len * tt;
  p += (T * cos(ang) + B * sin(ang)) * (uCurl * len * t);
  p += dyn * tt;
  p += push * (len * tt);
  float w = uTime * 1.6 + aRand.z * 12.0;
  p += (T * sin(w + P.y * 3.0) + B * cos(w * 1.27 + P.x * 3.0)) * (uWiggle * len * tt * 0.12);
  // floor: strands that would poke through bend and splay out along the ground instead
  float under = uFloor - p.y;
  if (under > 0.0) {
    vec2 h = p.xz - P.xz;
    float hl = length(h);
    vec2 hd = hl > 1e-4 ? h / hl : normalize(Dir.xz + vec2(1e-4));
    p.xz += hd * under * 0.45;          // curl in tight, don't spray out past his feet
    p.y = uFloor + 0.002 + under * 0.02;
  }
  return p;
}

void crCompute(out vec3 pos, out vec3 nrm) {
  vec3 P, N, T, D;
  crSkin(P, N, T, D);
  float g = crGrow();
  float len = aParams.x * uLen * g + 0.0001;
  float a = aRand.x * 6.2831853;
  vec3 B0 = cross(N, T);
  vec3 Tr = T * cos(a) + B0 * sin(a);
  vec3 Br = cross(N, Tr);
  vec3 Dir = normalize(N + Tr * aParams.w);
  vec3 dyn = D * uFlex;
  float dl = length(dyn);
  float maxd = len * 0.9;
  if (dl > maxd) dyn *= maxd / dl;
  vec3 push = crPointer(P, N);

  float t = position.y;
  vec3 p = crStrand(t, P, Dir, Tr, Br, dyn, push, len);
  float t2 = t < 0.9 ? t + 0.1 : t - 0.1;
  vec3 q = crStrand(t2, P, Dir, Tr, Br, dyn, push, len);
  vec3 S = t < 0.9 ? (q - p) : (p - q);
  S = normalize(S + 1e-6);

  vec3 V = normalize(cameraPosition - p);
  vec3 W = cross(S, V);
  float wl = length(W);
  W = wl > 1e-4 ? W / wl : Tr;
  float width = aParams.y * uWidth * pow(max(1.0 - t, 0.0), 0.75) * (0.25 + 0.75 * g);
  pos = p + W * (position.x * width);
  nrm = normalize(N * 0.8 + S * 0.3 + V * 0.2);

  float shade = mix(uRootDark, 1.0, smoothstep(0.0, 0.8, t));
  vCrColor = mix(aColA, aColB, smoothstep(0.45, 1.0, t)) * shade;
}
`;

export const FLOWER_GLSL = /* glsl */ `
uniform float uLift;
uniform float uFlutter;
attribute float aMix;
attribute float aShade;
attribute float aRadial;

void crCompute(out vec3 pos, out vec3 nrm) {
  vec3 P, N, T, D;
  crSkin(P, N, T, D);
  float g = crGrow();
  float sc = aParams.x * g;
  vec3 dyn = D * uFlex;
  vec3 push = crPointer(P, N);
  vec3 B0 = cross(N, T);
  float ta = aRand.y * 6.2831853;
  vec3 tiltDir = T * cos(ta) + B0 * sin(ta);
  vec3 F = normalize(N + tiltDir * aParams.w + dyn * 5.0 + push * 1.5);
  vec3 X0 = normalize(T - F * dot(T, F) + 1e-5);
  vec3 Y0 = cross(F, X0);
  float a = aRand.x * 6.2831853;
  vec3 X = X0 * cos(a) + Y0 * sin(a);
  vec3 Y = cross(F, X);

  vec3 lp = position;
  float ang = atan(lp.y, lp.x + 1e-5);
  float energy = clamp(length(D) * 12.0 + length(push) * 2.0, 0.0, 1.5);
  lp.z += sin(uTime * 9.0 + aRand.z * 40.0 + ang * 2.0) * uFlutter * aRadial * (0.08 + energy);
  lp *= sc;
  vec3 base = P + N * (uLift * sc) + dyn * 0.35 + push * (sc * 0.6);
  pos = base + X * lp.x + Y * lp.y + F * lp.z;
  pos.y = max(pos.y, uFloor - 0.001); // petals and leaves stay above the floor
  nrm = normalize(X * normal.x + Y * normal.y + F * normal.z);
  vCrColor = mix(aColA, aColB, aMix) * aShade;
}
`;
