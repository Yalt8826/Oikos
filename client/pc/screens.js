import { readFile } from 'node:fs/promises'
import { extname, join, sep } from 'node:path'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json',
}
/** The same rules the server sets for a browser: nothing from anywhere else runs or loads. */
const RULES =
  "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; " +
  "object-src 'none'; base-uri 'none'; frame-ancestors 'none'"

/** What a link in a note may open, in the browser: never a file or a program of this PC. */
export const isOutside = (address) => /^https?:\/\//i.test(address)

/** A link to a note in Anagnosis, as its own app on this PC takes it. In the browser it would only ask whether to go there. */
export const inAnagnosis = (address) => {
  const [, path] = /^https:\/\/anagnosis\.yalt8826\.com(\/open\/[\w/-]+)$/i.exec(address) ?? []
  return path ? `anagnosis:/${path}` : null
}

/** The built file at an address. Addresses without an ending, like /tasks, are the page's own. */
export async function screenAt(root, pathname) {
  const name = extname(pathname) ? decodeURIComponent(pathname) : 'index.html'
  const file = join(root, name)
  const type = TYPES[extname(file)]
  if (!file.startsWith(root + sep) || !type) return null
  try {
    return { body: await readFile(file), headers: { 'Content-Type': type, 'Content-Security-Policy': RULES } }
  } catch {
    return null
  }
}
