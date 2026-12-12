// 4 fur looks + 4 flower looks. Colours are sRGB hex.

export const FUR_PRESETS = [
  {
    id: 'fur-azure', kind: 'fur', name: 'Azure Gold',
    bg: ['#e4e4e4', '#a3a3a3'], body: '#262a6a',
    palette: ['#0f22c4', '#2b45e6', '#f6b21c', '#e5920a'],
    tip: '#ffd36a', tipMix: 0.12,
    pattern: { scale: 2.3, contrast: 3.2, jitter: 0.22 },
    fur: { count: 62000, len: 0.25, lenJitter: 0.5, width: 0.016, curl: 0.2, curlFreq: 4.5, gravity: 0.42, lean: 1.0, flex: 2.8, wiggle: 1.2, rootDark: 0.28, rim: 0.18, clump: 0.8, clumpScale: 9 },
    particles: ['#0f22c4', '#f6b21c', '#2b45e6'], emit: 1,
  },
  {
    id: 'fur-candy', kind: 'fur', name: 'Cotton Candy',
    bg: ['#fff0f8', '#e7b3d3'], body: '#b8609a',
    palette: ['#ff6ec2', '#ffc2e6', '#c8b3ff', '#8ad6ff'],
    tip: '#ffffff', tipMix: 0.45,
    pattern: { scale: 1.8, contrast: 2.6, jitter: 0.3 },
    fur: { count: 58000, len: 0.26, lenJitter: 0.45, width: 0.017, curl: 0.38, curlFreq: 8, gravity: 0.18, lean: 0.85, flex: 3.0, wiggle: 1.5, rootDark: 0.45, rim: 0.45, clump: 0.75, clumpScale: 11 },
    particles: ['#ff6ec2', '#c8b3ff', '#ffffff', '#8ad6ff'], emit: 1.2,
  },
  {
    id: 'fur-yeti', kind: 'fur', name: 'Neon Yeti', dark: true,
    bg: ['#4a4d55', '#121316'], body: '#0c0d0e',
    palette: ['#141414', '#2a2a2a', '#a8ff2e', '#e9ffb0'],
    tip: '#f7ffe0', tipMix: 0.25,
    pattern: { scale: 2.8, contrast: 3.4, jitter: 0.15 },
    fur: { count: 60000, len: 0.32, lenJitter: 0.5, width: 0.014, curl: 0.1, curlFreq: 3, gravity: 0.7, lean: 1.15, flex: 2.6, wiggle: 1.0, rootDark: 0.3, rim: 0.5, clump: 0.85, clumpScale: 7 },
    particles: ['#a8ff2e', '#e9ffb0', '#3a3a3a'], emit: 0.9,
  },
  {
    id: 'fur-ember', kind: 'fur', name: 'Ember Fox',
    bg: ['#f7e8d6', '#c59d78'], body: '#4f160a',
    palette: ['#b3120f', '#ff5a00', '#ffb21a', '#fff0d6'],
    tip: '#fff7e8', tipMix: 0.3,
    pattern: { scale: 2.0, contrast: 3.0, jitter: 0.2 },
    fur: { count: 64000, len: 0.24, lenJitter: 0.45, width: 0.014, curl: 0.12, curlFreq: 3.5, gravity: 0.3, lean: 0.95, flex: 2.5, wiggle: 0.9, rootDark: 0.35, rim: 0.4, clump: 0.8, clumpScale: 10 },
    particles: ['#ff5a00', '#ffb21a', '#b3120f'], emit: 0.8,
  },
];

const GREEN = [['#3d7f26', '#a6d66b'], ['#4f9a32', '#c8e88a']];

