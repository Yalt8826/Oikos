import { SheetActions } from '../parts/Form'
import { Linked } from '../parts/Linked'
import { eventLine, eventWhen } from '../screens/words'
import type { Day } from '../street/days'
import type { CalendarEvent } from '../street/ops'

type Props = {
  event: CalendarEvent
  /** The one it was opened on. */
  day: Day
  onEdit: () => void
  onClose: () => void
}

/** One with notes is opened to be read, and its links to be followed. Without any there is only the form. */
export function EventLook({ event, day, onEdit, onClose }: Props) {
  const line = eventLine(event, day)
  return (
    <form
      onSubmit={(submitted) => {
        submitted.preventDefault()
        onEdit()
      }}
    >
      <h2>{event.title}</h2>
      <p className="said">{eventWhen(event, day)}</p>
      {line && <p className="hint">{line}</p>}
      <div className="to-read">
        <Linked text={event.notes ?? ''} />
      </div>
      <SheetActions
        quiet={
          <button type="button" onClick={onClose}>
            Close
          </button>
        }
        main={<button type="submit">Edit</button>}
      />
    </form>
  )
}
