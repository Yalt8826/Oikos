import { expect, test } from 'vitest'
import { GRIDS, lookOf, windowPaths, type Weeks } from './kit'

test('no two of the first sixteen habits look the same', () => {
  const looks = Array.from({ length: 16 }, (_, n) => lookOf(n))
  expect(new Set(looks.map((look) => `${look.roof} ${look.wall}`)).size).toBe(16)
  expect(looks[0]).toEqual({ roof: 'tank', wall: 1 })
  expect(looks[4]).toEqual({ roof: 'tank', wall: 2 })
})

test('windows split into lit and unlit, without today or days to come', () => {
  const weeks: Weeks = [
    [true, false, true, false, false, false, false],
    [true, false, true, null, null, null, null],
  ]
  const { lit, unlit } = windowPaths(GRIDS.habits, weeks, { week: 1, day: 2 })
  expect(lit.match(/M/g)).toHaveLength(3)
  expect(unlit.match(/M/g)).toHaveLength(6)
  expect(lit).toContain('M13.35 0h')
  expect(lit).not.toContain('M13.35 34h')
})
