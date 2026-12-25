import { useEffect, useMemo, useState } from 'react'
import { store, useWide } from '../app'
import { Header } from '../parts/Header'
import { Icon } from '../parts/Icon'
import { Tabs } from '../parts/Tabs'
import { monthGrid, recentFrom, sessionsOn, workedOn } from '../street/calendar'
import { addDays, addMonths, dateName, daysFrom, mondayOf, monthTitle, spanName, wholeMonth, weekdayName, type Day } from '../street/days'
import { waiting } from '../street/marks'
import { heldOne, type Held, type Place } from '../street/moving'
import type { View } from '../street/store'
import { DayLists, WholeDay, type Opens } from './CalendarDay'
import { Hours } from './CalendarHours'
import { useMealsOf } from './FoodDayPage'
import { CalendarList } from './CalendarList'
import { MiniMonth, Month } from './CalendarMonth'
import { Week } from './CalendarWeek'
import { useDragging } from './dragging'
import { dayTitle, lostLine } from './words'
import './Calendar.css'

/** What is in view. No day: today, also once the next one has begun. */
export type CalendarShows = { view: 'month' | 'week' | 'day' | 'list'; day: Day | null }

/** A phone is too narrow for the hours of a week, so there it is three days. */
const views = (wide: boolean) =>
  [
    { name: 'month', title: 'Month' },
    { name: 'week', title: wide ? 'Week' : '3 days' },
    { name: 'day', title: 'Day' },
    { name: 'list', title: 'List' },
  ] as const

export const KINDS = ['events', 'activities', 'tasks', 'sessions', 'habits', 'meals'] as const
export type Kind = (typeof KINDS)[number]
const KIND: Record<Kind, { title: string; of: string }> = {
  events: { title: 'Events', of: 'of-calendar' },
  activities: { title: 'Activities', of: 'of-calendar' },
  tasks: { title: 'Tasks', of: 'of-tasks' },
  sessions: { title: 'Sessions', of: 'of-tasks' },
  habits: { title: 'Habits', of: 'of-habits' },
  meals: { title: 'Meals', of: 'of-food' },
}

type Props = {
  view: View
  today: Day
  shows: CalendarShows
  onShow: (shows: CalendarShows) => void
  /** From: the hour that was tapped. */
  onNew: (day: Day, from?: string) => void
  /** What was planned was put somewhere else. */
  onMove: (held: Held, to: Place) => void
} & Opens

