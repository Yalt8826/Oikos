import type { Page } from './ops'

export const LONGEST_TAG = 30
export const MOST_TAGS = 10

/** Every tag in use with how many notes have it, the most used first. */
export function tagsIn(notebook: readonly Page[]): { tag: string; notes: number }[] {
  const counts = new Map<string, number>()
  for (const { tags = [] } of notebook) for (const tag of tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts]
    .map(([tag, notes]) => ({ tag, notes }))
    .sort((a, b) => b.notes - a.notes || a.tag.localeCompare(b.tag))
}

/** With what was typed as well, spelled as it already is elsewhere: 'dsa' is 'DSA'. */
export function withTag(tags: readonly string[], typed: string, known: readonly string[]): readonly string[] {
  const tag = typed.replace(/[#,\s]+/g, ' ').trim()
  if (!tag || tags.length >= MOST_TAGS) return tags
  const same = (other: string) => other.toLowerCase() === tag.toLowerCase()
  return tags.some(same) ? tags : [...tags, known.find(same) ?? tag]
}
