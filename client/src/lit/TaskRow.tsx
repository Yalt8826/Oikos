import { memo, type ReactNode } from 'react'
import type { Light } from './Building'
import { TickWindow } from './TickWindow'
import './TaskRow.css'

type Props = {
  subject: string
  meta: ReactNode
  light: Light
  onTick: () => void
  onOpen: () => void
  /** Shown at the right, for a tick that didn't save. */
  action?: ReactNode
}

export const TaskRow = memo(function TaskRow({ subject, meta, light, onTick, onOpen, action }: Props) {
  const ticked = light === 'done' || light === 'queued'
  return (
    <li className="task-row">
      <button
        type="button"
        className="tick"
        onClick={onTick}
        aria-pressed={ticked}
        aria-label={ticked ? `${subject} is done, tap to undo` : `Mark ${subject} done`}
      >
        <TickWindow light={light} />
      </button>
      <button type="button" className="words" onClick={onOpen} aria-label={`Change ${subject}`}>
        <span className="subject">{subject}</span>
        {meta && <span className="meta">{meta}</span>}
      </button>
      {action}
    </li>
  )
})

/** A task on a day that has not come: it can be opened, not ticked. */
export function ComingRow({ subject, meta, onOpen }: Pick<Props, 'subject' | 'meta' | 'onOpen'>) {
  return (
    <li className="task-row coming">
      <span className="empty-window" aria-hidden="true" />
      <button type="button" className="words" onClick={onOpen} aria-label={`Change ${subject}`}>
        <span className="subject">{subject}</span>
        <span className="meta">{meta}</span>
      </button>
    </li>
  )
}
