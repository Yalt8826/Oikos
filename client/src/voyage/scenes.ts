import { C, CLOTH, type Air, type Cloth } from './colours'
import { amphora, dog, person, type Pose } from './crew'
import { islandAhead, landmarkOf } from './islands'
import { abs, bayer, blend, clamp, dot, floor, H, hash, lerp, mod, PI, pick, point, round, sin, W } from './paint'
import { clouds, coast, dolphin, glitter, gulls, lights, shootingStar, sky, smoke, stars, water, waves } from './sea'
import { farShip, inKey, ship } from './ships'

export type Outside = {
  air: Air
  /** How far sun and moon have come, from 0 to 1. */
  way: { sun: number; moon: number }
}

/** At work. Progress runs from 0 to 1 over a round, and is null for a session without an end. */
export function voyage(t: number, progress: number | null, { air, way }: Outside) {
  const horizon = round(H * 0.57)
  sky(air, horizon)
  stars(t, air, horizon)
  const light = lights(air, way, horizon)
  clouds(t, air, horizon)
  coast(t, air, horizon)
  if (progress !== null && progress > 0.72) islandAhead((progress - 0.72) / 0.28, air, horizon)
  gulls(t, air, horizon)
  water(air, horizon)
  waves(t, 1, air, horizon)
  glitter(light, t, air, horizon)
  farShip(W * 0.9 + sin(t * 0.05) * 9, horizon + 5, t, true, CLOTH.blue, air)
  farShip(W * 0.27 + sin(t * 0.043 + 2) * 5, horizon + 5, t + 3, true, CLOTH.olive, air)
  const y = round(horizon + (H - horizon) * 0.4)
  ship(round(W * 0.6 - 52), y, t, true, air)
  farShip(W * 0.08 + sin(t * 0.06 + 4) * 7, y + 11, t + 7, true, CLOTH.clay, air)

  // Now and then, so that a look at it finds something new.
  const every = 34
  const turn = floor(t / every)
  const at = t - turn * every - 9
  if (at > 0 && at < 0.9 && air.light < 0.1 && hash(turn, 90) > 0.5) return shootingStar(at, horizon)
  for (const late of [0, 0.7])
    if (at > late && at - late < 1.8) dolphin(at - late, W * 0.44 + late * 26, H - 5 - late * 5, air)
}

type Stay = {
  t: number
  /** How far the tent stands. */
  up: number
  /** From 0, all at work on it, to 1, all at the feast. */
  party: number
  air: Air
}
type Place = { x: number; y: number }

/** In a break: the tent goes up, then all eat, play and dance until it comes down again. */
export function camp(t: number, up: number, party: number, island: ReturnType<typeof landmarkOf>, { air, way }: Outside) {
  const horizon = round(H * 0.45)
  sky(air, horizon)
  stars(t, air, horizon)
  const light = lights(air, way, horizon)
  clouds(t, air, horizon)
  coast(0, air, horizon)
  gulls(t, air, horizon)
  water(air, horizon)
  waves(t, 0.12, air, horizon)
  glitter(light, t, air, horizon)

  const hill = round(W * 0.84)
  slopes(hill, horizon, air)
  island(hill, horizon - 21, t, air)
  farShip(W * 0.25, horizon + 5, t, false, CLOTH.olive, air)
  ship(-26, round(H * 0.7), t, false, air)

  const stay = { t, up, party, air }
  const fire = { x: round(W * 0.68), y: round(H * 0.75) }
  const tent = { x: round(W * 0.43), y: round(H * 0.74) }
  beach(fire, stay)
  pitch(tent, stay)
  burn(fire, stay)
  feast(tent, fire, stay)
}

function slopes(middle: number, horizon: number, air: Air) {
  for (let x = 0; x < W; x++) {
    const h = round(24 * Math.exp(-(((x - middle) / 46) ** 2)) * (1 + sin(x * 0.35) * 0.05) - 1)
    for (let j = 0; j < h + 6 && h > 0; j++) {
      const night = j === 0 ? C.leaf : bayer(x, j) > 0.4 + j / 50 ? C.moss : C.hill
      const day = j < 2 ? C.olive : bayer(x, j) > 0.5 ? C.meadow : C.slope
      dot(x, horizon - h + j, blend(night, day, air.light * 0.9))
    }
  }
}

