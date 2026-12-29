/**
 * The colours of the voyage. They are a painting, not parts of the app, so they are not in tokens.css; the
 * words over it take theirs from there. src/tokens.test.ts allows them in this file only.
 */

/** The canvas wants red last. */
const paint = (hex: string) =>
  (0xff000000 | (parseInt(hex.slice(5, 7), 16) << 16) | (parseInt(hex.slice(3, 5), 16) << 8) | parseInt(hex.slice(1, 3), 16)) >>> 0
const paints = <Name extends string>(hexes: Record<Name, string>) =>
  Object.fromEntries(Object.entries<string>(hexes).map(([name, hex]) => [name, paint(hex)])) as Record<Name, number>

export const C = paints({
  black: '#000000', ivory: '#f4efe0', bone: '#d8cfb8', stone: '#b3ad9f', ash: '#6d685c',
  gold: '#f0c24e', brass: '#b98a2e', bronze: '#6b4a1c',
  clay: '#f58a4e', rust: '#b8552f', wood: '#7a3b24', bark: '#4a2318', tar: '#28130f',
  olive: '#a3c262', leaf: '#5f7a3a', moss: '#2f4024',
  sky: '#74bbf5', wave: '#4a739f', deep: '#2d4a73',
  skin: '#d99a6c', shade: '#a9673f', fur: '#a35c36', furDark: '#6a3820', plum: '#9a4a6a', plumDark: '#6a2c48',
  // the sun, high and low
  noon: '#fff8d8', evening: '#ffe08a', halo: '#ff8a3c',
  smoke: '#efece2',
  // an island ahead, and the one they camp on, by night and by day
  forest: '#1d2a1a', hill: '#141b12', meadow: '#7f9a4c', slope: '#94a85a',
  // the rock of the Sirens
  rock: '#4b483f',
  // the beach by day
  shell: '#fff0c4', sand: '#ecd49c', pebble: '#b8935a', wet: '#dfc284',
  // and at night, from the fire outwards
  ember: '#c98f4e', glow: '#8a5f34', dim: '#574026', dark: '#332a1c', darkest: '#1f1a12',
})

/** Light and dark, for each of the crew. */
export const CLOTH = {
  olive: [C.olive, C.leaf], clay: [C.clay, C.rust], blue: [C.sky, C.wave], gold: [C.gold, C.brass],
  bone: [C.bone, C.stone], plum: [C.plum, C.plumDark],
} as const
export type Cloth = readonly [light: number, dark: number]

/** What the sky and the sea look like at one moment. */
export type Air = {
  /** From the top down to the horizon. */
  sky: readonly number[]
  /** From near to far. */
  sea: readonly number[]
  cloud: { light: number; dark: number }
  wave: { line: number; crest: number }
  glint: { bright: number; soft: number }
  land: { far: number; near: number }
  /** 0 at night, 1 by day. */
  light: number
}
const air = (light: number, sky: string, sea: string, rest: string): Air => {
  const all = (hexes: string) => hexes.split(' ').map((hex) => paint(`#${hex}`))
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0] = all(rest)
  const pairs = { cloud: { light: a, dark: b }, wave: { line: c, crest: d }, glint: { bright: e, soft: f }, land: { far: g, near: h } }
  return { light, sky: all(sky), sea: all(sea), ...pairs }
}

/** Eight for the sky, six for the sea, then clouds, waves, glitter and land. */
export const AIRS = {
  night: air(0, '000000 02040a 050a16 081124 0c1a34 112445 172f58 1f3d6c', '02050b 040b17 071325 0a1c35 0f2747 15325a',
    '0f1c33 0a1426 1d3152 4a739f d8cfb8 4a739f 0b1628 070e1a'),
  dawn: air(0.35, '0a1430 142148 263260 454676 775a80 b27382 e89a80 fbd09a', '0a1630 122243 1f3156 39456c 6a5f7e b98a8c',
    'f0a898 8a6488 33466f c9939a ffd9a8 c98a8a 4a4a74 1c2442'),
  gold: air(0.8, '3f78b8 5a88bb 7c9cb8 a3aeb0 c9b89c e8bf82 f8c76c ffe09a', '173f6e 24507c 3c6386 6b7e8c a8967e e2b876',
    'ffe6bc dba078 4c7192 f3d49a fff0c0 f0c060 8f93a0 4d6472'),
  day: air(1, '3f93dc 4b9ce0 5aa7e4 6cb3e9 82c0ed 9dcff1 bbdff4 dcf0f2', '0f5796 1464a4 1c74b2 2a87c0 4aa0cd 74bcd9',
    'ffffff cfe4ef 3d95cb d8f1f4 ffffff b5e4ef 8db4cd 5f8f9e'),
  dusk: air(0.3, '0a0c22 151434 2a1c48 4c2650 7c3350 b34c48 e0743e f9b45c', '080a1c 11122a 20193a 3d2344 6c3448 b05c48',
    'a8506a 4a2850 3a2850 c0685a ffc070 c8643c 3a2348 160f26'),
}
