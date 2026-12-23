import { useEffect, useState } from 'react'
import { checkHealth, type Health } from './health'
import './TestPage.css'

const WORDS = { checking: 'Checking the server', down: 'No connection to the server' }

/** Stands in for the app until Phase 1. The window is lit when the server answers. */
export function TestPage() {
  const [health, setHealth] = useState<Health>({ state: 'checking' })

  useEffect(() => {
    const stop = new AbortController()
    const check = async () => {
      const answer = await checkHealth(stop.signal)
      if (!stop.signal.aborted) setHealth(answer)
    }
    void check()
    window.addEventListener('online', check)
    window.addEventListener('offline', check)
    return () => {
      stop.abort()
      window.removeEventListener('online', check)
      window.removeEventListener('offline', check)
    }
  }, [])

  const lit = health.state === 'up'
  return (
    <main className="test-page">
      <svg viewBox="0 0 120 160" role="img" aria-label={lit ? 'A lit window' : 'A dark window'}>
        <rect className={lit ? 'pane lit' : 'pane'} x="4" y="4" width="112" height="152" />
        <path className="mullions" d="M60 4v152M4 80h112" />
      </svg>
      <h1>OIKOS</h1>
      <p role="status">{lit ? `Connected, version ${health.version}` : WORDS[health.state]}</p>
    </main>
  )
}
