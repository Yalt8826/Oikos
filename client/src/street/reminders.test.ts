import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import type { CalendarEvent } from './ops'
import { nextReminder, remindersDue } from './reminders'

type Examples = {
  zone: string
  events: CalendarEvent[]
  cases: { about: string; now: string; due: [string, string, string][]; next: string | null }[]
}

/** RemindersTest.java holds the phone to the same examples. */
const { zone, events, cases } = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', 'reminders.examples.json'), 'utf8'),
) as Examples

test.each(cases)('$now, $about', ({ now, due, next }) => {
  expect(process.env.TZ).toBe(zone)
  const at = Date.parse(now)
  expect(remindersDue(events, at).map(({ key, title, text }) => [key, title, text])).toEqual(due)
  const coming = events.flatMap((event) => nextReminder(event, at) ?? [])
  expect(coming.length ? Math.min(...coming) : null).toBe(next && Date.parse(next))
})

test('moved to another hour it has another key, so it rings again', () => {
  const [lecture] = events
  if (!lecture) throw new Error('No example')
  const keys = [lecture, { ...lecture, starts_at: '10:05' }].map((event) => remindersDue([event], Date.parse('2026-12-21T10:00'))[0]?.key)
  expect(keys).toEqual(['lecture 2026-12-21 09:50', 'lecture 2026-12-21 09:55'])
})
