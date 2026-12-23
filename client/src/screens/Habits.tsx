import { useMemo } from 'react'
import { buzz, store } from '../app'
import { Building } from '../lit/Building'
import { Header } from '../lit/Header'
import { GRIDS, lookOf } from '../lit/kit'
import { weekdayOf, type Day } from '../street/days'
import { lightOf, tickInQueue, waiting } from '../street/lights'
import type { Habit } from '../street/ops'
import type { View } from '../street/store'
import { habitsLine, monthsOf, streakLine, weeksOf } from '../street/views'
import { Rooftops } from './Today'
import { lostLine } from './words'
import './Habits.css'

type Props = { view: View; today: Day; onHabit: (habit: Habit) => void; onNewHabit: () => void }

export function Habits({ view, today, onHabit, onNewHabit }: Props) {
  const { habits } = view.street
  const months = useMemo(() => monthsOf(today, GRIDS.habits.weeks), [today])
  const buildings = useMemo(
    () => habits.map((habit) => ({ habit, look: lookOf(habit.position), weeks: weeksOf(habit, today, GRIDS.habits.weeks) })),
    [habits, today],
  )
  const line = view.lostSince ? lostLine(view.lostSince, waiting(view.queue)) : view.loaded ? habitsLine(habits, today) : ''
  const lit = habits.filter(({ days }) => days.includes(today)).length

  return (
    <main className="screen habits">
      <Header title="Habits" line={line} short={view.lostSince ? 'No connection' : `${lit} of ${habits.length} lit`}>
        <div className="roofs">
          <Rooftops />
        </div>
      </Header>
      <div className="plots">
        {buildings.map(({ habit, look, weeks }) => {
          const unsent = tickInQueue(view.queue, { task: habit.task_id, habit: habit.id }, today)
          const light = lightOf(habit.days.includes(today), unsent, view)
          return (
            <div className="plot" key={habit.id}>
              <Building
                name={habit.name}
                status={light === 'stuck' ? "This tick didn't save" : streakLine(habit, today)}
                look={look}
                weeks={weeks}
                weekday={weekdayOf(today)}
                light={light}
                months={months}
                onTick={() => tickHabit(view, habit, today)}
                onEdit={() => onHabit(habit)}
              />
            </div>
          )
        })}
      </div>
      <button type="button" className="dashed" onClick={onNewHabit}>
        <svg width="16" height="16" aria-hidden="true">
          <path d="M8 1v14M1 8h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        Build a new habit
      </button>
    </main>
  )
}

/** Lights or unlights today's window, or tries a refused tick again. */
export function tickHabit(view: View, habit: Habit, today: Day) {
  buzz()
  const unsent = tickInQueue(view.queue, { task: habit.task_id, habit: habit.id }, today)
  if (unsent?.refused !== undefined) void store.retry(unsent.key)
  else {
    const on = !habit.days.includes(today)
    void store.change({ do: 'tick-habit', id: habit.id, day: today, on }, habit.name)
  }
}