/** Sand, lit by the fire at night, and the sea washing over its edge. */
function beach(fire: Place, { t, up, air }: Stay) {
  const flicker = (hash(floor(t * 7)) - 0.5) * 0.06
  const heat = 0.35 + up * 0.65
  const surf = round(sin(t * 0.8) * 1.2)
  for (let x = 0; x < W; x++) {
    const bay = H * 0.36 * clamp((W * 0.4 - x) / (W * 0.4)) ** 1.35 - 9 * clamp((x - W * 0.62) / (W * 0.2))
    const edge = round(H * 0.6 + bay + sin(x * 0.17 + 1) * 1.3)
    for (let y = edge; y < H; y++) {
      const b = bayer(x, y)
      const high = b > 0.35 + (y - edge) / 130
      const day = high ? (hash(x, y) > 0.96 ? C.shell : C.sand) : hash(x, y) > 0.94 ? C.pebble : C.wet
      if (air.light > 0.99) {
        point(x, y, day)
        continue
      }
      const near = 1.3 - Math.hypot((x - fire.x) * 0.5, (y - fire.y) * 1.3) / 38
      const lit = near * heat + (b - 0.5) * 0.4 + flicker
      const dusk = 1 - (y - edge) / 60 + (b - 0.5) * 0.5
      const night = lit > 0.95 ? C.ember : lit > 0.68 ? C.glow : lit > 0.4 ? C.dim : dusk > 0.5 ? C.dark : C.darkest
      point(x, y, blend(night, day, air.light))
    }
    if (x >= W * 0.6) continue
    dot(x, edge - 1 + surf, hash(x, floor(t * 2)) > 0.35 ? C.ivory : air.wave.crest)
    if (hash(x, 5) > 0.5) dot(x, edge - 2 + surf, air.wave.crest)
  }
}

/** The tent is the sail of their ship, with the same band. */
function pitch({ x, y }: Place, { t, up, party, air }: Stay) {
  const tall = Math.max(3, round(36 * up))
  const top = y - tall
  const byDay = air.light > 0.55
  const held = party === 0 && up < 1 // the ropes are in their hands, not yet on the pegs
  dot(x, top - 4, C.wood, 2, 5)
  for (let i = 0; i < 8; i++) dot(x + 2 + i, top - 5 + round(sin(i * 0.7 - t * 4) * i * 0.13), C.clay, 1, i < 5 ? 3 : 1)
  for (const side of [-1, 1])
    for (let k = 0; k <= 43; k++) dot(x + side * k, lerp(top, held ? y - 6 : y, k / 43), k % 3 ? C.bone : C.ash)
  for (let j = 0; j < tall; j++) {
    const down = (j + 1) / tall
    const loose = up < 1 ? sin(j * 1.7 + t * 6) * (1 - up) * 2 : 0
    const wide = round((29 + (1 - up) * 8) * down ** 0.82 + loose)
    const door = up > 0.6 ? (j - tall * 0.34) * 0.4 : 0
    const low = tall - j
    for (let i = -wide; i <= wide; i++) {
      let colour = i < -wide * 0.55 ? C.stone : i > wide * 0.8 ? C.ivory : C.bone
      if (abs(i) > 6 && (i + 200) % 11 === 0) colour = C.stone
      if (low === 14 || low === 5 || inKey(12 - low, i + wide)) colour = C.rust
      if (abs(i) < door) {
        const flap = abs(i) > door - 1.5
        const inside = bayer(x + i, j) > 0.72 - down * 0.4 ? C.gold : C.brass
        colour = byDay ? (flap ? C.stone : C.bark) : flap ? C.ivory : inside
      }
      dot(x + i, top + j, colour)
    }
  }
  for (const side of [-1, 1]) dot(x + side * 43, y - 2, C.wood, 1, 4)
}

