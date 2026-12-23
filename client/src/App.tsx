import { useCallback, useEffect, useMemo, useState } from 'react'
import { buzz, store, useBack, useKeepingUp, usePlace, useToday, useView } from './app'
import type { Owner } from './parts/GreekKey'
import { RoundButton } from './parts/RoundButton'
import { Sheet } from './parts/Sheet'
import { Habits, tickHabit } from './screens/Habits'
import { Login } from './screens/Login'
import { Today } from './screens/Today'
import { doneLine } from './screens/words'
import { HabitSheet } from './sheets/HabitSheet'
import { Switcher } from './sheets/Switcher'
import { TaskSheet } from './sheets/TaskSheet'
import { addDays, type Day } from './street/days'
import type { Habit, Op, Task } from './street/ops'
import { UNDO_MS } from './street/store'
import { habitsLine, tasksToday } from './street/views'
import './App.css'

type Shown =
  | { sheet: 'places' }
  | { sheet: 'task'; task?: Task; due?: Day }
  | { sheet: 'habit'; habit?: Habit }

const LABELS: Record<Shown['sheet'], string> = { places: 'Switch screens', task: 'Task', habit: 'Habit' }
const OWNERS: Record<Shown['sheet'], Owner> = { places: 'home', task: 'tasks', habit: 'habits' }

const ALL_TICKED = 'All ticked'

export function App() {
  const view = useView()
  useKeepingUp()
  if (view.phase === 'opening') return null
  return view.phase === 'signed-out' ? <Login /> : <Street />
}

function Street() {
  const view = useView()
  const today = useToday()
  const [place, go] = usePlace()
  const { street } = view

  const [open, setOpen] = useState(false)
  // What the sheet holds. Kept while it slides away, and numbered so every opening starts fresh.
  const [shown, setShown] = useState<{ number: number; what: Shown }>({ number: 0, what: { sheet: 'places' } })
  const show = useCallback((what: Shown) => {
    setShown(({ number }) => ({ number: number + 1, what }))
    setOpen(true)
  }, [])
  const close = useCallback(() => setOpen(false), [])

  const [deleted, setDeleted] = useState<{ key: string; name: string } | null>(null)
  useEffect(() => {
    if (!deleted) return
    const timer = window.setTimeout(() => setDeleted(null), UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [deleted])
  const remove = (op: Op, name: string) => {
    close()
    void store.change(op, name, UNDO_MS).then((key) => setDeleted({ key, name }))
  }

  useBack(
    useCallback(() => {
      if (open) close()
      else if (place !== 'today') go('today')
      else return false
      return true
    }, [open, place, close, go]),
  )

  const next = useMemo(() => street.habits.find(({ days }) => !days.includes(today)), [street.habits, today])
  const round =
    place === 'today'
      ? { of: 'home' as const, label: 'Add task', icon: 'add' as const, onTap: () => show({ sheet: 'task' }) }
      : street.habits.length === 0
        ? { of: 'habits' as const, label: 'New habit', icon: 'add' as const, onTap: () => show({ sheet: 'habit' }) }
        : {
            of: 'habits' as const,
            label: next ? `Tick ${next.name}` : ALL_TICKED,
            icon: 'tick' as const,
            tag: next?.name,
            onTap: () => next && tickHabit(view, next, today),
          }

  const { number, what } = shown
  return (
    <>
      <div inert={open}>
        {place === 'today' ? (
          <Today
            view={view}
            today={today}
            onTask={(task) => show({ sheet: 'task', task })}
            onAddTomorrow={() => show({ sheet: 'task', due: addDays(today, 1) })}
            onNewHabit={() => show({ sheet: 'habit' })}
            onHabits={() => go('habits')}
          />
        ) : (
          <Habits
            view={view}
            today={today}
            onHabit={(habit) => show({ sheet: 'habit', habit })}
            onNewHabit={() => show({ sheet: 'habit' })}
          />
        )}
        {deleted && (
          <div className="undo" role="status">
            <span>Deleted {deleted.name}.</span>
            <button
              type="button"
              onClick={() => {
                void store.drop(deleted.key)
                setDeleted(null)
              }}
            >
              Undo
            </button>
          </div>
        )}
        <RoundButton
          {...round}
          disabled={round.label === ALL_TICKED}
          onHold={() => {
            buzz('medium')
            show({ sheet: 'places' })
          }}
        />
      </div>
      <Sheet
        open={open}
        label={LABELS[what.sheet]}
        of={OWNERS[what.sheet]}
        onClose={close}
      >
        {what.sheet === 'places' && (
          <Switcher
            key={number}
            here={place}
            lines={{ today: doneLine(tasksToday(street, today)) || 'No tasks today', habits: habitsLine(street.habits, today) }}
            unsaved={view.queue.length}
            onGo={(to) => {
              close()
              go(to)
            }}
            onClose={close}
          />
        )}
        {what.sheet === 'task' && (
          <TaskSheet
            key={number}
            today={today}
            habits={street.habits}
            task={what.task}
            due={what.due}
            onClose={close}
            onDelete={({ id, subject }) => remove({ do: 'delete-task', id }, subject)}
          />
        )}
        {what.sheet === 'habit' && (
          <HabitSheet
            key={number}
            tasks={street.tasks}
            habit={what.habit}
            onClose={close}
            onDelete={({ id, name }) => remove({ do: 'delete-habit', id }, name)}
          />
        )}
      </Sheet>
    </>
  )
}
