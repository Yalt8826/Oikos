import { memo } from 'react'
import { By } from './By'
import { otherDays, type Grid, type Weeks } from './grid'
import { Icon } from './Icon'
import './HabitCard.css'

/** What today's square and the stamp show. queued: ticked, waiting for a connection. */
export type Mark = 'open' | 'done' | 'queued' | 'stuck'

type Props = {
  name: string
  status: string
  /** The agent that added it, if one did. */
  by?: string
  grid: Grid
  weeks: Weeks
  /** Weekday of today, Monday 0; today is always in the last week. */
  weekday: number
  /** Written over the first day of a week: months on Habits, dates on Today. */
  labels: readonly { week: number; label: string }[]
  mark: Mark
  /** It is planned for other days. It can be ticked all the same. */
  resting?: boolean
  onTick: () => void
  /** What a tap on the name does, and how that is read out. */
  onOpen: () => void
  openLabel: string
}

/** A habit: its name, its stamp, and a square for every day. */
export const HabitCard = memo(function HabitCard(props: Props) {
  const { name, status, by = '', grid, weeks, weekday, labels, mark, resting = false, onTick, onOpen, openLabel } = props
  return (
    <section className="habit" data-mark={mark} data-resting={resting || undefined}>
      <div className="head">
        <button type="button" className="words" onClick={onOpen} aria-label={openLabel}>
          <Icon name="laurel" />
          <span>
            <span className="name">{name}</span>
            <span className="status">
              <By name={by} after={status} />
            </span>
          </span>
        </button>
        <button
          type="button"
          className="tick"
          onClick={onTick}
          aria-pressed={mark !== 'open'}
          aria-label={tickLabel(name, mark)}
        >
          <span className="todo outlined" aria-hidden="true">
            {mark === 'stuck' ? 'Retry' : 'Tick'}
          </span>
          <span className="stamp" aria-hidden="true">
            {mark === 'queued' ? 'WILL SYNC' : 'TICKED TODAY'}
          </span>
        </button>
      </div>
      <div className="labels" aria-hidden="true">
        {labels.map(({ week, label }) => (
          <span key={week} style={{ left: `${(grid.at(week, 0).x / grid.width) * 100}%` }}>
            {label}
          </span>
        ))}
      </div>
      <Days grid={grid} weeks={weeks} weekday={weekday} />
    </section>
  )
})

function tickLabel(name: string, mark: Mark) {
  if (mark === 'open') return `Tick ${name} for today`
  if (mark === 'stuck') return `The tick for ${name} didn't save. Try again`
  return `${name}: done today, tap to undo`
}

type DaysProps = { grid: Grid; weeks: Weeks; weekday: number }

function Days({ grid, weeks, weekday }: DaysProps) {
  const { size, round, width, height } = grid
  const { x, y } = grid.at(weeks.length - 1, weekday)
  return (
    <svg className="days" viewBox={`-3 -3 ${width + 6} ${height + 6}`} aria-hidden="true">
      <OtherDays grid={grid} weeks={weeks} weekday={weekday} />
      <rect className="today" x={x} y={y} width={size} height={size} rx={round} />
      <rect className="ring" x={x - 2} y={y - 2} width={size + 4} height={size + 4} rx={round + 1.5} />
    </svg>
  )
}

const OtherDays = memo(function OtherDays({ grid, weeks, weekday }: DaysProps) {
  const { ticked, empty, planned } = otherDays(grid, weeks, { week: weeks.length - 1, day: weekday })
  return (
    <>
      <path className="empty" d={empty} />
      <path className="planned" d={planned} />
      <path className="ticked" d={ticked} />
    </>
  )
})
