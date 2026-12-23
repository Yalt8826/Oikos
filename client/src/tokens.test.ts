import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const src = join(import.meta.dirname)
const design = join(src, '../../docs/design/01-FOUNDATIONS.md')

test('colour values appear only in tokens.css', () => {
  const offenders = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.(css|tsx?)$/.test(name) && !/^tokens\./.test(name))
    .filter((name) => /#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i.test(readFileSync(join(src, name), 'utf8')))
  expect(offenders).toEqual([])
})

test('tokens.css has the colours the design doc gives', () => {
  const css = readFileSync(join(src, 'tokens.css'), 'utf8')
  const table = readFileSync(design, 'utf8').split('## Colour')[1]?.split('\n## ')[0] ?? ''
  const rows = [...table.matchAll(/^\| (`[^|]+) \| ([^|]+) \|/gm)]
  expect(rows.length).toBeGreaterThan(10)
  for (const [, names = '', values = ''] of rows) {
    const hexes = [...values.matchAll(/#[0-9A-F]{6}/g)].map((m) => m[0].toLowerCase())
    const tokens = [...names.matchAll(/`([\w-]+)`/g)].map((m) => m[1])
    expect(tokens.length).toBe(hexes.length)
    tokens.forEach((token, i) => expect(css).toContain(`--${token}: ${hexes[i]};`))
  }
})

test('tokens.css has the building kit the design doc gives', () => {
  const css = readFileSync(join(src, 'tokens.css'), 'utf8')
  const kit = readFileSync(design, 'utf8').split('## Building kit')[1]?.split('\n## ')[0] ?? ''
  const rows = [...kit.matchAll(/^\| (\d) \|.*$/gm)]
  expect(rows).toHaveLength(4)
  for (const [row, number] of rows) {
    const hexes = [...row.matchAll(/#[0-9A-F]{6}/g)].map((m) => m[0].toLowerCase())
    const parts = ['wall', 'shade', 'cornice', 'unlit', 'quiet']
    expect(hexes).toHaveLength(parts.length)
    parts.forEach((part, i) => expect(css).toContain(`--${part}-${number}: ${hexes[i]};`))
  }
})
