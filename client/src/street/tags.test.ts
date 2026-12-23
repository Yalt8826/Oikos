import { expect, test } from 'vitest'
import type { Page } from './ops'
import { tagsIn, withTag } from './tags'

const note = (id: string, tags?: string[]): Page => ({ id, text: id, written_at: '', actor: 'human', ...(tags && { tags }) })

test('tags are counted, the most used first, and a note from before there were any has none', () => {
  expect(tagsIn([note('a', ['idea', 'DSA']), note('b', ['DSA']), note('c'), note('d', ['a list'])])).toEqual([
    { tag: 'DSA', notes: 2 },
    { tag: 'a list', notes: 1 },
    { tag: 'idea', notes: 1 },
  ])
})

test('a typed tag is tidied, and joins the one that is there', () => {
  expect(withTag([], ' #to  read, ', [])).toEqual(['to read'])
  expect(withTag(['idea'], 'dsa', ['DSA'])).toEqual(['idea', 'DSA'])
  expect(withTag(['DSA'], 'dsa', ['DSA'])).toEqual(['DSA'])
  expect(withTag(['DSA'], ' # ', [])).toEqual(['DSA'])
})
