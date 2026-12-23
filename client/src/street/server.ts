/** Talking to the server. Three things can go wrong, and each needs something else from the app. */

/** No connection, or the server is down or busy. Trying again later will work. */
export class Unreachable extends Error {}
/** The login is gone. */
export class SignedOut extends Error {}
/** The server understood and said no. The message is for the user. */
export class Refused extends Error {}

const PATIENCE = 15_000
/** A photo on a poor connection takes longer than words: characters a millisecond, so 10 KB/s. */
const SLOWEST = 10

export type Ask = (method: string, path: string, token: string | null, body?: unknown) => Promise<unknown>

export function askServer(address: string, patience = PATIENCE): Ask {
  return async (method, path, token, body) => {
    const headers: Record<string, string> = {}
    if (token) headers['Authorization'] = `Bearer ${token}`
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const sent = body === undefined ? undefined : JSON.stringify(body)
    let response: Response
    let answer: unknown
    try {
      response = await fetch(`${address}/api${path}`, {
        method,
        headers,
        signal: AbortSignal.timeout(patience + Math.ceil((sent?.length ?? 0) / SLOWEST)),
        ...(sent === undefined ? {} : { body: sent }),
      })
      // A login page of some Wi-Fi, or a proxy's error page, is not our server's answer.
      if (!response.headers.get('Content-Type')?.includes('application/json')) throw new Error('Not our server')
      answer = await response.json()
    } catch (cause) {
      throw new Unreachable('No connection', { cause })
    }
    if (response.ok) return answer
    const message = wordsOf(answer)
    if (response.status === 401) throw new SignedOut(message)
    if (response.status === 429 || response.status >= 500) throw new Unreachable(message)
    throw new Refused(message)
  }
}

/** A file that only someone signed in may see, such as a meal's photo. */
export type AskFile = (path: string, token: string | null) => Promise<Blob>

export function askServerFile(address: string): AskFile {
  return async (path, token) => {
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
    const response = await fetch(`${address}/api${path}`, { headers, signal: AbortSignal.timeout(PATIENCE) })
    if (!response.ok) throw new Refused('There is no such file.')
    return response.blob()
  }
}

function wordsOf(answer: unknown): string {
  const detail = typeof answer === 'object' && answer !== null && 'detail' in answer ? answer.detail : null
  return typeof detail === 'string' ? detail : 'The server could not use this.'
}
