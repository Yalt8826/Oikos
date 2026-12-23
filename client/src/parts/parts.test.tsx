import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Choices } from './Form'
import { GRIDS, type Weeks } from './grid'
import { HabitCard, type Mark } from './HabitCard'
import { Sheet } from './Sheet'
import { TaskRow } from './TaskRow'

afterEach(cleanup)

const weeks: Weeks = [Array<boolean>(7).fill(true), [true, true, false, null, null, null, null]]

function habit(mark: Mark, onTick = vi.fn(), onOpen = vi.fn()) {
  render(
    <HabitCard
      name="Gym"
      status="2 of 4 this week"
      grid={GRIDS['half-year']}
      weeks={weeks}
      weekday={2}
      mark={mark}
      labels={[{ week: 1, label: 'Dec' }]}
      onTick={onTick}
      onOpen={onOpen}
      openLabel="Change Gym"
    />,
  )
  return { onTick, onOpen }
}

test.each<[Mark, string, string]>([
  ['open', 'Tick Gym for today', 'false'],
  ['done', 'Gym: done today, tap to undo', 'true'],
  ['queued', 'Gym: done today, tap to undo', 'true'],
  ['stuck', "The tick for Gym didn't save. Try again", 'true'],
])('a habit that is %s says so to a screen reader', (mark, label, pressed) => {
  habit(mark)
  expect(screen.getByRole('button', { name: label }).getAttribute('aria-pressed')).toBe(pressed)
})

test('ticking and changing a habit are separate buttons', () => {
  const { onTick, onOpen } = habit('open')
  fireEvent.click(screen.getByRole('button', { name: 'Tick Gym for today' }))
  expect([onTick.mock.calls.length, onOpen.mock.calls.length]).toEqual([1, 0])
  fireEvent.click(screen.getByRole('button', { name: 'Change Gym' }))
  expect([onTick.mock.calls.length, onOpen.mock.calls.length]).toEqual([1, 1])
})

test('a task row ticks at the box and opens at the words', () => {
  const onTick = vi.fn()
  const onOpen = vi.fn()
  render(<TaskRow subject="Buy eggs" meta="" by="" mark="open" onTick={onTick} onOpen={onOpen} />)
  fireEvent.click(screen.getByRole('button', { name: 'Mark Buy eggs done' }))
  expect([onTick.mock.calls.length, onOpen.mock.calls.length]).toEqual([1, 0])
  fireEvent.click(screen.getByText('Buy eggs'))
  expect([onTick.mock.calls.length, onOpen.mock.calls.length]).toEqual([1, 1])
})

test('choices show what is chosen and report a new choice', () => {
  const onChoose = vi.fn()
  const options = [1, 2, 3].map((value) => ({ value, label: String(value) }))
  render(<Choices label="Times a week" options={options} chosen={(n) => n === 2} onChoose={onChoose} />)
  expect(screen.getByRole('group', { name: 'Times a week' })).toBeTruthy()
  expect(screen.getByRole('button', { pressed: true }).textContent).toBe('2')
  fireEvent.click(screen.getByRole('button', { name: '3' }))
  expect(onChoose).toHaveBeenCalledWith(3)
})

test('a closed sheet cannot be reached, and Escape closes an open one', () => {
  const onClose = vi.fn()
  const sheet = (open: boolean) => (
    <Sheet open={open} number={1} label="New task" of="tasks" onClose={onClose}>
      <button type="button">Add task</button>
    </Sheet>
  )
  const { rerender, container } = render(sheet(false))
  expect(container.querySelector('.sheet')?.hasAttribute('inert')).toBe(true)
  rerender(sheet(true))
  expect(container.querySelector('.sheet')?.hasAttribute('inert')).toBe(false)
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(1)
})
