import { C, CLOTH, type Air, type Cloth } from './colours'
import { dog, person } from './crew'
import { abs, clamp, cos, dot, floor, hash, lerp, mod, PI, round, sin, type Put } from './paint'

/** The Greek key, as on the band under every title of the app. */
export const KEY = ['1111111.', '1.....1.', '1.111.1.', '1.1...1.', '1.11111.', '1.......']
export const inKey = (row: number, x: number) => KEY[row]?.[mod(x, 8)] === '1'

const LONG = 104
/** The six who row, from the stern. */
const ROWERS: [seat: number, cloth: Cloth][] = [
  [28, CLOTH.olive], [36, CLOTH.clay], [44, CLOTH.gold], [60, CLOTH.plum], [68, CLOTH.olive], [76, CLOTH.clay],
]
const SHIELDS: [x: number, colour: number][] = [
  [23, C.gold], [32, C.ivory], [40, C.clay], [56, C.sky], [64, C.ivory], [72, C.olive],
]
const STERN = [[0, -31], [1, -32], [2, -33], [3, -34], [5, -34], [6, -33], [2, -31], [4, -32]] as const

/** (x, y): the stern on the water line. It rides the waves by shifting its columns. Ashore its mast is down. */
export function ship(x: number, y: number, t: number, sailing: boolean, air: Air) {
  const swell = sin(t * 1.15) * (sailing ? 1.5 : 0.6)
  const pitch = sin(t * 1.15 - 1.1) * (sailing ? 2.6 : 0.8)
  const put: Put = (i, j, colour, w = 1, h = 1) => {
    for (let n = 0; n < w; n++) dot(x + i + n, y + j + round(swell + ((i + n) / LONG - 0.5) * pitch), colour, 1, h)
  }
  const line = (x0: number, y0: number, x1: number, y1: number, colour: number, every = 1) => {
    const n = Math.max(abs(x1 - x0), abs(y1 - y0))
    for (let k = 0; k <= n; k += every) put(round(lerp(x0, x1, k / n)), round(lerp(y0, y1, k / n)), colour)
  }
  const stroke = (t * 2 * PI) / 2.8

  if (sailing) {
    sail(put, line, t)
    crew(put, line, t, stroke)
  } else {
    line(14, -17, 84, -13, C.wood)
    line(14, -18, 84, -14, C.rust)
    for (const i of [22, 80]) put(i, -16, C.wood, 1, 6)
  }
  hull(put)
  lamp(put, t, air)
  if (sailing) oars(put, line, stroke, air)

  const beat = floor(t * 7)
  for (let i = 6; i < 106; i += 2) {
    const h = hash(i, beat)
    if (h > 0.35) dot(x + i, y + 5 + round(swell), h > 0.8 ? C.ivory : air.wave.crest, h > 0.7 ? 3 : 2)
  }
  if (!sailing) return
  for (let n = 0; n < 20; n++) {
    const age = mod(hash(n, 60) * 60 + t * 15, 60)
    const foam = age < 16 ? air.glint.soft : age < 38 ? air.wave.crest : air.wave.line
    dot(x + 6 - age, y + 5 + hash(n, 61) * 6, foam, 3 + floor(hash(n, 62) * 4))
  }
  for (let n = 0; n < 5; n++)
    if (hash(n, beat) > 0.4) dot(x + 104 + hash(n, beat + 9) * 5, y + 2 - hash(n, beat + 5) * 6, air.wave.crest)
}

type Line = (x0: number, y0: number, x1: number, y1: number, colour: number, every?: number) => void

function sail(put: Put, line: Line, t: number) {
  line(53, -71, 4, -28, C.ash, 2)
  line(53, -71, 101, -20, C.ash, 2)
  put(52, -71, C.wood, 2, 62)
  put(52, -71, C.rust, 1, 62)
  for (let i = 0; i < 12; i++) {
    const flutter = round(i * 0.2 + sin(i * 0.6 - t * 5) * i * 0.13)
    put(51 - i, -75 + flutter, i < 9 ? C.clay : C.rust, 1, i < 4 ? 4 : i < 9 ? 3 : 1)
  }
  for (let i = 25; i < 82; i++) put(i, -64, C.wood, 1, 2)
  for (let j = 0; j < 42; j++) {
    const band = j > 11 && j < 22
    const puff = round(sin(PI * (band ? 0.45 : j / 41) * 0.92) * (8 + sin(t * 1.7) * 1.2))
    const left = 28 + round(puff * 0.35)
    const right = 78 + puff
    for (let i = left; i <= right; i++) {
      const across = (i - left) / (right - left)
      if (j > 38 && j - 38 > 3.4 * (1 - abs(across - 0.5) * 1.7)) continue
      let colour = across < 0.08 ? C.ash : across < 0.2 ? C.stone : across > 0.92 ? C.ivory : C.bone
      if (across > 0.2 && round(across * 50) % 10 === 0) colour = C.stone
      if (j === 12 || j === 21 || inKey(j - 14, i - left)) colour = across < 0.1 ? C.wood : C.rust
      put(i, j - 62, colour)
    }
  }
}

