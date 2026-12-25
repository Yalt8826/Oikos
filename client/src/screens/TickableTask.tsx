import { WorkTime } from '../parts/Elapsed'
import { StuckButtons } from '../parts/StuckButtons'
import { TaskRow } from '../parts/TaskRow'
import type { Day } from '../street/days'
import { didntSave, markOf, tickInQueue } from '../street/marks'
import type { Task } from '../street/ops'
import { workOf } from '../street/pomodoro'
import type { View } from '../street/store'
import { tickTask } from '../timer'
import { agentName, joinLines } from './words'

type Props = {
  view: View
  task: Task
  /** The day the tick is for: today, or the day it was finished. */
  day: Day
  done: boolean
  line: string
  onOpen: () => void
  /** In the calendar, where a mouse can take it to an hour. */
  held?: string | undefined
}

/** A task with everything its row can show: its tick, a tick that waits or failed, a running timer. */
export function TickableTask({ view, task, day, done, line, onOpen, held }: Props) {
  const unsent = tickInQueue(view.queue, { task: task.id }, day)
  const mark = markOf(done, unsent, view)
  const stuck = mark === 'stuck' && unsent
  const work = workOf(view)
  return (
    <TaskRow
      subject={task.subject}
      meta={stuck ? didntSave(unsent.op) : joinLines(line, mark === 'queued' ? 'Ticked, will sync when online' : '')}
      by={stuck ? '' : agentName(task.actor)}
      mark={mark}
      onTick={() => tickTask(view, task, done, day)}
      onOpen={onOpen}
      held={held}
      action={
        stuck ? (
          <StuckButtons item={unsent} />
        ) : (
          work?.task_id === task.id && (
            <span className="timer">
              <WorkTime work={work} />
            </span>
          )
        )
      }
    />
  )
}
