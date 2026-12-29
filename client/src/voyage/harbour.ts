import { C, CLOTH, type Air } from './colours'
import { person } from './crew'
import { abs, bayer, blend, dot, floor, H, hash, lerp, mod, round, sin, W } from './paint'
import type { Outside } from './scenes'
import { clouds, glitter, gulls, lights, sky, stars, water, waves } from './sea'
import { farShip } from './ships'

/** The way out to sea, with a chain that closes it. Up: from 0, on the ground of the sea, to 1, across the mouth. */
export function harbour(t: number, up: number, { air, way }: Outside) {
  const horizon = round(H * 0.46)
  const foot = horizon + 24
  const [left, right] = [round(W * 0.17), W - round(W * 0.17)]
  sky(air, horizon)
  stars(t, air, horizon, true)
  const light = lights(air, way, horizon)
  clouds(t, air, horizon, true)
  gulls(t, air, horizon)
  sirens(t, air, horizon)
  water(air, horizon)
  waves(t, 0.35, air, horizon)
  glitter(light, t, air, horizon)
  tower(left, foot, true, t, air)
  tower(right, foot, false, t, air)
  chain(left + 5, right - 4, foot, up, t)
  // your boat, which was about to leave
  farShip(round(W * 0.5 - 20), H - 13, t, false, CLOTH.clay, air)
  person(W * 0.5 - 6, H - 16, CLOTH.blue, up > 0.95 ? 'stand' : 'look')
}

const SIREN = [
  '..hhh....', '..hss....', '..hss....', '...ff....', '.wwffff..',
  'wwwwfff..', '.vwwwff..', '..vvv.f..', '...l.l...', '...l.l...',
]
const PLUME: Partial<Record<string, number>> = { h: C.bark, s: C.skin, f: C.plum, w: C.bone, v: C.stone, l: C.gold }
function siren(x: number, y: number, way: 1 | -1) {
  SIREN.forEach((row, j) =>
    [...row].forEach((letter, i) => {
      const colour = PLUME[letter]
      if (colour !== undefined) dot(x + (i - 4) * way, y - 10 + j, colour)
    }),
  )
}

/** What calls from out there: three on their rock, and their song. */
function sirens(t: number, air: Air, horizon: number) {
  const middle = round(W * 0.5)
  for (let i = -21; i <= 21; i++) {
    const high = round((1 - (i / 22) ** 2) ** 0.6 * 9 + sin(i * 0.9) * 1.6 + (abs(i) < 6 ? 4 : 0))
    for (let j = 0; j < high; j++) {
      const stone = j < 2 ? C.stone : bayer(middle + i, j) > 0.5 ? C.ash : C.rock
      dot(middle + i, horizon - high + j + 1, blend(stone, air.land.near, 0.35))
    }
  }
  siren(middle - 13, horizon - 6, 1)
  siren(middle, horizon - 12, 1)
  siren(middle + 13, horizon - 6, -1)
  for (let n = 0; n < 3; n++) {
    const age = mod(t * 7 + n * 9, 27)
    const x = middle - 12 + n * 12 + sin(age * 0.3 + n) * 3
    const y = horizon - 20 - age * 0.7
    const colour = air.light > 0.55 ? C.rust : C.gold
    dot(x, y, colour, 2, 2)
    dot(x + 2, y - 4, colour, 1, 5)
    dot(x + 3, y - 4, colour)
  }
}

/** At the end of its wall, on the left or the right. (x, y) is the middle of its foot. */
function tower(x: number, y: number, isLeft: boolean, t: number, air: Air) {
  const lit = air.light < 0.55
  for (let j = 0; j < 17; j++)
    for (let i = isLeft ? 0 : x; i < (isLeft ? x : W); i++) {
      const seam = j % 5 === 0 || (i + (floor(j / 5) % 2) * 5) % 10 === 0
      dot(i, y - 12 + j, j === 0 ? C.bone : seam || hash(i, j) > 0.9 ? C.ash : C.stone)
    }
  for (let j = 0; j < 46; j++)
    for (let i = -9; i <= 9; i++) {
      const seam = j % 6 === 0 || (i + 40 + (floor(j / 6) % 2) * 4) % 8 === 0
      dot(x + i, y + 4 - j, i > 5 ? C.ash : seam ? C.stone : i < -6 ? C.ivory : C.bone)
    }
  dot(x - 11, y - 44, C.stone, 23, 3)
  dot(x - 11, y - 45, C.ivory, 23)
  for (let i = -11; i < 11; i += 6) dot(x + i, y - 50, C.bone, 4, 5)
  dot(x - 2, y - 35, lit ? C.gold : C.tar, 4, 7)
  dot(x - 1, y - 36, lit ? C.gold : C.tar, 2)
  dot(x, y - 64, C.wood, 1, 14)
  for (let i = 0; i < 10; i++) {
    const flies = round(i * 0.15 + sin(i * 0.6 - t * 5) * i * 0.13)
    dot(x - 1 - i, y - 64 + flies, isLeft ? C.clay : C.sky, 1, i < 7 ? 5 : 2)
  }
  // where the chain comes out
  dot(x - 3, y - 18, C.tar, 7, 6)
  dot(x - 2, y - 17, C.black, 5, 4)
}

function chain(from: number, to: number, y: number, up: number, t: number) {
  const hangs = (x: number) => {
    const k = (x - from) / (to - from)
    return y - 15 + 4 * k * (1 - k) * lerp(74, 13, up)
  }
  // Laid from both ends to the middle, a link every 5 points along the curve, however steep it hangs.
  let last = { x: from, y: hangs(from) }
  const half = [last]
  for (let x = from; x < (from + to) / 2; x += 0.25)
    if (Math.hypot(x - last.x, hangs(x) - last.y) >= 5) half.push((last = { x, y: hangs(x) }))
  const links = [...half, ...half.map(({ x, y }) => ({ x: from + to - x, y })).reverse()]

  const surface = y + 5
  links.forEach((link, n) => {
    const [x, high] = [round(link.x), round(link.y)]
    if (high > surface) return
    if (n % 2) {
      dot(x - 1, high - 1, C.black, 6, 4)
      dot(x, high, C.stone, 4, 2)
      dot(x, high, C.ivory, 3)
    } else {
      dot(x - 2, high - 3, C.black, 8, 8)
      dot(x - 1, high - 2, C.ash, 6, 6)
      dot(x - 1, high - 2, C.bone, 6)
      dot(x - 1, high - 2, C.stone, 1, 6)
      dot(x + 1, high, C.black, 2, 2)
    }
    if (high > surface - 5) dot(x - 4, surface, C.ivory, 9)
    if (up <= 0.35 || up >= 1) return
    const drop = high + 4 + mod(t * 34 + n * 7, 22)
    if (drop < surface) dot(x + 1, drop, C.sky, 1, 2)
  })
}
