import { useLockState } from '../lock/keep'
import { Icon } from '../parts/Icon'
import './Agents.css'

/** In Settings: which apps are closed, or that there can be some. Opens their page. */
export function ToLock({ onOpen }: { onOpen: () => void }) {
  const [state] = useLockState()
  if (!state) return null
  const { allowed, apps, now } = state
  const names = apps.map(({ name }) => name).join(', ')
  const line = apps.length === 0 ? 'Choose what stays shut during a session' : !allowed ? 'The lock is off' : now ? 'Closed right now' : 'In every session'
  return (
    <button type="button" className="to-agents" onClick={onOpen}>
      <Icon name="lock" size={24} />
      <span>
        <strong>{names || 'No apps chosen'}</strong>
        <small>{line}</small>
      </span>
      <span className="go">
        <Icon name="back" />
      </span>
    </button>
  )
}

/** On Today, when apps were chosen but Android no longer says which one is open. */
export function LockOff({ onOpen }: { onOpen: () => void }) {
  const [state] = useLockState()
  if (!state || state.allowed || state.apps.length === 0) return null
  return (
    <section className="card lock-off" aria-label="The lock is off">
      <p>The lock is off, so no app is closed while you work.</p>
      <button type="button" className="outlined" onClick={onOpen}>
        Turn on
      </button>
    </section>
  )
}
