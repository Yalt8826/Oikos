import { expect, test } from 'vitest'
import { GRIDS, otherDays, type Weeks } from './grid'

const weeks: Weeks = [
  [true, false, true, false, false, false, false],
  [true, false, true, null, 'planned', null, null],
]

test('days split into ticked, empty and planned, without today', () => {
  const { ticked, empty, planned } = otherDays(GRIDS['half-year'], weeks, { week: 1, day: 2 })
  expect(ticked.match(/M/g)).toHaveLength(3)
  expect(empty.match(/M/g)).toHaveLength(6)
  expect(planned.match(/M/g)).toHaveLength(1)
  expect(ticked).toContain('M15.1 0h') // the second Monday: one column along, at the top
  expect(ticked).not.toContain('M15.1 25.2h') // today
})

test.each(['year', 'half-year', 'three-weeks'] as const)('the last day of the %s grid ends at its edge', (name) => {
  const { weeks: count, size, width, height, at } = GRIDS[name]
  const { x, y } = at(count - 1, 6)
  expect([x + size, y + size]).toEqual([expect.closeTo(width), expect.closeTo(height)])
})
