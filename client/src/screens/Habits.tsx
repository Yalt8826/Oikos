import { useMemo } from 'react'
import { useWide } from '../app'
import '../parts/Columns.css'
import { GRIDS, type Grid } from '../parts/grid'
import { HabitCard } from '../parts/HabitCard'
import { Header } from '../parts/Header'
import { weekdayOf, type Day } from '../street/days'
import { markOf, tickInQueue, waiting } from '../street/marks'
import type { Habit } from '../street/ops'
import type { View } from '../street/store'
import { habitsFor, isMeantFor, monthsOf, repeats, streakLine, weekLabels, weeksOf } from '../street/views'
import { tickHabit } from '../timer'
import { agentName, joinLines, lostLine } from './words'

type Props = { view: View; today: Day; onHabit: (habit: Habit) => void; onNewHabit: () => void }

export function Habits({ view, today, onHabit, onNewHabit }: Props) {
  const { habits } = view.street
  const wide = useWide()
  const all = habitsFor(habits, today)
  const ticked = all.filter(({ days }) => days.includes(today)).length
  const cards = (
    <>
      <HabitCards view={view} today={today} on={wide ? 'year' : 'half-year'} onOpen={onHabit} onItsPage />
      <button type="button" className="dashed" onClick={onNewHabit}>
        New habit
      </button>
    </>
  )
  return (
    <main className="screen habits of-habits">
      <Header
        of="habits"
        title="Habits"
        note={all.length > 0 ? `${ticked} of ${all.length} today` : ''}
        trouble={view.lostSince ? lostLine(view.lostSince, waiting(view.queue)) : ''}
      />
      {wide ? <div className="columns">{cards}</div> : cards}
    </main>
  )
}

type CardsProps = Pick<Props, 'view' | 'today'> & {
  /** How much of the past each one shows. */
  on: keyof typeof GRIDS
  onOpen: (habit: Habit) => void
  /** On Habits, where each has a card of its own and its name opens the sheet. */
  onItsPage?: boolean
}

/** Every habit with its squares. */
export function HabitCards({ view, today, on, onOpen, onItsPage = false }: CardsProps) {
  const { habits } = view.street
  const grid: Grid = GRIDS[on]
  const labels = useMemo(
    () => (on === 'three-weeks' ? weekLabels(today, grid.weeks) : monthsOf(today, grid.weeks)),
    [on, today, grid],
  )
  const cards = useMemo(
    () => habits.map((habit) => ({ habit, weeks: weeksOf(habit, today, grid.weeks) })),
    [habits, today, grid],
  )
  return cards.map(({ habit, weeks }) => {
    const unsent = tickInQueue(view.queue, { task: habit.task_id, habit: habit.id }, today)
    const mark = markOf(habit.days.includes(today), unsent, view)
    const status = mark === 'stuck' ? "This tick didn't save" : streakLine(habit, today)
    return (
      <div className={onItsPage ? 'card' : undefined} key={habit.id}>
        <HabitCard
          name={habit.name}
          status={onItsPage && habit.repeat_days && mark !== 'stuck' ? joinLines(status, repeats(habit.repeat_days)) : status}
          by={onItsPage ? agentName(habit.actor) : ''}
          grid={grid}
          weeks={weeks}
          weekday={weekdayOf(today)}
          labels={labels}
          mark={mark}
          resting={mark === 'open' && !isMeantFor(habit, today)}
          onTick={() => tickHabit(view, habit, today)}
          onOpen={() => onOpen(habit)}
          openLabel={onItsPage ? `Change ${habit.name}` : `${habit.name}: ${status}. Open Habits`}
        />
      </div>
    )
  })
}
