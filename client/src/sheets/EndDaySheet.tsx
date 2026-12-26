import { useState } from 'react'
import { store } from '../app'
import { SheetActions } from '../parts/Form'
import { addDays, weekdayName, type Day } from '../street/days'
import { workOf } from '../street/pomodoro'
import type { View } from '../street/store'
import { habitsFor, tasksToday } from '../street/views'
import { endDay } from '../timer'

const NAMED = 3

type Props = { view: View; day: Day; onClose: () => void }

/** The one thing in the app that cannot be taken back, so it says first what will happen. */
export function EndDaySheet({ view: now, day, onClose }: Props) {
  const [view] = useState(now) // as it was when asked: this stays in view while the sheet slides away
  const [name, next] = [weekdayName(day), weekdayName(addDays(day, 1))]
  const { street } = view
  const work = workOf(view)
  const timed = work && street.tasks.find(({ id }) => id === work.task_id)?.subject
  const open = tasksToday(street, day).filter(({ done }) => !done)
  const moving = open.filter(({ task }) => task.repeat_days === null).length
  const unticked = [
    ...open.filter(({ task }) => task.repeat_days !== null).map(({ task }) => task.subject),
    ...habitsFor(street.habits, day).filter((habit) => !habit.task_id && !habit.days.includes(day)).map((habit) => habit.name),
  ]
  const [them, more] = [unticked.length === 1 ? 'it' : 'them', unticked.length - NAMED]
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        endDay(store.view, day)
        onClose()
      }}
    >
      <h2>Start {next}</h2>
      <p className="said">{name} ends now, and the time is kept as when you stopped working.</p>
      <ul className="said">
        {timed && <li>The timer on {timed} stops.</li>}
        {moving > 0 && <li>{moving === 1 ? '1 open task moves' : `${moving} open tasks move`} on to {next}.</li>}
        {unticked.length > 0 && (
          <li>
            Not ticked for {name}: {unticked.slice(0, NAMED).join(', ')}
            {more > 0 && ` and ${more} more`}. Tick {them} first if you did {them}.
          </li>
        )}
      </ul>
      <p className="hint">This can't be taken back.</p>
      <SheetActions
        quiet={
          <button type="button" onClick={onClose}>
            Close
          </button>
        }
        main={<button type="submit">Start {next}</button>}
      />
    </form>
  )
}
