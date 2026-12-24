import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const src = join(import.meta.dirname)
const design = join(src, '../../docs/design/01-FOUNDATIONS.md')

/** A painting, with its own colours: docs/design/01-FOUNDATIONS.md */
const PAINTED = join('voyage', 'colours.ts')

test('colour values appear only in tokens.css, and in the picture of the voyage', () => {
  const offenders = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.(css|tsx?)$/.test(name) && !/^tokens\./.test(name) && name !== PAINTED)
    .filter((name) => /#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i.test(readFileSync(join(src, name), 'utf8')))
  expect(offenders).toEqual([])
})

test('tokens.css has the colours the design doc gives', () => {
  const css = readFileSync(join(src, 'tokens.css'), 'utf8')
  const table = readFileSync(design, 'utf8').split('## Colour')[1]?.split('\n## ')[0] ?? ''
  const rows = [...table.matchAll(/^\| (`[^|]+) \| ([^|]+) \|/gm)]
  expect(rows.length).toBeGreaterThan(8)
  for (const [, names = '', values = ''] of rows) {
    const hexes = [...values.matchAll(/#[0-9A-F]{6}/g)].map((m) => m[0].toLowerCase())
    const tokens = [...names.matchAll(/`([\w-]+)`/g)].map((m) => m[1])
    expect(tokens.length).toBe(hexes.length)
    tokens.forEach((token, i) => expect(css).toContain(`--${token}: ${hexes[i]};`))
  }
})

test('the widgets have the same colours', () => {
  const css = readFileSync(join(src, 'tokens.css'), 'utf8')
  const xml = readFileSync(join(src, '../android/app/src/main/res/values/colors.xml'), 'utf8')
  const colours = [...xml.matchAll(/<color name="(\w+)">(#[0-9a-f]{6})</g)]
  expect(colours.length).toBeGreaterThan(8)
  colours.forEach(([, name = '', hex]) => expect(css).toContain(`--${name.replaceAll('_', '-')}: ${hex};`))
})
