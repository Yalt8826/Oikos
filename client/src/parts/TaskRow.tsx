import { memo, type ReactNode } from 'react'
import { By } from './By'
import type { Mark } from './HabitCard'
import { TickBox } from './TickBox'
import './TaskRow.css'

type Props = {
  subject: string
  meta: string
  /** The agent that added it, if one did. */
  by: string
  mark: Mark
  onTick: () => void
  onOpen: () => void
  /** At the right: the running timer, or Retry for a tick that didn't save. */
  action?: ReactNode
}

export const TaskRow = memo(function TaskRow({ subject, meta, by, mark, onTick, onOpen, action }: Props) {
  const ticked = mark === 'done' || mark === 'queued'
  return (
    <li className="task-row">
      <button
        type="button"
        className="tick"
        onClick={onTick}
        aria-pressed={ticked}
        aria-label={ticked ? `${subject} is done, tap to undo` : `Mark ${subject} done`}
      >
        <TickBox mark={mark} />
      </button>
      <button type="button" className="words" onClick={onOpen} aria-label={`Open ${subject}`}>
        <span className="subject">{subject}</span>
        {(meta || by) && (
          <span className="meta">
            <By name={by} after={meta} />
          </span>
        )}
      </button>
      {action}
    </li>
  )
})

/** A task on a day that has not come: it can be opened, not ticked. */
export function ComingRow({ subject, meta, by, onOpen }: Pick<Props, 'subject' | 'meta' | 'by' | 'onOpen'>) {
  return (
    <li className="task-row coming">
      <span className="empty-box" aria-hidden="true" />
      <button type="button" className="words" onClick={onOpen} aria-label={`Open ${subject}`}>
        <span className="subject">{subject}</span>
        <span className="meta">
          <By name={by} after={meta} />
        </span>
      </button>
    </li>
  )
}
