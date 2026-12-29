import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Pomodoro } from '../street/pomodoro'
import { airAt, sunOn, wayOf } from './air'
import { AIRS } from './colours'
import { harbour } from './harbour'
import { size } from './paint'
import { Voyage } from './Voyage'

const clock = (hours: number) => `${Math.floor(hours)}:${String(Math.round((hours % 1) * 60)).padStart(2, '0')}`

test('the sun rises and sets when it does outside', () => {
  // Nagpur, close to the middle of India, as almanacs give it: 6:47 and 17:38, then 5:32 and 18:59.
  const winter = sunOn(new Date(2026, 11, 24, 12))
  const summer = sunOn(new Date(2026, 5, 21, 12))
  for (const [is, about] of [[winter.rise, 6.78], [winter.set, 17.63], [summer.rise, 5.53], [summer.set, 18.98]] as const) {
    expect(Math.abs(is - about), `${clock(is)} instead of ${clock(about)}`).toBeLessThan(0.1)
  }
  // Where the sun does not set in summer, a day is only very long.
  const north = sunOn(new Date(2026, 5, 21, 12), { north: 70, east: 20 })
  expect(north.set - north.rise).toBeGreaterThan(20)
})

test('day and night come as slowly as outside, without a jump', () => {
  const sun = { rise: 6.8, set: 17.6 }
  expect(airAt(12, sun)).toBe(AIRS.day)
  expect(airAt(0.5, sun)).toBe(AIRS.night)
  expect(airAt(23.5, sun)).toBe(AIRS.night)
  let before = airAt(0, sun)
  for (let hour = 0; hour <= 24; hour += 1 / 60) {
    const now = airAt(hour, sun)
    expect(Math.abs(now.light - before.light)).toBeLessThan(0.03)
    before = now
  }
})

// --- The pictures themselves, on a pretend canvas

const frames: Uint32Array[] = []
let draw: FrameRequestCallback
let resized: () => void
let time = 1000
/** The picture so many milliseconds later. */
const next = (later = 100) => {
  const seen = frames.length
  draw((time += later))
  expect(frames).toHaveLength(seen + 1)
  return frames.at(-1) ?? new Uint32Array()
}
const share = (picture: Uint32Array, is: (point: number, n: number) => boolean) =>
  picture.filter(is).length / picture.length

beforeEach(() => {
  frames.length = 0
  class Picture {
    data: Uint8ClampedArray
    constructor(readonly width: number, readonly height: number) {
      this.data = new Uint8ClampedArray(width * height * 4)
    }
  }
  vi.stubGlobal('ImageData', Picture)
  vi.stubGlobal('ResizeObserver', class { constructor(then: () => void) { resized = then } observe() {} disconnect() {} })
  vi.stubGlobal('requestAnimationFrame', (then: FrameRequestCallback) => ((draw = then), 1))
  vi.stubGlobal('cancelAnimationFrame', () => undefined)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const context = {
    createImageData: (w: number, h: number) => new Picture(w, h),
    putImageData: ({ data }: Picture) => void frames.push(new Uint32Array(data.buffer.slice(0))),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as null)
  vi.spyOn(HTMLCanvasElement.prototype, 'clientWidth', 'get').mockReturnValue(915)
  vi.spyOn(HTMLCanvasElement.prototype, 'clientHeight', 'get').mockReturnValue(412)
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const PLAN = { focus: 25, rest: 5, rounds: 4, task_id: 'read', ids: ['a', 'b', 'c', 'd'] }
const at = (hour: number): Pomodoro => ({ ...PLAN, round: 1, resting: false, since: new Date(2026, 11, 24, hour).toISOString() })

test.each([0, 6.5, 7.5, 12, 17.5, 18, 22])('at %s h there is a whole picture, which moves, for every kind of session', (hour) => {
  vi.setSystemTime(new Date(2026, 11, 24, Math.floor(hour), (hour % 1) * 60 + 1))
  const round = at(Math.floor(hour))
  const all = [null, round, ...[1, 2, 3, 4].map((n) => ({ ...round, round: n, resting: true }))]
  for (const pomodoro of all) {
    const { unmount } = render(<Voyage pomodoro={pomodoro} onDaylight={() => undefined} />)
    resized()
    const first = next()
    const second = next(500)
    expect(first).toHaveLength(304 * 137)
    expect(share(first, (point) => point >>> 24 !== 255)).toBe(0) // nothing left out
    expect(share(first, (point) => point === 0xff000000)).toBeLessThan(0.3) // even at night
    expect(share(second, (point, n) => point !== first[n])).toBeGreaterThan(0.01)
    unmount()
  }
})

test.each([0, 7, 12, 18])('the harbour at %s h: a whole picture, and the chain comes up in it', (hour) => {
  const sun = { rise: 6.8, set: 17.6 }
  const outside = { air: airAt(hour, sun), way: wayOf(hour, sun) }
  const paint = (up: number) => {
    const picture = size(137, 130)
    harbour(100, up, outside)
    return new Uint32Array(picture.data.buffer)
  }
  const [open, closed] = [paint(0), paint(1)]
  expect(share(closed, (point) => point >>> 24 !== 255)).toBe(0)
  expect(share(closed, (point) => point === 0xff000000)).toBeLessThan(0.3)
  expect(share(closed, (point, n) => point !== open[n])).toBeGreaterThan(0.02)
  expect(paint(1)).toEqual(closed) // it can stand still
})

test('a break comes through the round before it, point by point', () => {
  vi.setSystemTime(new Date(2026, 11, 24, 12, 10))
  const { rerender } = render(<Voyage pomodoro={at(12)} onDaylight={() => undefined} />)
  resized()
  const sea = next()
  const rest = { ...at(12), resting: true, since: new Date(2026, 11, 24, 12, 9).toISOString() }
  rerender(<Voyage pomodoro={rest} onDaylight={() => undefined} />)
  const start = next()
  const half = next(450)
  const end = next(1000)
  const like = (picture: Uint32Array, other: Uint32Array) => share(picture, (point, n) => point === other[n])
  expect(like(start, sea)).toBe(1)
  expect(like(half, sea)).toBeGreaterThan(like(end, sea) + 0.2)
  expect(like(half, sea)).toBeLessThan(0.8)
  expect(like(end, next())).toBeGreaterThan(0.9)
})

test('the words over it are told whether the sky is bright, once', () => {
  vi.setSystemTime(new Date(2026, 11, 24, 12))
  const told: boolean[] = []
  render(<Voyage pomodoro={null} onDaylight={(bright) => told.push(bright)} />)
  resized()
  next()
  next()
  expect(told).toEqual([true])
  vi.setSystemTime(new Date(2026, 11, 24, 20))
  next()
  expect(told).toEqual([true, false])
})
