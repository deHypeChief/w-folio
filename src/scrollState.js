import * as THREE from 'three';
// landing-page scroll, read every frame by the camera and the creature
// p:     0 = top (hero), 1 = scrolled one screen down (about) – he peeks from below
// stage: 0 → 1 as the intro section scrolls in – he rises back up, full body, dancing
// grow:  0 → 1 over the first part of the intro read – the band gets taller (more top padding)
export const scrollState = { p: 0, topY: 0, hidden: false, smooth: 0, stage: 0, stageSmooth: 0, grow: 0, growSmooth: 0.6, bandTop: 2, ledgeY: 1.15,
  win: { on: false, x: 0, y: 0, w: 1, h: 1, W: 1, H: 1 },
  foot: { on: false, f: 0, dy: 0, clear: 0 },
  // the selfie act (acts.js): w = how much the shot is his handheld camera
  selfie: { w: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), roll: 0, fov: 34, flash: 0 } };
// foot: the see-through strip at the very bottom of the footer – f 0→1 as it scrolls in,
//       dy = px its bottom is still below the screen; he peeks his head up out of it
// win: the stack section's window (screen px) – when on, the camera frames him dancing inside it
// ledgeY: world height of the band's top edge where it is drawn in 3D (his hands rest on it)
export const LEDGE_Z = 0.6;
// confetti/fluff below the band's top edge is clipped away so it never floats over the black
export const LEDGE_CLIP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1000); // the band is a black plane this far in front of him
// bandTop: where the black band's top edge is, as a fraction of the screen height (camera keeps him above it)
