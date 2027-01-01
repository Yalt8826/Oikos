/** A piece of a text: words, or with href an address in it. */
export type Part = { text: string; href?: string }

/** With https:// or www. in front, or like meet.google.com/abc: without a path it could be any words with a dot. */
const ADDRESS = /(?<![\w@./-])(?:https?:\/\/[^\s<>"“”]+|www\.[^\s<>"“”]+|(?:[a-z0-9-]+\.)+[a-z]{2,}\/[^\s<>"“”]*)/gi

/** What ends a sentence is not part of the address, nor is a bracket that was opened before it. */
function withoutEnd(found: string): string {
  for (let address = found; ; address = address.slice(0, -1)) {
    const closes = address.endsWith(')') && !address.includes('(')
    if (!closes && !/[.,;:!?'’*\]]$/.test(address)) return address
  }
}

export function partsOf(text: string): Part[] {
  const parts: Part[] = []
  let done = 0
  for (const { 0: found, index } of text.matchAll(ADDRESS)) {
    const address = withoutEnd(found)
    if (index > done) parts.push({ text: text.slice(done, index) })
    parts.push({ text: address, href: /^https?:/i.test(address) ? address : `https://${address}` })
    done = index + address.length
  }
  if (done < text.length) parts.push({ text: text.slice(done) })
  return parts
}

/** 'meet.google.com/abc-defg': what tells one link from another, in one line. */
export function shortened(address: string): string {
  const short = address.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')
  return short.length <= 40 ? short : `${short.slice(0, 39)}…`
}
