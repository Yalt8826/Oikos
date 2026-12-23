import { memo, type ReactNode } from 'react'
import { GRIDS, windowAt, windowPaths, type Grid, type Look, type Roof, type Weeks } from './kit'
import './Building.css'

/** What today's window and the sign show. queued: ticked, waiting for a connection. */
export type Light = 'open' | 'done' | 'queued' | 'stuck'

type Shape = {
  look: Look
  weeks: Weeks
  /** Weekday of today, Monday 0; today is always in the last week. */
  weekday: number
  light: Light
}

type HabitProps = Shape & {
  name: string
  status: string
  months: readonly { week: number; label: string }[]
  onTick: () => void
  onEdit: () => void
}

/** A habit on the Habits screen: windows for the days, and a ground floor that is the button. */
export const Building = memo(function Building(props: HabitProps) {
  const { name, status, look, weeks, weekday, light, months, onTick, onEdit } = props
  return (
    <section className={`building wall-${look.wall}`} data-light={light}>
      <RoofShape roof={look.roof} />
      <Cornice months={months} weeks={weeks.length} />
      <Windows grid={GRIDS.habits} weeks={weeks} weekday={weekday} light={light} />
      <div className="ground-floor">
        <button type="button" className="words" onClick={onEdit} aria-label={`Change ${name}`}>
          <span className="name">{name}</span>
          <span className="status">{status}</span>
        </button>
        <button
          type="button"
          className="tick"
          onClick={onTick}
          aria-pressed={light !== 'open'}
          aria-label={tickLabel(name, light)}
        >
          <span className="sign" aria-hidden="true">
            <span className="todo">{light === 'stuck' ? 'Retry' : 'Tick today'}</span>
            <span className="done">{light === 'queued' ? 'Will sync' : 'Done today'}</span>
          </span>
        </button>
      </div>
    </section>
  )
})

function tickLabel(name: string, light: Light) {
  if (light === 'open') return `Tick ${name} for today`
  if (light === 'stuck') return `The tick for ${name} didn't save. Try again`
  return `${name}: done today, tap to undo`
}

type SmallProps = Shape & { name: string; status: string; onOpen: () => void }

/** A habit on Today: smaller, and the whole building opens Habits. */
export const SmallBuilding = memo(function SmallBuilding(props: SmallProps) {
  const { name, status, look, weeks, weekday, light, onOpen } = props
  return (
    <button
      type="button"
      className={`building small wall-${look.wall}`}
      data-light={light}
      onClick={onOpen}
      aria-label={`${name}: ${status}. Open Habits`}
    >
      <RoofShape roof={look.roof} />
      <span className="cornice" />
      <Windows grid={GRIDS.today} weeks={weeks} weekday={weekday} light={light} />
      <span className="ground-floor">
        <span className="words">
          <span className="name">{name}</span>
          <span className="status">{status}</span>
        </span>
      </span>
    </button>
  )
})

/** The building a new habit will get, shown while it is being named. */
export function PreviewBuilding({ name, look }: { name: string; look: Look }) {
  const weeks: Weeks = Array.from({ length: GRIDS.today.weeks }, () => Array<false>(7).fill(false))
  return (
    <div className={`building small preview wall-${look.wall}`} data-light="open" aria-hidden="true">
      <RoofShape roof={look.roof} />
      <span className="cornice" />
      <Windows grid={GRIDS.today} weeks={weeks} weekday={6} light="open" />
      <span className="ground-floor">
        <span className="name">{name}</span>
      </span>
    </div>
  )
}

function Cornice({ months, weeks }: { months: HabitProps['months']; weeks: number }) {
  return (
    <div className="cornice" aria-hidden="true">
      <div className="months">
        {months.map(({ week, label }) => (
          <span key={week} style={{ left: `${(week / weeks) * 100}%` }}>
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}

type WindowsProps = { grid: Grid; weeks: Weeks; weekday: number; light: Light }

function Windows({ grid, weeks, weekday, light }: WindowsProps) {
  const { x, y } = windowAt(grid, weeks.length - 1, weekday)
  const { width, height } = grid
  return (
    <svg
      className="windows"
      viewBox={`-3 -3 ${weeks.length * grid.pitchX + 3} ${7 * grid.pitchY}`}
      aria-hidden="true"
    >
      <PastWindows grid={grid} weeks={weeks} weekday={weekday} />
      <rect className="unlit" x={x} y={y} width={width} height={height} />
      <rect className="lit today-light" x={x} y={y} width={width} height={height} />
      <rect className="blind" x={x} y={y + height / 2} width={width} height={height / 2} />
      {light === 'stuck' && <path className="loose" d={`M${x} ${y}h${width}v3l-${width} 5z`} />}
      <rect className="today-ring" x={x - 2.2} y={y - 2.2} width={width + 4.4} height={height + 4.4} />
    </svg>
  )
}

const PastWindows = memo(function PastWindows(props: Omit<WindowsProps, 'light'>) {
  const today = { week: props.weeks.length - 1, day: props.weekday }
  const { lit, unlit } = windowPaths(props.grid, props.weeks, today)
  return (
    <>
      <path className="unlit" d={unlit} />
      <path className="lit" d={lit} />
    </>
  )
})

const ROOF_SHAPES: Record<Roof, ReactNode> = {
  tank: (
    <>
      <path className="shade" d="M238 36v-20h52v20z" />
      <path className="shade" d="M77 28v-14l22-11 22 11v14z" />
      <path className="legs" d="M82 36v-9M116 36v-9" />
    </>
  ),
  pediment: (
    <>
      <path className="cor" d="M-6 36L192 0l198 36z" />
      <path className="shade" d="M38 32L192 7l154 25z" />
    </>
  ),
  steps: (
    <>
      <path className="wall" d="M46 36v-10h54v-10h46v-12h92v12h46v10h54v10z" />
      <circle className="off" cx="192" cy="20" r="6" />
    </>
  ),
  saw: (
    <>
      <path className="cor" d="M0 36V10l96 26zM192 36V10l96 26z" />
      <path className="shade" d="M96 36V10l96 26zM288 36V10l96 26z" />
    </>
  ),
}

function RoofShape({ roof }: { roof: Roof }) {
  return (
    <svg className="roof" viewBox="0 0 384 36" preserveAspectRatio="none" aria-hidden="true">
      {ROOF_SHAPES[roof]}
    </svg>
  )
}
