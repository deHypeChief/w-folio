// What this device can handle, decided once at load.
//
// The fur is the cost: tens of thousands of strands, each a few triangles, drawn every frame
// (twice with shadows). Phones get fewer, slightly thicker strands and no shadow pass so they
// keep a smooth frame rate at a sharp resolution, instead of dropping resolution (blurry).

// Rough GPU tier: 0 software, 1 integrated/mobile, 2 discrete/Apple silicon.
function detectTier() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 0;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|software|basic render/.test(r)) return 0;
    if (/(intel|uhd|iris|mali|adreno|powervr|apple gpu|vivante)/.test(r) && !/\barc\b/.test(r)) return 1;
    return 2;
  } catch {
    return 1;
  }
}

export const TIER = detectTier();
// a phone or tablet: touch first, small screen
export const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
// few cores or little memory (most budget Android phones): go lighter still
export const WEAK = TIER === 0 || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;

const dev = window.devicePixelRatio || 1;
// Phones: hardware multisampling (MSAA) is close to free on their tile-based GPUs and is what
// keeps thousands of thin strands from turning into jagged, pixelated stair-steps, so it is on.
// With it, 1.5x already looks clean, and it is cheaper than the old 1.6x without: 2x made
// the phone shade ~1.8x the pixels and dropped the dancer to slow motion.
export const QUALITY = PHONE
  ? WEAK
    ? { detail: 0.22, minDetail: 0.14, maxDpr: Math.min(dev, 1.3), minDpr: Math.min(dev, 1.15), lastDpr: Math.min(dev, 1), shadows: false, aa: true }
    : { detail: 0.34, minDetail: 0.2, maxDpr: Math.min(dev, 1.5), minDpr: Math.min(dev, 1.25), lastDpr: Math.min(dev, 1.1), shadows: false, aa: true }
  : TIER >= 2
    ? { detail: 1, minDetail: 0.45, maxDpr: Math.min(dev, 2), shadows: true, aa: true }
    : { detail: WEAK ? 0.45 : 0.6, minDetail: 0.3, maxDpr: Math.min(dev, 1.5), shadows: !WEAK, aa: true };
// The lowest resolution auto-quality drops to before it thins the fur instead: the screen's own
// pixels on a computer; on a phone (whose CSS pixel is 2-3 real ones) well above 1x, because
// 1x there is visibly blocky. Only a machine that still can't keep up at the fewest strands
// goes a little lower, to LAST_DPR.
export const MIN_DPR = QUALITY.minDpr ?? Math.min(1, QUALITY.maxDpr);
export const LAST_DPR = QUALITY.lastDpr ?? 0.85;
