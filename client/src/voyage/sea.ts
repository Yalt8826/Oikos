import { C, type Air } from './colours'
import { abs, bayer, blend, clamp, dot, floor, H, hash, lerp, mod, PI, pick, point, round, sin, W } from './paint'

/** t is in seconds and only ever grows. Horizon: how far down the sky reaches. */

export function sky(air: Air, horizon: number) {
  const steep = lerp(2.8, 1.25, air.light)
  for (let y = 0; y < horizon; y++) {
    const level = 7 * (y / horizon) ** steep
    for (let x = 0; x < W; x++) point(x, y, pick(air.sky, Math.min(7, floor(level + bayer(x, y)))))
  }
}

export function water(air: Air, horizon: number) {
  for (let y = horizon; y < H; y++) {
    const level = 5 * (1 - (y - horizon) / (H - horizon)) ** 1.7
    for (let x = 0; x < W; x++) point(x, y, pick(air.sea, Math.min(5, floor(level + bayer(x, y)))))
  }
}

/** All: also where the time stands on the voyage. */
export function stars(t: number, air: Air, horizon: number, all = false) {
  const bright = 1 - air.light * 2
  for (let i = 0; i < W * 0.6; i++) {
    const y = floor(hash(i, 1) * horizon * 0.9)
    if (hash(i, 2) > bright * (1.1 - y / horizon)) continue
    if (!all && y > 5 && y < 47 && hash(i, 3) < 0.34) continue // the time stands here
    const blinks = hash(i, floor(t * 0.7 + hash(i, 4) * 9)) > 0.9
    const kind = hash(i, 5)
    dot(hash(i, 3) * W, y, blinks ? C.deep : kind > 0.82 ? C.ivory : kind > 0.45 ? C.stone : C.wave)
  }
}

/** Sun and moon go from right to left, and never behind the time. Gives back where the light stands. */
export function lights(air: Air, { sun, moon }: { sun: number; moon: number }, horizon: number): number {
  const across = (way: number) => round(W * (0.95 - 0.55 * way))
  if (sun > -0.06 && sun < 1.06) {
    const x = across(sun)
    const y = round(horizon + 5 - sin(PI * clamp(sun, -0.1, 1.1)) * (horizon - 11))
    const low = clamp(1 - sin(PI * sun) * 2.2)
    const face = blend(C.noon, C.evening, low)
    const halo = blend(pick(air.sky, 6), C.halo, 0.25 + low * 0.5)
    for (let j = -14; j <= 14; j++)
      for (let i = -14; i <= 14; i++) {
        const d = i * i + j * j
        if (d <= 68) dot(x + i, y + j, face)
        else if (d < 196 && bayer(x + i, y + j) > (d - 40) / 160) dot(x + i, y + j, halo)
      }
    return x
  }
  const x = across(moon)
  const y = round(horizon + 9 - sin(PI * moon) * (horizon - 6))
  const r = 8
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      if (i * i + j * j > r * r + 3) continue
      const dark = (i + 3) ** 2 + (j + 2) ** 2 < 7 || (i - 3) ** 2 + (j - 3) ** 2 < 5 || (i - 2) ** 2 + (j + 5) ** 2 < 3
      dot(x + i, y + j, dark ? C.bone : i + j > 7 ? C.stone : C.ivory)
    }
  return x
}

/** They dissolve before they reach the time, unless they may go all the way. */
export function clouds(t: number, air: Air, horizon: number, all = false) {
  for (let n = 0; n < 6; n++) {
    const span = W + 90
    const x = mod(hash(n, 20) * span - t * (0.5 + hash(n, 21) * 0.5), span) - 45
    const y = round(horizon * (0.16 + 0.62 * hash(n, 22)))
    const big = 0.6 + hash(n, 23) * 0.6
    for (const [colour, down] of [[air.cloud.dark, 1], [air.cloud.light, -1]] as const)
      for (let k = 0; k < 6; k++) {
        const r = (3 + hash(n * 7 + k, 24) * 4.5) * big * (1 - abs(k - 2.5) / 5)
        for (let j = -floor(r); j <= 1; j++) {
          const w = round(Math.sqrt(Math.max(0, r * r - j * j)) * 1.7)
          for (let i = -w; i < w; i++) {
            const px = round(x + (k - 2.5) * 7 * big + i)
            if (all || bayer(px, y + j + down) < (px / W - 0.33) * 9) dot(px, y + j + down, colour)
          }
        }
      }
  }
}

