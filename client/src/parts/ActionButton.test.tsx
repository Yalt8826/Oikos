import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ActionButton } from './ActionButton'

const onTap = vi.fn()
const onHold = vi.fn()
const underneath = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  render(
    <>
      <button onClick={underneath}>Notes</button>
      <ActionButton of="habits" label="Tick Gym" icon="tick" tag="Gym" onTap={onTap} onHold={onHold} />
    </>,
  )
})
afterEach(() => {
  cleanup()
  vi.runAllTimers() // let the dropped-tap listener go before the next test
  vi.useRealTimers()
  vi.clearAllMocks()
})
const round = () => screen.getByRole('button', { name: /Tick Gym/ })
const row = () => screen.getByRole('button', { name: 'Notes' })

test('a tap does the action and does not open the switcher', () => {
  fireEvent.pointerDown(round(), { button: 0 })
  vi.advanceTimersByTime(140)
  fireEvent.pointerUp(round())
  // Acting this early would open a sheet under the click that is still to come, and close it again.
  expect(onTap).not.toHaveBeenCalled()
  fireEvent.click(round())
  vi.advanceTimersByTime(1000)
  expect(onTap).toHaveBeenCalledTimes(1)
  expect(onHold).not.toHaveBeenCalled()
})

test('Shift and Enter opens the switcher from a keyboard', () => {
  fireEvent.keyDown(round(), { key: 'Enter', shiftKey: true })
  expect(onHold).toHaveBeenCalledTimes(1)
  expect(onTap).not.toHaveBeenCalled()
})

test('holding opens the switcher, and letting go does nothing more', () => {
  fireEvent.pointerDown(round(), { button: 0 })
  vi.advanceTimersByTime(200)
  expect(onHold).toHaveBeenCalledTimes(1)
  fireEvent.pointerUp(round())
  fireEvent.click(row()) // the browser taps what the sheet put under the finger
  expect(onTap).not.toHaveBeenCalled()
  expect(underneath).not.toHaveBeenCalled()
})

test('the next real tap works', () => {
  fireEvent.pointerDown(round(), { button: 0 })
  vi.advanceTimersByTime(900)
  fireEvent.pointerUp(round()) // a long hold makes no tap of its own
  vi.advanceTimersByTime(100)
  fireEvent.click(row())
  expect(underneath).toHaveBeenCalledTimes(1)
})

test('sliding off the button before it fills cancels', () => {
  fireEvent.pointerDown(round(), { button: 0 })
  vi.advanceTimersByTime(140)
  fireEvent.pointerLeave(round())
  fireEvent.pointerUp(round())
  vi.advanceTimersByTime(1000)
  expect(onHold).not.toHaveBeenCalled()
  expect(onTap).not.toHaveBeenCalled()
})
