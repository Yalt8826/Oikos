import { agentName, eventLine, joinLines } from '../screens/words'
import type { CalendarEvent } from '../street/ops'
import { By } from './By'
import './EventRow.css'

type Props = {
  event: CalendarEvent
  /** Its day, where that is not written above it. */
  on?: string
  /** It has ended already. */
  over?: boolean
  onOpen: () => void
}

export function EventRow({ event, on = '', over = false, onOpen }: Props) {
  const { title, starts_at, ends_at, actor } = event
  const [by, line] = [agentName(actor), joinLines(on, eventLine(event))]
  return (
    <li className="event-row" data-over={over || undefined}>
      <button type="button" onClick={onOpen} aria-label={`Open ${title}`}>
        <span className="when">
          <strong>{starts_at ?? 'All'}</strong>
          <span>{ends_at ?? 'day'}</span>
        </span>
        <span className="words">
          <span className="subject">{title}</span>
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