/** Two lines of hills, the nearer one passing faster. */
export function coast(t: number, air: Air, horizon: number) {
  const hill = (u: number) => 7 * sin(u * 0.021) + 5 * sin(u * 0.053 + 1) + 1.6 * sin(u * 0.17 + 2)
  for (let x = 0; x < W; x++) {
    const far = round(hill(x + t * 0.5 + 40) + 1)
    const near = round(hill((x + t * 0.9) * 1.3 + 400) - 5)
    if (far > 0) dot(x, horizon - far, air.land.far, 1, far)
    if (near > 0) dot(x, horizon - near, air.land.near, 1, near)
  }
}

/** The way of light on the water, below the sun or the moon. */
export function glitter(x: number, t: number, air: Air, horizon: number) {
  const beat = floor(t * 3)
  for (let y = horizon + 1; y < H; y += 2) {
    const depth = (y - horizon) / (H - horizon)
    if (hash(y, beat) < 0.25 + depth * 0.5) continue
    const w = 2 + floor(hash(y, beat + 7) * (5 + depth * 12))
    dot(x - w / 2 + (hash(y, beat + 3) - 0.5) * (5 + depth * 18), y, depth < 0.3 ? air.glint.bright : air.glint.soft, w)
  }
}

export function waves(t: number, speed: number, air: Air, horizon: number) {
  for (let k = 0, y = horizon + 2; y < H; k++, y += 2 + floor(k * 0.5)) {
    const depth = (y - horizon) / (H - horizon)
    const long = 3 + floor(depth * 14)
    const many = 3 + floor(W / (18 + depth * 42))
    const span = W + long * 2
    for (let n = 0; n < many; n++) {
      const x = mod(hash(k, n) * span - t * speed * (2 + depth * 26), span) - long
      const swell = depth > 0.2 ? round(sin(t * 0.9 + x * 0.09 + k)) : 0
      dot(x, y + swell, hash(k, n + 40) > 0.74 ? air.wave.crest : air.wave.line, long)
      if (depth > 0.35) dot(x + 2, y + swell - 1, air.wave.line, floor(long / 2))
    }
  }
}

export function gulls(t: number, air: Air, horizon: number) {
  if (air.light < 0.6) return
  for (let n = 0; n < 4; n++) {
    const x = mod(hash(n, 70) * 400 + t * (5 + n), W + 60) - 30
    const y = horizon * (0.42 + n * 0.09) + sin(t * 0.7 + n * 2) * 4
    const up = mod(t * 1.7 + n, 4) < 2 && floor(t * 6 + n) % 2 ? 1 : -1
    for (const [i, j] of [[0, 0], [1, 0], [2, 1], [3, 1], [4, 0]] as const) {
      dot(x + i, y - j * up, C.ivory)
      dot(x - i, y - j * up, i > 3 ? C.ash : C.ivory)
    }
  }
}

export function smoke(x: number, y: number, t: number, from: number, to: number) {
  for (let up = 0; up < 44; up++) {
    const wide = 1.5 + up / 12
    const middle = x + sin(up * 0.16 - t * 1.1) * (1 + up / 16) + up * 0.12
    for (let i = -wide; i <= wide; i++) {
      const px = round(middle + i)
      if (bayer(px, y - up + floor(t * 6)) > 0.2 + up / 58) dot(px, y - up, blend(from, to, up / 60))
    }
  }
}

export function shootingStar(at: number, horizon: number) {
  const p = clamp(at / 0.9)
  const x = W * 0.9 - p * 70
  const y = horizon * 0.15 + p * 26
  for (let n = 0; n < 12; n++)
    if (p - n * 0.02 > 0) dot(x + n * 2, y - n * 0.75, n < 2 ? C.ivory : n < 6 ? C.stone : C.deep, 2)
}

/** Its body follows the arc it jumps, which bends it by itself. */
export function dolphin(at: number, x: number, y: number, air: Air) {
  const head = at / 1.5
  for (let n = 0; n < 17; n++) {
    const s = head - n * 0.021
    if (s <= 0 || s >= 1) continue
    const px = x + s * 42
    const py = y - sin(PI * s) * 18
    const fat = n < 2 ? 1 : n < 5 ? 3 : n < 10 ? 4 : n < 14 ? 2 : 1
    dot(px, py - fat / 2, C.wave, 1, fat)
    dot(px, py + fat / 2 - 1, C.stone)
    if (n === 7 || n === 8) dot(px, py - 5 + (n - 7), C.wave, 1, 3)
    if (n === 16) dot(px - 1, py - 2, C.wave, 1, 4)
  }
  for (const s of [0, 1])
    if (abs(head - s) < 0.16)
      for (let n = 0; n < 7; n++) dot(x + s * 42 + (n - 3) * 2, y - hash(n, floor(at * 12)) * 6, air.wave.crest)
}
