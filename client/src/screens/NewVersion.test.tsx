import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const install = vi.hoisted(() => vi.fn<(options: { url: string }) => Promise<void>>())
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => ({ install }),
}))
vi.mock('@capacitor/app', () => ({ App: { getInfo: () => Promise.resolve({ build: '40' }) } }))
vi.mock('@capacitor/haptics', () => ({ Haptics: {}, ImpactStyle: {} }))

let newest: unknown
beforeEach(() => {
  install.mockResolvedValue()
  vi.stubGlobal('indexedDB', {})
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(JSON.stringify(newest))))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})
const show = async () => {
  const { NewVersion } = await import('./NewVersion')
  render(<NewVersion />)
  await new Promise((resolve) => setTimeout(resolve, 20))
}

test.each([null, { code: 40, version: 'v0.1' }, { code: 39, version: 'v0.0' }])(
  'says nothing when the newest is %o',
  async (answer) => {
    newest = answer
    await show()
    expect(screen.queryByRole('button')).toBeNull()
  },
)

test('a newer version is offered, downloaded, and can be tried again', async () => {
  newest = { code: 41, version: 'v0.1-3-gabc1234' }
  await show()
  expect(screen.getByRole('status').textContent).toBe('A new version is ready: v0.1-3-gabc1234')
  install.mockRejectedValueOnce(new Error('No connection'))
  fireEvent.click(screen.getByRole('button', { name: 'Update' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('button', { name: 'Update' })).toBeTruthy()
  expect(install.mock.calls[1]?.[0].url).toMatch(/^https:.*\/api\/app\/oikos\.apk$/)
})
