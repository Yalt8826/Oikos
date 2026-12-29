import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { ClosedApp, LockState } from '../lock/plugin'

const INSTAGRAM = { id: 'com.instagram.android', name: 'Instagram' }
const YOUTUBE = { id: 'com.google.android.youtube', name: 'YouTube' }
const ICON = 'data:image/png;base64,AA=='
let state: LockState
let refuses: boolean
const phone = vi.hoisted(() => ({
  state: vi.fn(), apps: vi.fn(), choose: vi.fn(), allow: vi.fn(), info: vi.fn(),
}))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true }, registerPlugin: () => phone }))
vi.mock('@capacitor/app', () => ({ App: {} }))
vi.mock('@capacitor/haptics', () => ({ Haptics: {}, ImpactStyle: {} }))

beforeEach(() => {
  vi.stubGlobal('indexedDB', {})
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  state = { allowed: true, apps: [INSTAGRAM], now: null }
  refuses = false
  phone.state.mockImplementation(() => Promise.resolve(structuredClone(state)))
  phone.apps.mockResolvedValue({ apps: [YOUTUBE, INSTAGRAM].map((app) => ({ ...app, icon: ICON })) })
  phone.choose.mockImplementation(({ apps }: { apps: ClosedApp[] }) => {
    if (refuses) return Promise.reject(new Error('No'))
    state = { ...state, apps }
    return Promise.resolve()
  })
  phone.allow.mockResolvedValue(undefined)
  phone.info.mockResolvedValue(undefined)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})
async function show() {
  const { ClosedApps } = await import('./ClosedApps')
  render(<ClosedApps onBack={() => undefined} backTo="Settings" />)
  await screen.findByRole('heading', { name: 'Closed apps' })
}

test('an app is found by its name, added, and taken off again', async () => {
  await show()
  fireEvent.click(screen.getByRole('button', { name: 'Add an app' }))
  const picker = within(screen.getByRole('dialog'))
  await picker.findByRole('button', { name: 'YouTube' })
  expect(picker.queryByRole('button', { name: 'Instagram' })).toBeNull() // it is on the list already
  fireEvent.change(picker.getByLabelText('Add an app'), { target: { value: 'tube' } })
  fireEvent.click(picker.getByRole('button', { name: 'YouTube' }))
  await waitFor(() => expect(phone.choose).toHaveBeenLastCalledWith({ apps: [INSTAGRAM, YOUTUBE] }))
  fireEvent.click(await screen.findByRole('button', { name: 'Take Instagram off the list' }))
  await waitFor(() => expect(phone.choose).toHaveBeenLastCalledWith({ apps: [YOUTUBE] }))
})

test.each([
  ['round', new Date(2026, 11, 23, 17, 25).getTime(), 'A pomodoro is running. You can change this from 17:25.'],
  ['session', null, 'A session is running. You can change this 10 minutes after you stop it.'],
  ['stopped', new Date(2026, 11, 23, 17, 25).getTime(), 'You have just stopped working. You can change this from 17:25.'],
] as const)('nothing can be changed: %s', async (why, ends, words) => {
  state = { ...state, now: { why, since: 0, until: ends, ends } }
  await show()
  expect(screen.getByText(words)).toBeTruthy()
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add an app' }).disabled).toBe(true)
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Take Instagram off the list' }).disabled).toBe(true)
})

test('a session began elsewhere meanwhile: the phone refuses, and the page says so', async () => {
  await show()
  refuses = true
  fireEvent.click(screen.getByRole('button', { name: 'Take Instagram off the list' }))
  expect((await screen.findByRole('alert')).textContent).toBe('This can only be changed when no session is running.')
})

test('until Android allows it, the page says how, and Today that the lock is off', async () => {
  state = { ...state, allowed: false }
  await show()
  fireEvent.click(screen.getByRole('button', { name: 'Open Accessibility' }))
  fireEvent.click(screen.getByRole('button', { name: 'Open App info' }))
  expect(phone.allow).toHaveBeenCalledOnce()
  expect(phone.info).toHaveBeenCalledOnce()
  cleanup()
  const { LockOff } = await import('./ToLock')
  const open = vi.fn()
  render(<LockOff onOpen={open} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Turn on' }))
  expect(open).toHaveBeenCalledOnce()
})

test('nobody who has chosen no apps hears that the lock is off', async () => {
  state = { allowed: false, apps: [], now: null }
  const { LockOff } = await import('./ToLock')
  render(<LockOff onOpen={() => undefined} />)
  await waitFor(() => expect(phone.state).toHaveBeenCalled())
  expect(screen.queryByRole('button')).toBeNull()
})
