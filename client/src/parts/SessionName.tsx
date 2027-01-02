import { isPomodoro, type Numbered } from '../street/sessions'
import { Icon } from './Icon'
import './SessionName.css'

/** 'Session 4', with an icon for its kind. What was written in it says the same under Notes. */
export function SessionName({ session }: { session: Numbered }) {
  const pomodoro = isPomodoro(session)
  return (
    <span className="session-name" title={pomodoro ? 'Pomodoro' : 'Normal session'}>
      <Icon name={pomodoro ? 'pomodoro' : 'session'} />
      <strong>Session {session.number}</strong>
      {pomodoro && <span className="visually-hidden">, pomodoro</span>}
    </span>
  )
}
