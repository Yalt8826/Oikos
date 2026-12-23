import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { TestPage } from './TestPage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const words = () => screen.getByRole('status').textContent

test('lights the window and names the version when the server answers', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ ok: true, version: 'v0.0' }))
  render(<TestPage />)
  expect(words()).toBe('Checking the server')
  await waitFor(() => expect(words()).toBe('Connected, version v0.0'))
  expect(screen.getByRole('img', { name: 'A lit window' })).toBeTruthy()
})

test.each([
  ['the network is gone', async () => Promise.reject(new TypeError('Failed to fetch'))],
  ['the server is failing', async () => new Response('', { status: 502 })],
  ['something else answers', async () => new Response('<html>')],
])('stays dark and says so when %s', async (_name, fetch) => {
  vi.stubGlobal('fetch', fetch)
  render(<TestPage />)
  await waitFor(() => expect(words()).toBe('No connection to the server'))
  expect(screen.getByRole('img', { name: 'A dark window' })).toBeTruthy()
})

test('looks again when the connection returns', async () => {
  vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Failed to fetch')))
  render(<TestPage />)
  await waitFor(() => expect(words()).toBe('No connection to the server'))
  vi.stubGlobal('fetch', async () => Response.json({ ok: true, version: 'v0.0' }))
  window.dispatchEvent(new Event('online'))
  await waitFor(() => expect(words()).toBe('Connected, version v0.0'))
})
