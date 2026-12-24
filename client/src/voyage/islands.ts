import { C, type Air } from './colours'
import { bayer, blend, dot, floor, hash, lerp, pick, round, sin, W } from './paint'
import { smoke } from './sea'

/** (x, y) is the middle of the foot. */
type Landmark = (x: number, y: number, t: number, air: Air) => void

const grove: Landmark = (x, y, t) => {
  for (const [dx, dy, small] of [[-20, 3, 0.75], [19, 2, 0.8], [0, 0, 1]] as const) {
    for (let j = 0; j < 12 * small; j++) dot(x + dx - 2 + round(sin(j * 0.6) * 1.5), y + dy - j, j % 3 ? C.wood : C.bark, 3)
    for (const [cx, cy, r] of [[-7, -15, 6], [6, -16, 7], [0, -21, 7]] as const)
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          const h = hash(i + 60 + cx + dx, j + 60 + cy)
          if (i * i + j * j > (r * small) ** 2 || h <= 0.08) continue
          const colour = h > 0.84 ? C.olive : i - j * 1.4 > -1 && h > 0.35 ? C.leaf : C.moss
          dot(x + dx + cx * small + i + (h > 0.8 ? round(sin(t * 0.8 + j)) : 0), y + dy + cy * small + j, colour)
        }
  }
}

const temple: Landmark = (x, y) => {
  dot(x - 21, y - 2, C.stone, 42, 4)
  dot(x - 19, y - 4, C.bone, 38, 2)
  for (let n = 0; n < 6; n++) {
    dot(x - 17 + n * 6, y - 19, C.tar, 5, 15)
    dot(x - 17 + n * 6, y - 19, C.ivory, 2, 15)
    dot(x - 15 + n * 6, y - 19, C.stone, 1, 15)
  }
  dot(x - 19, y - 23, C.bone, 38, 4)
  for (let i = -18; i < 18; i += 4) dot(x + i, y - 22, i % 8 ? C.wave : C.rust, 2, 2)
  for (let j = 0; j < 8; j++) dot(x - 20 + j * 2.5, y - 24 - j, j ? C.bone : C.rust, 40 - j * 5)
  dot(x - 1, y - 34, C.gold, 2, 2)
}

/** Of bronze, with spear and shield. */
const athena: Landmark = (x, y) => {
  dot(x - 8, y - 4, C.stone, 16, 6)
  dot(x - 7, y - 5, C.bone, 14)
  for (let j = 0; j < 17; j++) {
    const w = 3 + floor(j / 6)
    dot(x - w, y - 22 + j, C.brass, w * 2)
    dot(x - w, y - 22 + j, C.bronze, 2)
    if (j > 6) dot(x + (j % 2), y - 22 + j, C.gold)
  }
  dot(x - 2, y - 27, C.gold, 4, 4)
  dot(x - 3, y - 29, C.brass, 6, 3)
  dot(x - 4, y - 32, C.gold, 7, 3)
  dot(x - 5, y - 30, C.brass, 2, 6)
  dot(x + 8, y - 36, C.brass, 1, 32)
  dot(x + 7, y - 38, C.gold, 3, 3)
  dot(x + 3, y - 20, C.gold, 5, 2)
  for (let j = -5; j <= 5; j++)
    for (let i = -4; i <= 4; i++)
      if (i * i * 1.5 + j * j < 27) dot(x - 7 + i, y - 11 + j, i * i + j * j < 5 ? C.brass : C.gold)
}

const home: Landmark = (x, y, t, air) => {
  const lit = air.light < 0.55
  dot(x - 20, y - 15, C.bone, 40, 17)
  dot(x + 12, y - 15, C.stone, 8, 17)
  for (let j = 0; j < 7; j++) dot(x - 23 + j * 2, y - 16 - j, j % 2 ? C.rust : C.clay, 46 - j * 4)
  dot(x - 24, y - 17, C.clay, 2, 2)
  dot(x + 22, y - 17, C.clay, 2, 2)
  dot(x - 16, y - 12, lit ? C.brass : C.tar, 14, 14)
  dot(x - 11, y - 9, C.wood, 5, 11)
  for (const i of [-16, -4]) {
    dot(x + i, y - 13, C.ivory, 2, 15)
    dot(x + i - 1, y - 14, C.rust, 4)
  }
  dot(x + 4, y - 11, C.wood, 7, 6)
  dot(x + 5, y - 10, lit ? C.gold : C.tar, 5, 4)
  smoke(x + 3, y - 23, t * 0.6, blend(pick(air.sky, 3), C.stone, 0.45), pick(air.sky, 2))
}

const ON_THE_WAY = [grove, temple, athena] as const
/** Where the break after a round is spent. After the last one it is home. */
export const landmarkOf = (round: number, rounds: number): Landmark =>
  round >= rounds ? home : (ON_THE_WAY[(round - 1) % ON_THE_WAY.length] ?? grove)

/** Near: from 0, just in sight, to 1. */
export function islandAhead(near: number, air: Air, horizon: number) {
  const size = 0.3 + near * 0.7
  const half = 46 * size
  const x = W + half - near * half * 1.7
  for (let i = -half; i <= half; i++) {
    const h = round((1 - (i / half) ** 2) ** 0.7 * 17 * size + sin(i * 0.35) * 1.4 * size)
    for (let j = 0; j <= h; j++) {
      const ground = j < 2 ? C.leaf : bayer(round(x + i), j) > 0.5 ? C.moss : C.forest
      dot(x + i, horizon - h + j, blend(ground, air.land.near, lerp(0.75, 0.15, near)))
    }
  }
  // Something is built on it. What, one sees on landing.
  const top = horizon - round(17 * size)
  const w = round(4 + 8 * size)
  const h = round(2 + 4 * size)
  for (let n = 0; n < w; n += 2) dot(x - w / 2 + n, top - h, C.bone, 1, h + 1)
  dot(x - w / 2 - 1, top - h - 1, C.bone, w + 1)
  dot(x - w / 4, top - h - 2, C.clay, w / 2)
  if (air.light < 0.55) dot(x + w, top - 1, C.gold, 2, 2)
}
