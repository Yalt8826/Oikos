import { activityLine, agentName, joinLines } from '../screens/words'
import type { Activity } from '../street/ops'
import { By } from './By'
import './EventRow.css'
import { Icon } from './Icon'

type Props = {
  activity: Activity
  /** Its day, where that is not written above it. */
  on?: string
  onOpen: () => void
}

/** Like the row of an event. Without an hour its kind stands there instead. */
export function ActivityRow({ activity, on = '', onOpen }: Props) {
  const { kind, title, starts_at, ends_at, actor } = activity
  const [by, line] = [agentName(actor), joinLines(on, activityLine(activity))]
  return (
    <li className="event-row">
      <button type="button" onClick={onOpen} aria-label={`Open ${title}`}>
        <span className="when">
          {starts_at === null ? (
            <Icon name={kind} size={24} />
          ) : (
            <>
              <strong>{starts_at}</strong>
              <span>{ends_at}</span>
            </>
          )}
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
