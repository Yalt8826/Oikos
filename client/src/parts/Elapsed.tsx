import { useEffect, useState } from 'react'
import { leftOf } from '../screens/words'
import { standsAt, type Work } from '../street/pomodoro'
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

/** What a clock shows for this: the time so far, or in rounds the time that is left. */
export function digitsOf({ session, pomodoro }: Work, now: number): string {
  return digits(pomodoro ? leftOf(standsAt(pomodoro, now), now) : secondsOf(session, now))
}

/** The same beside a task, where a break has to say that it is one. */
export function WorkTime({ work }: { work: Work }) {
  const now = useNow(true)
  const resting = work.pomodoro && standsAt(work.pomodoro, now).resting
  return (
    <span role="timer">
      {resting && 'Break '}
      {digitsOf(work, now)}
    </span>
  )
}
