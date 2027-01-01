/** A piece of a text: words, or with href an address in it. A named one was written as [its name](address). */
export type Part = { text: string; href?: string; named?: true }

/** With https:// or www. in front, or like meet.google.com/abc: without a path it could be any words with a dot. */
const ADDRESS = /(?<![\w@./-])(?:https?:\/\/[^\s<>"“”]+|www\.[^\s<>"“”]+|(?:[a-z0-9-]+\.)+[a-z]{2,}\/[^\s<>"“”]*)/gi

/** How other apps write a link that has a name, such as Anagnosis for a section of a book. */
const NAMED = /\[([^[\]\n]+)\]\((https?:\/\/[^\s()<>"“”]+)\)/gi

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
  for (const { 0: found, 1: name = '', 2: href = '', index } of text.matchAll(NAMED)) {
    parts.push(...plainPartsOf(text.slice(done, index)), { text: name, href, named: true })
    done = index + found.length
  }
  return [...parts, ...plainPartsOf(text.slice(done))]
}

function plainPartsOf(text: string): Part[] {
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
