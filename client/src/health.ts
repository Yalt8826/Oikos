export type Health = { state: 'checking' } | { state: 'up'; version: string } | { state: 'down' }

/** Asks the server which version is running. Anything but a proper answer counts as down. */
export async function checkHealth(signal: AbortSignal): Promise<Health> {
  try {
    const response = await fetch('/api/health', { signal })
    if (!response.ok) return { state: 'down' }
    const body: unknown = await response.json()
    if (typeof body === 'object' && body !== null && 'version' in body) {
      return { state: 'up', version: String(body.version) }
    }
    return { state: 'down' }
  } catch {
    return { state: 'down' }
  }
}
