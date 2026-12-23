import { memo, type ReactNode } from 'react'
import { WINDOW, windowAt, windowPaths, type Look, type Roof, type Weeks } from './kit'
import './Building.css'

type Props = {
  name: string
  status: string
  look: Look
  weeks: Weeks
  today: { week: number; day: number }
  done: boolean
  /** Month names on the cornice, by week. */
  months: readonly { week: number; label: string }[]
  onTick: () => void
}

/** A habit: windows for the days, and a ground floor that is the button. */
export const Building = memo(function Building(props: Props) {
  const { name, status, look, weeks, today, done, months, onTick } = props
  const width = weeks.length * WINDOW.pitchX
  return (
    <section className={`building wall-${look.wall}`} data-done={done}>
      <RoofShape roof={look.roof} />
      <div className="cornice" aria-hidden="true">
        <div className="months">
          {months.map(({ week, label }) => (
            <span key={week} style={{ left: `${(week / weeks.length) * 100}%` }}>
              {label}
            </span>
          ))}
        </div>
      </div>
      <svg className="windows" viewBox={`-3 -3 ${width + 3} ${7 * WINDOW.pitchY}`} aria-hidden="true">
        <PastWindows weeks={weeks} week={today.week} day={today.day} />
        <TodayWindow {...windowAt(today.week, today.day)} />
      </svg>
      <button
        type="button"
        className="ground-floor"
        aria-pressed={done}
        aria-label={done ? `${name}: done today, tap to undo` : `Tick ${name} for today`}
        onClick={onTick}
      >
        <span className="words">
          <span className="name">{name}</span>
          <span className="status">{status}</span>
        </span>
        <span className="sign">
          <span className="todo">Tick today</span>
          <span className="done">Done today</span>
        </span>
      </button>
    </section>
  )
})

const PastWindows = memo(function PastWindows(props: { weeks: Weeks; week: number; day: number }) {
  const { lit, unlit } = windowPaths(props.weeks, { week: props.week, day: props.day })
  return (
    <>
      <path className="unlit" d={unlit} />
      <path className="lit" d={lit} />
    </>
  )
})

function TodayWindow({ x, y }: { x: number; y: number }) {
  const { width, height } = WINDOW
  return (
    <>
      <rect className="unlit" x={x} y={y} width={width} height={height} />
      <rect className="lit today-light" x={x} y={y} width={width} height={height} />
      <rect className="today-ring" x={x - 2.2} y={y - 2.2} width={width + 4.4} height={height + 4.4} />
    </>
  )
}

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
    <svg className="roof" viewBox="0 0 384 36" aria-hidden="true">
      {ROOF_SHAPES[roof]}
    </svg>
  )
}
