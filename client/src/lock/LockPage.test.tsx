import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Now } from './plugin'

const phone = vi.hoisted(() => ({
  closed: vi.fn<() => Promise<unknown>>(),
  leave: vi.fn<(way: { to: string }) => Promise<void>>(),
}))
vi.mock('@capacitor/core', () => ({ registerPlugin: () => phone }))

const TEN = Date.parse('2026-12-23T10:00:00Z')
const at = (minutes: number) => TEN + minutes * 60_000
const ROUND: Now = { why: 'round', since: TEN, until: at(25), ends: at(85), task: 'Read 30 pages', round: 1, rounds: 3 }
const SESSION: Now = { why: 'session', since: TEN, until: null, ends: null, task: 'Read 30 pages', round: 0, rounds: 0 }
const STOPPED: Now = { why: 'stopped', since: at(5), until: at(15), ends: at(15) }
const BREAK: Now = { why: 'break', since: at(26), until: at(30), ends: at(85), task: 'Read 30 pages', round: 2, rounds: 3 }

async function show(app: string | null, now: Now | null) {
  phone.closed.mockResolvedValue({ app, now })
  const { LockPage } = await import('./LockPage')
  render(<LockPage />)
  await act(() => vi.advanceTimersByTimeAsync(1))
}
const words = () => document.querySelector('.say p')?.textContent

beforeEach(() => {
  vi.useFakeTimers({ now: at(10) })
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  phone.leave.mockResolvedValue()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

test('in a round: which app, how long, and the way back to work', async () => {
  await show('Instagram', ROUND)
  expect(screen.getByRole('heading').textContent).toBe('Instagram is closed')
  expect(screen.getByRole('timer').textContent).toBe('15:00')
  expect(words()).toBe('until round 1 of 3 is over. You are on Read 30 pages.')
  await act(() => vi.advanceTimersByTimeAsync(61_000))
  expect(screen.getByRole('timer').textContent).toBe('13:59')
  fireEvent.click(screen.getByRole('button', { name: 'Back to work' }))
  expect(phone.leave).toHaveBeenCalledWith({ to: 'work' })
})

test('in a session without rounds the time counts up', async () => {
  await show('Instagram', SESSION)
  expect(screen.getByRole('timer').textContent).toBe('10:00')
  expect(words()).toBe('of work on Read 30 pages so far. It opens 10 minutes after you stop.')
})

test('stopped: there is no work to go back to', async () => {
  await show('Instagram', STOPPED)
  expect(screen.getByRole('timer').textContent).toBe('5:00')
  fireEvent.click(screen.getByRole('button', { name: 'All right' }))
  expect(phone.leave).toHaveBeenCalledWith({ to: 'home' })
})

test('Settings stay closed until all rounds are over, in a break too', async () => {
  vi.setSystemTime(at(26))
  await show(null, BREAK)
  expect(screen.getByRole('heading').textContent).toBe('Settings are closed')
  expect(screen.getByRole('timer').textContent).toBe('59:00')
  expect(words()).toMatch(/^until the last round is over\. The lock could be switched off in there\./)
  expect(phone.leave).not.toHaveBeenCalled()
})

test('when the round is over it steps aside by itself', async () => {
  await show('Instagram', ROUND)
  phone.closed.mockResolvedValue({ app: 'Instagram', now: BREAK })
  await act(() => vi.advanceTimersByTimeAsync(15 * 60_000 - 1000))
  expect(phone.leave).not.toHaveBeenCalled()
  await act(() => vi.advanceTimersByTimeAsync(2000))
  expect(phone.leave).toHaveBeenCalledWith({ to: 'app' })
})

test('a phone that slept shows what holds now, and not where it was', async () => {
  await show('Instagram', ROUND)
  phone.closed.mockResolvedValue({ app: 'Instagram', now: BREAK })
  vi.setSystemTime(at(27))
  await act(() => vi.advanceTimersByTimeAsync(300))
  expect(phone.leave).toHaveBeenCalledWith({ to: 'app' })
})

test('another app is opened from a notification while this one is shown', async () => {
  await show('Instagram', ROUND)
  phone.closed.mockResolvedValue({ app: 'YouTube', now: ROUND })
  act(() => void window.dispatchEvent(new Event('lock')))
  await act(() => vi.advanceTimersByTimeAsync(1))
  expect(screen.getByRole('heading').textContent).toBe('YouTube is closed')
})