export const FLOWER_PRESETS = [
  {
    id: 'fl-spring', kind: 'flower', name: 'Spring Blossom',
    bg: ['#8f9c40', '#4b561b'], body: '#34491d',
    pattern: { scale: 2.2, contrast: 3.0, jitter: 0.35 },
    layers: [
      { type: 'leaf', count: 2400, scale: [0.06, 0.085], lift: 0.05, flex: 1.2, flutter: 0.08, colors: GREEN },
      { type: 'blossom', count: 4200, scale: [0.036, 0.052], lift: 0.3, flex: 1.6, flutter: 0.18, colors: [['#fff3ee', '#f39ab0'], ['#ffd6df', '#e0587e'], ['#ffffff', '#ffd23d'], ['#fbe3ea', '#ffb3c6']] },
      { type: 'daisy', count: 1700, scale: [0.028, 0.04], lift: 0.42, flex: 1.8, flutter: 0.15, colors: [['#ffe11a', '#f08a00'], ['#fff4b8', '#ffc800']] },
    ],
    particles: ['#fff3ee', '#ffd6df', '#ffe11a', '#ffffff'], emit: 1.4,
  },
  {
    id: 'fl-succulent', kind: 'flower', name: 'Succulent',
    bg: ['#88923d', '#4b541d'], body: '#123f30',
    pattern: { scale: 2.0, contrast: 2.8, jitter: 0.35 },
    layers: [
      { type: 'rosette', count: 2800, scale: [0.055, 0.08], lift: 0.1, flex: 1.2, flutter: 0.06, colors: [['#1d9a70', '#a8f0c4'], ['#2b8566', '#d4f7da'], ['#3fb58c', '#eaffd8']] },
      { type: 'pom', count: 1500, scale: [0.038, 0.052], lift: 0.35, flex: 1.7, flutter: 0.14, colors: [['#c66fe0', '#ffe3ff'], ['#a54fd6', '#f3c6ff'], ['#e07fd6', '#fff0c4']] },
    ],
    particles: ['#c66fe0', '#f3c6ff', '#a8f0c4'], emit: 1.2,
  },
  {
    id: 'fl-wild', kind: 'flower', name: 'Wildflower',
    bg: ['#8b9540', '#505a1f'], body: '#45200f',
    pattern: { scale: 2.6, contrast: 3.6, jitter: 0.25 },
    layers: [
      { type: 'leaf', count: 2000, scale: [0.055, 0.075], lift: 0.05, flex: 1.2, flutter: 0.08, colors: GREEN },
      { type: 'blossom', count: 5600, scale: [0.03, 0.044], lift: 0.3, flex: 1.7, flutter: 0.18, colors: [['#ff7a18', '#ffd07a'], ['#e4302a', '#ff9b7e'], ['#ffd319', '#fff4a6'], ['#7b3fd6', '#cfb0ff'], ['#ff8db4', '#fff0f6']] },
      { type: 'pom', count: 1300, scale: [0.03, 0.04], lift: 0.38, flex: 1.8, flutter: 0.14, colors: [['#8a46e0', '#e6d2ff'], ['#ff5f8f', '#ffd6e4'], ['#ff8a1c', '#ffe6a8']] },
    ],
    particles: ['#ff7a18', '#ffd319', '#e4302a', '#7b3fd6', '#ff8db4'], emit: 1.4,
  },
  {
    id: 'fl-twilight', kind: 'flower', name: 'Twilight', dark: true,
    bg: ['#4b6378', '#151d27'], body: '#121f38',
    pattern: { scale: 2.2, contrast: 3.0, jitter: 0.3 },
    layers: [
      { type: 'leaf', count: 2200, scale: [0.06, 0.08], lift: 0.05, flex: 1.2, flutter: 0.08, colors: [['#24504f', '#7fbfae']] },
      { type: 'pom', count: 2100, scale: [0.04, 0.055], lift: 0.3, flex: 1.6, flutter: 0.14, colors: [['#3a5ce0', '#c3d0ff'], ['#6f45d8', '#e6dcff'], ['#2b88d8', '#c9f0ff']] },
      { type: 'blossom', count: 2400, scale: [0.034, 0.048], lift: 0.36, flex: 1.7, flutter: 0.18, colors: [['#a8c8ff', '#ffffff'], ['#ffffff', '#ffe27a'], ['#d9c8ff', '#8f6cf0']] },
      { type: 'daisy', count: 800, scale: [0.028, 0.038], lift: 0.44, flex: 1.8, flutter: 0.15, colors: [['#eef3ff', '#ffd84d']] },
    ],
    particles: ['#a8c8ff', '#ffffff', '#6f45d8', '#c3d0ff'], emit: 1.2,
  },
];

export function swatchOf(p) {
  if (p.kind === 'fur') return p.palette;
  const out = [];
  for (const l of p.layers) for (const c of l.colors) if (out.length < 5 && l.type !== 'leaf') out.push(c[0]);
  return out.slice(0, 4);
}
