import { C, type Cloth } from './colours'
import { dot, floor, round, type Put } from './paint'

const PELT: Partial<Record<string, number>> = { D: C.fur, d: C.furDark, k: C.black }
const DOG = ['......dd.', '.....DDDD', '.....DDkDk', '....DDDDD', '..DDDDD..', '..DDDDD..', '..DDDDD..', '..D.d.D..']

export function dog(x: number, y: number, t: number, put: Put = dot) {
  DOG.forEach((row, j) =>
    [...row].forEach((letter, i) => {
      const colour = PELT[letter]
      if (colour !== undefined) put(x + i, y - 8 + j, colour)
    }),
  )
  const up = floor(t * 4) % 6 < 3 ? 0 : 1
  put(x, y - 5 - up, C.fur)
  put(x - 1, y - 6 - up, C.fur)
  put(x - 2, y - 7 - up * 2, C.fur)
}

export function amphora(x: number, y: number) {
  dot(x - 2, y - 10, C.black, 5)
  dot(x - 1, y - 9, C.clay, 3, 2)
  dot(x - 3, y - 7, C.clay, 7, 5)
  dot(x - 3, y - 5, C.black, 7, 2)
  dot(x - 2, y - 2, C.rust, 5)
  dot(x - 1, y - 1, C.black, 3)
  dot(x - 3, y - 9, C.black, 1, 2)
  dot(x + 3, y - 9, C.black, 1, 2)
}

export type Pose = 'steer' | 'look' | 'walk' | 'carry' | 'haul' | 'hammer' | 'dance' | 'drink' | 'pipes' | 'lyre' | 'spit' | 'stand'
type How = {
  /** 1 looks to the right, -1 to the left. */
  way?: number
  /** Where in the movement: from -1 to 1. */
  beat?: number
  /** With the helmet of a lookout. */
  crest?: boolean
  put?: Put
}

/** One of the crew, 14 points tall. (x, y) is below the feet. */
export function person(x: number, y: number, [light, dark]: Cloth, pose: Pose, { way = 1, beat = 0, crest = false, put = dot }: How = {}) {
  x = round(x)
  y = round(y)
  if (pose === 'dance' && beat > 0.2) y -= 1
  const p = (i: number, j: number, colour: number, w = 1, h = 1) => put(way > 0 ? x + i : x - i - w + 1, y + j, colour, w, h)
  const { skin, shade } = C
  const sits = pose === 'lyre'
  const leans = pose === 'haul' ? -1 : pose === 'hammer' ? 1 : 0

  if (sits) {
    p(-3, -3, C.ash, 6, 3)
    p(1, -5, skin, 4, 2)
    p(4, -3, shade, 1, 3)
    p(4, 0, C.bark, 2)
  } else {
    const stride = pose === 'walk' || pose === 'carry' || pose === 'dance' ? round(beat * 1.6) : leans ? 1 : 0
    p(-1 - stride, -4, skin, 1, 4)
    p(1 + stride, -4, shade, 1, 4)
  }
  const foot = sits ? -4 : -3
  for (let j = 0; j < 7; j++) {
    const lean = round((leans * j) / 4)
    p(-2 + lean, foot - j, j === 3 ? dark : light, 5)
    p(-2 + lean, foot - j, dark)
  }
  const top = foot - 7
  const s = leans * 2
  p(-1 + s, top - 2, skin, 3, 3)
  p(-2 + s, top - 4, C.bark, 4, 2)
  p(-2 + s, top - 3, C.bark, 1, 2)
  if (crest) {
    p(-2 + s, top - 4, C.gold, 5, 2)
    p(-2 + s, top - 2, C.brass, 1, 2)
    p(-3 + s, top - 6, C.clay, 5, 2)
    p(-4 + s, top - 5, C.rust, 1, 4)
  }

  const a = top + 2 // the shoulders
  switch (pose) {
    case 'dance':
      p(3, a - 1, skin, 2)
      p(5, a - 2, skin)
      p(-4, a - 1, skin, 2)
      p(-5, a - 2, skin)
      break
    case 'haul':
      p(1, a, skin, 4)
      p(1, a + 2, shade, 3)
      break
    case 'hammer': {
      const up = beat > 0
      p(4, up ? a - 3 : a + 1, skin, 1, 3)
      p(5, up ? a - 4 : a + 4, C.wood, 3)
      p(7, up ? a - 6 : a + 4, C.ash, 2, 3)
      break
    }
    case 'carry':
      p(3, a - 3, skin, 1, 4)
      amphora(way > 0 ? x + 2 : x - 2, y + top - 2)
      break
    case 'drink': {
      const [arm, cup] = beat > 0 ? [a - 1, a - 5] : [a, a - 3]
      p(3, arm, skin, beat > 0 ? 1 : 2)
      p(beat > 0 ? 4 : 5, beat > 0 ? a - 4 : a - 2, skin, 1, beat > 0 ? 3 : 2)
      p(beat > 0 ? 3 : 4, cup, C.clay, 4)
      p(beat > 0 ? 4 : 5, cup + 1, C.black, 2)
      break
    }
    case 'pipes':
      p(3, a - 1, skin, 2)
      for (let n = 0; n < 7; n++) {
        p(3 + n, top + round(n * 0.25), C.ivory)
        p(3 + n, top + 1 + round(n * 0.7), C.bone)
      }
      break
    case 'lyre':
      p(3, a + 1, skin, 2)
      p(5, a - 5, C.gold, 1, 7)
      p(10, a - 5, C.gold, 1, 7)
      p(5, a + 2, C.brass, 6, 2)
      p(4, a - 5, C.wood, 8)
      p(7, a - 4, C.ivory, 1, 6)
      p(9, a - 4, C.ivory, 1, 6)
      p(7 + (beat > 0 ? 1 : 0), a - 1, skin, 2)
      break
    case 'spit':
      p(3, a, skin, 4)
      break
    case 'look':
      p(3, a, skin, 3)
      p(5, a - 1, skin, 2)
      p(-3, a - 9, C.wood, 1, 20)
      p(-3, a - 11, C.stone, 1, 3)
      break
    case 'steer':
      p(3, a, skin, 2)
      break
    case 'walk':
    case 'stand':
      p(-1, a, skin, 1, 4)
  }
}
