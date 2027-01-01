import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { inAnagnosis, isOutside, screenAt } from './screens.js'

const folder = mkdtempSync(join(tmpdir(), 'oikos-'))
const root = join(folder, 'screens')
mkdirSync(join(root, 'assets'), { recursive: true })
writeFileSync(join(root, 'index.html'), 'the page')
writeFileSync(join(root, 'assets', 'a.js'), 'code')
writeFileSync(join(folder, 'secret.js'), 'not for the page')

const textAt = async (path) => (await screenAt(root, path))?.body.toString()

test("the page's own addresses all get the page, files get themselves", async () => {
  expect(await textAt('/')).toBe('the page')
  expect(await textAt('/task/task-1/sessions')).toBe('the page')
  expect(await textAt('/assets/a.js')).toBe('code')
  expect((await screenAt(root, '/'))?.headers['Content-Security-Policy']).toContain("default-src 'self'")
})

test('nothing outside the screens is ever handed out', async () => {
  expect(await textAt('/assets/gone.js')).toBeUndefined()
  for (const path of ['/../secret.js', '/%2e%2e/secret.js', '/assets/..%2f..%2fsecret.js']) {
    expect(await textAt(path)).toBeUndefined()
  }
})

test('only an address on the web is opened in the browser', () => {
  expect(['https://meet.google.com/abc', 'HTTP://a.in'].map(isOutside)).toEqual([true, true])
  expect(['file:///etc/passwd', 'app://oikos/', 'javascript:alert(1)', 'smb://x', ''].some(isOutside)).toBe(false)
})

test('a link to Anagnosis can go straight to that app, and no other link can', () => {
  expect(inAnagnosis('https://anagnosis.yalt8826.com/open/c1/p2')).toBe('anagnosis://open/c1/p2')
  for (const other of ['https://a.in/open/c1', 'https://anagnosis.yalt8826.com/v1/app', 'https://anagnosis.yalt8826.com/open/c1?x=1 y']) {
    expect(inAnagnosis(other)).toBeNull()
  }
})
