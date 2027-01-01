import { agentName, eventLine, joinLines } from '../screens/words'
import type { CalendarEvent } from '../street/ops'
import type { Day } from '../street/days'
import { By } from './By'
import './EventRow.css'
import { Icon } from './Icon'

type Props = {
  event: CalendarEvent
  /** The one it is listed under: one that repeats has many. */
  day: Day
  /** Its day, where that is not written above it. */
  on?: string
  /** It has ended already. */
  over?: boolean
  onOpen: () => void
}

export function EventRow({ event, day, on = '', over = false, onOpen }: Props) {
  const { kind, title, starts_at, ends_at, notes, actor } = event
  const [by, line] = [agentName(actor), joinLines(on, eventLine(event, day))]
  return (
    <li className="event-row" data-over={over || undefined}>
      <button type="button" onClick={onOpen} aria-label={`Open ${title}`}>
        <span className="when">
          {kind === 'birthday' ? (
            <Icon name="birthday" size={24} />
          ) : (
            <>
              <strong>{starts_at ?? 'All'}</strong>
              {kind === 'reminder' ? <Icon name="reminder" size={17} /> : <span>{ends_at ?? 'day'}</span>}
            </>
          )}
        </span>
        <span className="words">
          <span className="subject">
            {title}
            {notes && <Icon name="notes" size={15} />}
          </span>
          {(line || by) && (
            <span className="meta">
              <By name={by} after={line} />
            </span>
          )}
        </span>
      </button>
    </li>
  )
}
