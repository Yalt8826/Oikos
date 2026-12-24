import { AIRS, type Air } from './colours'
import { blend, lerp, mod, PI } from './paint'

/** Where the sun is worked out for: the middle of India. A town at its edge is up to half an hour off. */
const HERE = { north: 21.1, east: 79.1 }
const DAY_MS = 24 * 3600_000
const rad = (degrees: number) => (degrees * PI) / 180

/** In hours of the local clock. */
export type Sun = { rise: number; set: number }

/** To within a few minutes, which is less than a picture can show. */
export function sunOn(date: Date, here = HERE): Sun {
  const [first, noon] = [Date.UTC(date.getFullYear(), 0, 0), Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12)]
  const turn = rad((360 / 365.24) * ((noon - first) / DAY_MS - 81))
  const tilt = rad(23.44) * Math.sin(turn)
  // The sun is up to a quarter of an hour ahead of the clock or behind it.
  const ahead = 9.87 * Math.sin(2 * turn) - 7.53 * Math.cos(turn) - 1.5 * Math.sin(turn)
  const middle = 12 - here.east / 15 - ahead / 60 - date.getTimezoneOffset() / 60
  // Its upper edge, bent up by the air: 0.83 degrees below the horizon. Far north it may never set.
  const high = (Math.sin(rad(-0.83)) - Math.sin(rad(here.north)) * Math.sin(tilt)) / (Math.cos(rad(here.north)) * Math.cos(tilt))
  const half = (Math.acos(Math.min(0.99, Math.max(-0.99, high))) * 12) / PI
  return { rise: middle - half, set: middle + half }
}

export const hourOf = (at: Date) => at.getHours() + at.getMinutes() / 60 + at.getSeconds() / 3600

/** The air at an hour of the day. Between two of these it changes as slowly as outside. */
export function airAt(hour: number, { rise, set }: Sun): Air {
  const { night, dawn, gold, day, dusk } = AIRS
  const changes: [number, Air][] = [
    [rise - 1.3, night], [rise - 0.2, dawn], [rise + 0.7, gold], [rise + 2, day],
    [set - 1.8, day], [set - 0.5, gold], [set + 0.25, dusk], [set + 1.3, night],
  ]
  const next = changes.findIndex(([from]) => from > hour)
  const [before, after] = [changes[next - 1], changes[next]]
  if (!before || !after) return night
  return mix(before[1], after[1], (hour - before[0]) / (after[0] - before[0]))
}

function mix(a: Air, b: Air, k: number): Air {
  if (a === b) return a
  const list = (one: readonly number[], other: readonly number[]) => one.map((c, n) => blend(c, other[n] ?? c, k))
  return {
    light: lerp(a.light, b.light, k),
    sky: list(a.sky, b.sky),
    sea: list(a.sea, b.sea),
    cloud: { light: blend(a.cloud.light, b.cloud.light, k), dark: blend(a.cloud.dark, b.cloud.dark, k) },
    wave: { line: blend(a.wave.line, b.wave.line, k), crest: blend(a.wave.crest, b.wave.crest, k) },
    glint: { bright: blend(a.glint.bright, b.glint.bright, k), soft: blend(a.glint.soft, b.glint.soft, k) },
    land: { far: blend(a.land.far, b.land.far, k), near: blend(a.land.near, b.land.near, k) },
  }
}

/** How far the sun has come over the sky, from 0 to 1, or the moon at night. */
export const wayOf = (hour: number, { rise, set }: Sun) => {
  const long = set - rise
  const sun = (hour - rise) / long
  return { sun, moon: mod(hour - set, 24) / (24 - long) }
}