/** Everything with a day or an hour: what is planned, and what was done. */
export function Calendar({ view, today, shows, onShow, onNew, onMove, ...opens }: Props) {
  const wide = useWide()
  const [hidden, setHidden] = useHidden()
  const { street, past, queue, lostSince, loaded } = view
  const day = shows.day ?? today
  const grid = useMemo(() => monthGrid(day), [day])
  const days = useMemo(() => (wide ? daysFrom(mondayOf(day), 7) : daysFrom(day, 3)), [day, wide])
  // Three days can go on beyond the weeks of the month.
  const lost = usePast(shows.view === 'week' ? days : grid, today, view)
  const coming = useMealsOf(day, street) === 'coming'
  const { moving, ground } = useDragging({ longOf: (held) => heldOne(street, held)?.long, onDrop: onMove })
  const showDay = (next: Day, name = shows.view) => onShow({ view: name, day: next === today ? null : next })
  const turn = (by: 1 | -1) => {
    if (shows.view === 'day') return showDay(addDays(day, by))
    if (shows.view === 'week') return showDay(addDays(day, by * days.length))
    const month = addMonths(day, by)
    showDay(month.slice(0, 7) === today.slice(0, 7) ? today : month)
  }

  const turned = shows.view === 'week' && !wide ? 'three days' : shows.view
  const turning = (
    <div className="turning">
      <button type="button" onClick={() => turn(-1)} aria-label={`The ${turned} before`}>
        <Icon name="back" size={22} />
      </button>
      <button type="button" onClick={() => showDay(today)}>
        Today
      </button>
      <button type="button" onClick={() => turn(1)} aria-label={`The next ${turned}`}>
        <Icon name="on" size={22} />
      </button>
    </div>
  )
  const missing = lost && <p className="hint missing">What was done more than two weeks ago is fetched when there is a connection.</p>
  const worked = workedOn(sessionsOn(street, past, day, today))
  const lists = <DayLists {...{ view, day, today, hidden, coming }} {...opens} />
  const hours = (
    <>
      <WholeDay {...{ view, day, today, hidden }} {...opens} />
      <Hours {...{ view, today, hidden, onNew, moving }} days={[day]} {...opens} />
    </>
  )
  const panel =
    shows.view === 'month' ? (
      <>
        <Month {...{ street, past, today, day, grid, hidden, wide }} onDay={(next) => showDay(next, wide ? 'day' : 'month')} {...opens} />
        {missing}
        {!wide && (
          <>
            <DayName day={day} today={today} />
            {lists}
          </>
        )}
      </>
    ) : shows.view === 'week' ? (
      <>
        {missing}
        <Week {...{ view, days, today, hidden, onNew, moving }} onDay={(next) => showDay(next, 'day')} {...opens} />
      </>
    ) : shows.view === 'day' ? (
      wide ? (
        <div className="hours-and-lists">
          <div>{hours}</div>
          <div>
            {missing}
            {lists}
          </div>
        </div>
      ) : (
        <>
          <p className="date-line">
            {weekdayName(day)} {dateName(day)}
            {worked && <span>{worked} worked</span>}
          </p>
          {missing}
          {hours}
        </>
      )
    ) : (
      <CalendarList {...{ view, today }} {...opens} />
    )

  const tabs = (
    <Tabs label="What to show" tabs={views(wide)} chosen={shows.view} onChoose={(name) => onShow({ ...shows, view: name })}>
      {loaded && (wide ? <div {...ground}>{panel}</div> : panel)}
    </Tabs>
  )
  const trouble = lostSince ? lostLine(lostSince, waiting(queue)) : ''
  if (!wide) {
    const title = shows.view === 'list' ? 'Coming up' : shows.view === 'day' ? dayTitle(day, today) : monthTitle(day, today)
    return (
      <main className="screen calendar of-calendar">
        <Header of="calendar" title={title} {...(shows.view === 'list' ? {} : { action: turning })} trouble={trouble} />
        {tabs}
      </main>
    )
  }
  return (
    <main className="screen calendar of-calendar">
      <Header of="calendar" title={wholeMonth(day)} note={day.slice(0, 4)} trouble={trouble} />
      <div className="calendar-columns">
        <aside>
          <button type="button" className="new-event" onClick={() => onNew(day)}>
            New event
          </button>
          <MiniMonth {...{ day, grid, today }} onDay={(next) => showDay(next)} />
          <h2>Show</h2>
          {KINDS.map((kind) => (
            <label key={kind} className={KIND[kind].of}>
              <input type="checkbox" checked={!hidden.has(kind)} onChange={() => setHidden(kind)} />
              {KIND[kind].title}
            </label>
          ))}
        </aside>
        <div className="calendar-main">
          <div className="bar">
            {shows.view === 'list' ? <h2>Coming up</h2> : turning}
            {shows.view === 'week' && <h2>{spanName(days[0] ?? day, days.at(-1) ?? day)}</h2>}
            {shows.view === 'day' && (
              <h2>
                {weekdayName(day)}, {dateName(day)}
              </h2>
            )}
          </div>
          {tabs}
        </div>
      </div>
    </main>
  )
}

function DayName({ day, today }: { day: Day; today: Day }) {
  const title = dayTitle(day, today)
  return (
    <div className="day-name">
      <h2>{title === dateName(day) ? weekdayName(day) : title}</h2>
      <span>{dateName(day)}</span>
    </div>
  )
}

/** Fetches what was done on these days if the app does not have it, and again whenever something changed. */
function usePast(days: readonly Day[], today: Day, { street }: View): boolean {
  const [lost, setLost] = useState(false)
  const [first = today, last = today] = [days[0], days.at(-1)]
  const isOlder = first < recentFrom(today)
  // Only the server's answers have this one new, not what waits here to be sent.
  const { changes } = street
  useEffect(() => {
    if (!isOlder) return
    let wanted = true
    store.openPast(first, last).then(
      () => wanted && setLost(false),
      () => wanted && setLost(true),
    )
    return () => {
      wanted = false
    }
  }, [first, last, isOlder, changes])
  return isOlder && lost
}

const HIDDEN = 'calendar-hides'

/** What a PC leaves out of the calendar. Kept on the device. */
function useHidden(): [ReadonlySet<Kind>, (kind: Kind) => void] {
  const wide = useWide()
  const [hidden, setHidden] = useState<ReadonlySet<Kind>>(
    () => new Set(KINDS.filter((kind) => (localStorage.getItem(HIDDEN) ?? '').split(' ').includes(kind))),
  )
  const turn = (kind: Kind) => {
    const next = new Set(hidden)
    if (!next.delete(kind)) next.add(kind)
    localStorage.setItem(HIDDEN, [...next].join(' '))
    setHidden(next)
  }
  return [wide ? hidden : NOTHING, turn]
}
const NOTHING: ReadonlySet<Kind> = new Set()
