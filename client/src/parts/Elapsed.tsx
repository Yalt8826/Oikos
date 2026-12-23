import { useEffect, useState } from 'react'
import { digits, secondsOf } from '../street/sessions'

/** The time, once a second while ticking. Only what calls it is drawn again. */
export function useNow(ticking: boolean): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!ticking) return
    let timer: number
    // Right after each full second: a plain one-second interval drifts, and then skips one.
    const next = () => {
      setNow(Date.now())
      timer = window.setTimeout(next, 1005 - (Date.now() % 1000))
    }
    next()
    document.addEventListener('visibilitychange', next)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', next)
    }
  }, [ticking])
  return now
}

/** The digits of a running timer. */
export function Elapsed({ since }: { since: string }) {
  const now = useNow(true)
  return <span role="timer">{digits(secondsOf({ started_at: since, ended_at: null }, now))}</span>
}
