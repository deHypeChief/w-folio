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
export const QUALITY = PHONE
  ? WEAK
    ? { detail: 0.22, minDetail: 0.14, maxDpr: Math.min(dev, 1.25), shadows: false, aa: false }
    : { detail: 0.34, minDetail: 0.2, maxDpr: Math.min(dev, 1.6), shadows: false, aa: false }
  : TIER >= 2
    ? { detail: 1, minDetail: 0.45, maxDpr: Math.min(dev, 2), shadows: true, aa: true }
    : { detail: WEAK ? 0.45 : 0.6, minDetail: 0.3, maxDpr: Math.min(dev, 1.5), shadows: !WEAK, aa: true };
// the lowest resolution auto-quality may use: the screen's own pixels (never blurry),
// only a little under on a machine that still can't keep up at the fewest strands
export const MIN_DPR = Math.min(1, QUALITY.maxDpr);
export const LAST_DPR = 0.85;
