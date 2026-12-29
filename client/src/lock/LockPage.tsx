import { useCallback, useEffect, useState } from 'react'
import { GreekKey } from '../parts/GreekKey'
import { digits } from '../street/sessions'
import { Harbour } from './Harbour'
import { Lock, type Now } from './plugin'
import './LockPage.css'

type Closed = { app: string | null; now: Now }

/** What stands in front of a closed app: why, for how long, and the way back to work. */
export function LockPage() {
  const [closed, setClosed] = useState<Closed | null>(null)
  const look = useCallback(async () => {
    const { app, now } = await Lock.closed()
    const isOpen = now === null || (app !== null && now.why === 'break')
    if (isOpen) return Lock.leave({ to: 'app' })
    setClosed({ app, now })
  }, [])
  useEffect(() => {
    const again = () => void look()
    window.addEventListener('lock', again) // another app, says LockActivity.java
    document.addEventListener('visibilitychange', again)
    again()
    return () => {
      window.removeEventListener('lock', again)
      document.removeEventListener('visibilitychange', again)
    }
  }, [look])
  /** Goes by the clock, and not by how long it has waited: a phone that sleeps does not wait. */
  const [time, setTime] = useState(() => Date.now())
  const change = closed?.now.until
  useEffect(() => {
    const timer = setInterval(() => {
      const time = Date.now()
      setTime(time)
      if (change && time > change) void look()
    }, 250)
    return () => clearInterval(timer)
  }, [change, look])

  if (!closed) return null
  const { app, now } = closed
  const works = now.why !== 'stopped'
  return (
    <main className="lock-page of-tasks">
      <Harbour />
      <GreekKey of="tasks" />
      <div className="say">
        <h1>{app === null ? 'Settings are closed' : `${app} is closed`}</h1>
        <div className="digits" role="timer">
          {left(app === null ? { ...now, until: now.ends } : now, time)}
        </div>
        <p>{app === null ? whySettings(now) : whyApp(now)}</p>
        <button type="button" onClick={() => void Lock.leave({ to: works ? 'work' : 'home' })}>
          {works ? 'Back to work' : 'All right'}
        </button>
      </div>
    </main>
  )
}

/** The time that is left, or how long it has gone on when nobody knows the end. */
function left({ since, until }: Now, time: number) {
  const seconds = until === null ? Math.floor((time - since) / 1000) : Math.ceil((until - time) / 1000)
  return digits(Math.max(0, seconds))
}

const STOPPED = 'You have stopped. It stays closed for 10 minutes after that.'
const ONLY_THERE =
  'The lock could be switched off in there. Wi-Fi, Bluetooth and sound are still in the panel at the top of the screen.'

export function whyApp({ why, task, round = 0, rounds = 0 }: Now): string {
  if (why === 'stopped') return STOPPED
  if (why === 'session') return `of work${task ? ` on ${task}` : ''} so far. It opens 10 minutes after you stop.`
  return `until ${rounds === 1 ? 'the round' : `round ${round} of ${rounds}`} is over.${task ? ` You are on ${task}.` : ''}`
}

/** They stay closed in breaks as well: without the lock, the next round would close nothing. */
export function whySettings({ why, rounds = 0 }: Now): string {
  if (why === 'stopped') return `until they open again. ${ONLY_THERE}`
  if (why === 'session') return `of work so far. They open 10 minutes after you stop. ${ONLY_THERE}`
  return `until ${rounds === 1 ? 'the round' : 'the last round'} is over. ${ONLY_THERE}`
}