/** With meat over it, once the tent stands. */
function burn({ x, y }: Place, { t, up, air }: Stay) {
  const heat = 0.35 + up * 0.65
  const beat = floor(t * 9)
  dot(x - 9, y - 14, C.wood, 1, 16)
  dot(x + 9, y - 14, C.wood, 1, 16)
  dot(x - 12, y - 14, C.ash, 25)
  if (up > 0.7) {
    dot(x - 5, y - 16, C.wood, 10, 4)
    dot(x - 4, y - 17 + (sin(t * 5.2) > 0 ? 0 : 5), C.rust, 8)
    dot(x - 6, y - 15, C.bone, 1, 2)
    dot(x + 5, y - 15, C.bone, 1, 2)
  }
  for (let i = -5; i <= 5; i++) {
    const high = round((1 - abs(i) / 6) * 12 * heat * (0.65 + hash(i + 9, beat) * 0.55))
    for (let j = 0; j < high; j++) {
      const q = j / 12 + abs(i) / 10
      dot(x + i, y - j, q < 0.22 ? C.ivory : q < 0.5 ? C.gold : q < 0.78 ? C.clay : C.rust)
    }
  }
  dot(x - 7, y + 1, C.bark, 15, 2)
  dot(x - 6, y, C.wood, 5)
  dot(x + 2, y + 2, C.wood, 6)
  if (air.light >= 0.55) return smoke(x, y - 18, t, C.smoke, pick(air.sky, 5))
  for (let n = 0; n < 8; n++) {
    const age = mod(t * 9 + n * 6, 48)
    if (hash(n, beat) > 0.25) dot(x + sin(age * 0.25 + n * 2) * 6, y - 16 - age, age < 20 ? C.gold : C.rust)
  }
}

type Stand = [x: number, y: number, pose: Pose, way: number]

/** Everyone has a place at the tent while it goes up, and one at the feast. */
function feast(tent: Place, fire: Place, { t, up, party, air }: Stay) {
  const going = party > 0 && party < 1
  const music = sin(t * 5.2)
  const cast = (cloth: Cloth, late: number, at: Stand, then: Stand, own = music) => {
    const [x, y, pose, way] = party === 1 ? then : at
    if (party === 1) return person(x, y, cloth, pose, { way, beat: own })
    const walks = { way: Math.sign(then[0] - x) || 1, beat: sin(t * 9) }
    if (going) return person(lerp(x, then[0], party), lerp(y, then[1], party), cloth, 'walk', walks)
    person(x, y, cloth, pose, { way, beat: pose === 'carry' ? sin(t * 9) : sin(t * 6 + late) })
  }
  const circle = sin(t * 0.45) * 7
  const dance = (n: number): Stand => [fire.x + 41 + n * 11 + circle, fire.y + (n % 2), 'dance', 1]
  const hop = (n: number) => sin(t * 5.2 + n * PI)

  cast(CLOTH.plum, 5, [tent.x - 22, tent.y + 3, 'hammer', -1], [tent.x - 29, tent.y + 12, 'lyre', 1])
  cast(CLOTH.bone, 4, [tent.x + 27, tent.y + 3, 'hammer', 1], [fire.x + 28 + circle * 0.3, fire.y + 9, 'pipes', 1])
  cast(CLOTH.olive, 0, [tent.x - 48, tent.y + 2, 'haul', 1], dance(0), hop(0))
  cast(CLOTH.clay, 1, [tent.x - 57, tent.y + 4, 'haul', 1], dance(1), hop(1))
  cast(CLOTH.gold, 3, [tent.x + 48, tent.y + 2, 'haul', -1], dance(2), hop(2))
  cast(CLOTH.blue, 7, [tent.x + 57, tent.y + 4, 'haul', -1], dance(3), hop(3))
  const jar = lerp(W * 0.22, tent.x + 34, up)
  cast(CLOTH.olive, 6, [jar, tent.y + 13, 'carry', 1], [tent.x + 43, tent.y + 11, 'drink', -1], sin(t * 1.1))
  person(fire.x + 14, fire.y + 3, CLOTH.blue, 'spit', { way: -1 })
  if (party > 0) amphora(tent.x + 32, tent.y + 12)
  dog(tent.x + 12, tent.y + 15 - (party === 1 && hop(1) > 0.5 ? 2 : 0), t)

  if (party !== 1) return
  for (let n = 0; n < 4; n++) {
    const age = mod(t * 5 + n * 9, 30)
    const [x, y] = n % 2 ? [tent.x - 18, tent.y - 8] : [fire.x + 34, fire.y - 10]
    const colour = air.light > 0.55 ? C.rust : age < 20 ? C.gold : C.brass
    const [nx, ny] = [x + sin(age * 0.3 + n) * 4, y - age]
    dot(nx, ny, colour, 2, 2)
    dot(nx + 2, ny - 4, colour, 1, 5)
    dot(nx + 3, ny - 4, colour)
  }
}
