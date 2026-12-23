import { expect, test } from 'vitest'
import { addDays } from './days'
import type { Quote } from './ops'
import { quoteFor } from './quotes'

const ADDED = '2026-12-23'
const quotes = (count: number, day = ADDED): Quote[] =>
  Array.from({ length: count }, (_, n) => ({ id: `quote-${day}-${n}`, text: `Quote ${n}`, author: '', day }))
const shown = (from: number, days: number, all: Quote[]) =>
  Array.from({ length: days }, (_, n) => quoteFor(addDays(ADDED, from + n), all)?.id)

test('no quotes, no quote; one quote is there from the day it was added', () => {
  expect(quoteFor(ADDED, [])).toBeUndefined()
  expect(shown(0, 3, quotes(1))).toEqual(Array(3).fill(`quote-${ADDED}-0`))
})

test('two take turns, and with more none comes back within half the set', () => {
  expect(new Set(shown(0, 2, quotes(2))).size).toBe(2)
  const days = shown(1, 200, quotes(10))
  days.forEach((id, n) => expect(days.slice(n + 1, n + 6)).not.toContain(id))
})

test('over a season every quote is shown, none far more than the others', () => {
  const counts = new Map<string | undefined, number>()
  for (const id of shown(1, 300, quotes(10))) counts.set(id, (counts.get(id) ?? 0) + 1)
  expect(counts.size).toBe(10)
  expect(Math.min(...counts.values())).toBeGreaterThan(15)
  expect(Math.max(...counts.values())).toBeLessThan(45)
})

test('adding quotes leaves the days so far as they were', () => {
  const later = addDays(ADDED, 30)
  const before = quotes(8)
  const after = [...before, ...quotes(5, later)]
  expect(shown(0, 31, after)).toEqual(shown(0, 31, before))
  expect(shown(31, 40, after).some((id) => id?.startsWith(`quote-${later}`))).toBe(true)
})

test('years of quotes are worked out in no time', () => {
  const start = performance.now()
  quoteFor(addDays(ADDED, 3650), quotes(200))
  expect(performance.now() - start).toBeLessThan(500)
})