/** One steers, six row, one looks out, and the dog. */
function crew(put: Put, line: Line, t: number, stroke: number) {
  person(16, -11, CLOTH.blue, 'steer', { put })
  line(20, -18, 11, -11, C.brass)
  line(11, -11, 2, 6, C.wood)
  put(1, 5, C.wood, 2, 4)
  const lean = sin(stroke) * 2.4
  for (const [seat, [light, dark]] of ROWERS) {
    const at = (up: number) => seat + round((lean * up) / 9)
    for (let up = 0; up < 7; up++) {
      put(at(up), -11 - up, light, 4)
      put(at(up) + 3, -11 - up, dark)
    }
    put(at(8), -21, C.skin, 4, 3)
    put(at(9), -22, C.bark, 4)
    put(at(9) + 3, -21, C.bark, 1, 3)
    line(at(6), -16, seat - 4 + round(lean * 1.4), -13, C.skin)
  }
  person(86, -10, CLOTH.bone, 'look', { put, crest: true })
  dog(91, -11, t, put)
}

function hull(put: Put) {
  for (let i = 0; i < LONG; i++) {
    const back = clamp((18 - i) / 18)
    const front = clamp((i - 87) / 17)
    const top = round(-10 - back ** 1.7 * 20 - front ** 1.6 * 10)
    const low = round(5 - clamp((20 - i) / 20) ** 1.5 * 30 - clamp((i - 92) / 12) ** 1.4 * 17)
    for (let j = top; j < low; j++) put(i, j, plank(i, j, j - top))
  }
  for (const [i, j] of STERN) put(i, j, C.gold)
  for (const [i, colour] of SHIELDS)
    for (let b = -2; b <= 2; b++)
      for (let a = -2; a <= 2; a++) if (a * a + b * b < 7) put(i + a, -6 + b, a || b ? colour : C.tar)
  put(97, 0, C.brass, 12, 2)
  put(99, -1, C.gold, 8)
  // the eye that ships had, so that they find the way
  put(88, -7, C.ivory, 5, 3)
  put(87, -6, C.ivory, 7)
  put(90, -7, C.black, 2, 3)
  put(88, -9, C.black, 5)
}
function plank(i: number, j: number, down: number) {
  if (down === 0) return C.clay
  if (down === 1) return C.rust
  if (down === 11) return C.gold
  if (down < 4) return C.wood
  return j > 2 || (i + j * 7) % 19 === 0 ? C.tar : C.bark
}

function lamp(put: Put, t: number, air: Air) {
  put(9, -36, C.wood, 1, 16)
  const lit = air.light < 0.55
  if (lit) {
    const glow = 4 + (hash(floor(t * 6)) > 0.6 ? 1 : 0)
    for (let j = -glow; j <= glow; j++)
      for (let i = -glow; i <= glow; i++) if (i * i + j * j <= glow * glow && (i + j) & 1) put(9 + i, -38 + j, C.bronze)
  }
  put(8, -39, lit ? C.gold : C.brass, 3, 3)
  put(9, -38, lit ? C.ivory : C.ash)
}

function oars(put: Put, line: Line, stroke: number, air: Air) {
  const swing = sin(stroke)
  const wet = cos(stroke) > -0.15
  for (const [seat] of ROWERS) {
    const [ex, ey] = [seat - 4 + round(swing * 8), wet ? 9 : 5]
    line(seat - 1, -4, ex, ey, C.brass)
    put(ex - 1, ey, C.bone, 2, 2)
    if (!wet || abs(swing) <= 0.55) continue
    put(ex - 3, ey - 1, air.wave.crest, 2)
    put(ex + 2, ey, air.glint.soft, 2)
  }
}

/** The others of the fleet, further off. */
export function farShip(x: number, y: number, t: number, sailing: boolean, [light, dark]: Cloth, air: Air) {
  const bob = round(sin(t * 1.2 + x) * 0.8)
  const put: Put = (i, j, colour, w, h) => dot(x + i, y + j + bob, colour, w, h)
  if (sailing) {
    put(19, -30, C.wood, 1, 27)
    put(9, -28, C.wood, 22)
    for (let i = 0; i < 5; i++) put(18 - i, -32 + round(sin(t * 5 + i) * 0.6), light)
    for (let j = 0; j < 17; j++) {
      const puff = round(sin((PI * j) / 17) * 4)
      const left = 10 + round(puff * 0.3)
      const band = j > 5 && j < 10
      put(left, j - 26, band ? light : C.bone, 19 + puff)
      put(left, j - 26, band ? dark : C.stone, 3)
    }
    for (let n = 0; n < 5; n++) {
      const i = 7 + n * 6 + round(sin(t * 2.2) * 0.8)
      put(i, -7, n % 2 ? light : dark, 2, 3)
      put(i, -9, C.skin, 2, 2)
      put(8 + n * 5 + round(sin(t * 2.2) * 2), 1, C.brass, 1, 2)
    }
  }
  for (let i = 0; i < 39; i++) {
    const top = round(-4 - clamp((8 - i) / 8) ** 1.6 * 8 - clamp((i - 32) / 7) ** 1.5 * 4)
    const low = round(2 - clamp((8 - i) / 8) ** 1.4 * 11 - clamp((i - 34) / 5) * 5)
    for (let j = top; j < low; j++) put(i, j, j === top ? C.rust : j > 0 ? C.tar : C.bark)
  }
  put(36, 0, C.brass, 5)
  put(33, -3, C.ivory, 2)
  for (let i = 1; i < 39; i += 3) if (hash(i, floor(t * 5)) > 0.4) dot(x + i, y + 2, air.wave.crest, 2)
}
