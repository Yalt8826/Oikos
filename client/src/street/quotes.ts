import { addDays, type Day } from './days'
import type { Quote } from './ops'

/**
 * The quote for a day. It looks random but is worked out from the days and the quotes, so it stays
 * the same until the day ends, and is the same on the phone and on the PC. After its day a quote rests
 * until half as many others as there are have been shown. A new one joins the day after it was
 * added, so adding quotes never changes today's.
 */
export function quoteFor(today: Day, quotes: readonly Quote[]): Quote | undefined {
  const first = quotes.reduce<Quote | undefined>((a, b) => (a && a.day <= b.day ? a : b), undefined)
  if (!first) return undefined
  const byId = quotes.map((quote) => ({ quote, seed: hash(quote.id) }))
  const shownOn = new Map<Quote, number>([[first, 0]])
  let shown = first
  for (let n = 1, day = addDays(first.day, 1); day <= today; n++, day = addDays(day, 1)) {
    const joined = byId.filter(({ quote }) => quote.day < day)
    const rest = Math.floor(joined.length / 2)
    const seed = hash(day)
    let best = -1
    for (const { quote, seed: own } of joined) {
      if (n - (shownOn.get(quote) ?? -Infinity) <= rest) continue
      const luck = mix(seed ^ own)
      if (luck > best) [best, shown] = [luck, quote]
    }
    shownOn.set(shown, n)
  }
  return shown
}

/** FNV-1a */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return h >>> 0
}

/** Spreads numbers that differ in a few bits over the whole range. */
function mix(n: number): number {
  let h = Math.imul(n ^ (n >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}
