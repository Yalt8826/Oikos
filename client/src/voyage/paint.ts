/**
 * The picture as numbers, one for each point, as the canvas wants them. There is only ever one voyage on the
 * screen, so there is one picture.
 */
export let W = 0
export let H = 0
let points = new Uint32Array()

export const { round, sin, cos, floor, abs, PI } = Math
export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v))
export const mod = (a: number, n: number) => ((a % n) + n) % n
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k

/** Always the same for the same numbers: what looks scattered stays where it is. */
export function hash(a: number, b = 0): number {
  let n = Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16)
/** The pattern of points between two colours. */
export const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)] ?? 0

const part = (colour: number, shift: number) => (colour >>> shift) & 255
export const blend = (a: number, b: number, k: number) => {
  const mixed = (shift: number) => round(lerp(part(a, shift), part(b, shift), k)) << shift
  return (0xff000000 | mixed(16) | mixed(8) | mixed(0)) >>> 0
}
/** From 0, black, to 1, white. */
export const brightness = (colour: number) =>
  0.2126 * (part(colour, 0) / 255) ** 2.2 + 0.7152 * (part(colour, 8) / 255) ** 2.2 + 0.0722 * (part(colour, 16) / 255) ** 2.2

/** The list always has it; the compiler can't know. */
export const pick = (colours: readonly number[], n: number) => colours[n] ?? 0

export function size(width: number, height: number): ImageData {
  W = width
  H = height
  const picture = new ImageData(W, H)
  points = new Uint32Array(picture.data.buffer)
  return picture
}

export function dot(x: number, y: number, colour: number, w = 1, h = 1) {
  x = round(x)
  y = round(y)
  const left = Math.max(0, x)
  const right = Math.min(W, x + w)
  if (right <= left) return
  const low = Math.min(H, y + h)
  for (let j = Math.max(0, y); j < low; j++) points.fill(colour, j * W + left, j * W + right)
}
/** The same for one point that is known to be in the picture. */
export const point = (x: number, y: number, colour: number) => void (points[y * W + x] = colour)

export const copy = () => points.slice()
/** Leaves points of another picture where this one has not come through yet. Share: from 0 to 1. */
export function dissolve(before: Uint32Array, share: number) {
  if (before.length !== points.length) return
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (bayer(x, y) > share) points[y * W + x] = before[y * W + x] ?? 0
}

export type Put = typeof dot
