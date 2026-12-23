import { useMemo } from 'react'
import { buzz, store } from '../app'
import { GRIDS } from '../parts/grid'
import { HabitCard } from '../parts/HabitCard'
import { Header } from '../parts/Header'
import { weekdayOf, type Day } from '../street/days'
import { markOf, tickInQueue, waiting } from '../street/marks'
import type { Habit } from '../street/ops'
import type { View } from '../street/store'
import { monthsOf, streakLine, weekLabels, weeksOf } from '../street/views'
import { lostLine } from './words'

type Props = { view: View; today: Day; onHabit: (habit: Habit) => void; onNewHabit: () => void }

export function Habits({ view, today, onHabit, onNewHabit }: Props) {
  const { habits } = view.street
  const ticked = habits.filter(({ days }) => days.includes(today)).length
  return (
    <main className="screen habits of-habits">
      <Header
        of="habits"
        title="Habits"
        note={habits.length > 0 ? `${ticked} of ${habits.length} today` : ''}
        trouble={view.lostSince ? lostLine(view.lostSince, waiting(view.queue)) : ''}
      />
      <HabitCards view={view} today={today} on="habits" onOpen={onHabit} />
      <button type="button" className="dashed" onClick={onNewHabit}>
        New habit
      </button>
    </main>
  )
}

type CardsProps = Pick<Props, 'view' | 'today'> & { on: 'habits' | 'today'; onOpen: (habit: Habit) => void }

/** Every habit: half a year each on Habits, three weeks each on Today. */
export function HabitCards({ view, today, on, onOpen }: CardsProps) {
  const { habits } = view.street
  const grid = GRIDS[on]
  const labels = useMemo(
    () => (on === 'habits' ? monthsOf(today, grid.weeks) : weekLabels(today, grid.weeks)),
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
      <div className={on === 'habits' ? 'card' : undefined} key={habit.id}>
        <HabitCard
          name={habit.name}
          status={status}
          grid={grid}
          weeks={weeks}
          weekday={weekdayOf(today)}
          labels={labels}
          mark={mark}
          onTick={() => tickHabit(view, habit, today)}
          onOpen={() => onOpen(habit)}
          openLabel={on === 'habits' ? `Change ${habit.name}` : `${habit.name}: ${status}. Open Habits`}
        />
      </div>
    )
  })
}

/** Ticks or unticks today, or tries a refused tick again. */
export function tickHabit(view: View, habit: Habit, today: Day) {
  buzz()
  const unsent = tickInQueue(view.queue, { task: habit.task_id, habit: habit.id }, today)
  if (unsent?.refused !== undefined) void store.retry(unsent.key)
  else {
    const on = !habit.days.includes(today)
    void store.change({ do: 'tick-habit', id: habit.id, day: today, on }, habit.name)
  }
}
