import { useCallback, useEffect, useMemo, useState } from 'react'
import { buzz, store, useBack, useKeepingUp, usePlace, useToday, useView } from './app'
import type { Owner } from './parts/GreekKey'
import { RoundButton } from './parts/RoundButton'
import { Sheet } from './parts/Sheet'
import { Habits } from './screens/Habits'
import { Login } from './screens/Login'
import { Settings } from './screens/Settings'
import { TaskPage } from './screens/TaskPage'
import { Today } from './screens/Today'
import { doneLine } from './screens/words'
import { HabitSheet } from './sheets/HabitSheet'
import { NoteSheet } from './sheets/NoteSheet'
import { QuoteSheet } from './sheets/QuoteSheet'
import { SessionSheet } from './sheets/SessionSheet'
import { Switcher } from './sheets/Switcher'
import { TaskSheet } from './sheets/TaskSheet'
import { addDays, type Day } from './street/days'
import type { Habit, Note, Op, Quote, Session, Task } from './street/ops'
import { runningSession } from './street/sessions'
import { UNDO_MS } from './street/store'
import { habitsLine, tasksToday } from './street/views'
import { startTimer, tickHabit } from './timer'
import './App.css'

type Shown =
  | { sheet: 'places' }
  | { sheet: 'task'; task?: Task; due?: Day }
  | { sheet: 'habit'; habit?: Habit }
  | { sheet: 'session'; session: Session; about: string }
  | { sheet: 'note'; note: Note; about: string }
  | { sheet: 'quote'; quote?: Quote | undefined }

const SHEETS: Record<Shown['sheet'], { label: string; of: Owner }> = {
  places: { label: 'Switch screens', of: 'home' },
  task: { label: 'Task', of: 'tasks' },
  habit: { label: 'Habit', of: 'habits' },
  session: { label: 'Session', of: 'tasks' },
  note: { label: 'Note', of: 'tasks' },
  quote: { label: 'Quote', of: 'home' },
}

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
  const [spot, go] = usePlace()
  const { street } = view
  const task = spot.place === 'task' ? street.tasks.find(({ id }) => id === spot.id) : undefined
  // A task that was deleted, perhaps on another device, has no page any more.
  const place = spot.place === 'task' && !task ? 'today' : spot.place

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
      else if (place !== 'today') go({ place: 'today' })
      else return false
      return true
    }, [open, place, close, go]),
  )

  const next = useMemo(() => street.habits.find(({ days }) => !days.includes(today)), [street.habits, today])
  const round = roundButton()
  function roundButton() {
    if (task) {
      if (runningSession(street)?.task_id === task.id) return null // its Stop bar is there instead
      return { of: 'tasks' as const, label: 'Start the timer', icon: 'play' as const, onTap: () => startTimer(task, today) }
    }
    if (place === 'today') {
      return { of: 'home' as const, label: 'Add task', icon: 'add' as const, onTap: () => show({ sheet: 'task' }) }
    }
    if (place === 'settings') {
      return { of: 'home' as const, label: 'Add a quote', icon: 'add' as const, onTap: () => show({ sheet: 'quote' }) }
    }
    if (street.habits.length === 0) {
      return { of: 'habits' as const, label: 'New habit', icon: 'add' as const, onTap: () => show({ sheet: 'habit' }) }
    }
    return {
      of: 'habits' as const,
      label: next ? `Tick ${next.name}` : ALL_TICKED,
      icon: 'tick' as const,
      tag: next?.name,
      onTap: () => next && tickHabit(view, next, today),
    }
  }

  const { number, what } = shown
  return (
    <>
      <div inert={open}>
        {task ? (
          <TaskPage
            key={task.id}
            view={view}
            task={task}
            today={today}
            onBack={() => go({ place: 'today' })}
            onEdit={() => show({ sheet: 'task', task })}
            onSession={(session) => show({ sheet: 'session', session, about: task.subject })}
            onNote={(note) => show({ sheet: 'note', note, about: task.subject })}
          />
        ) : place === 'habits' ? (
          <Habits
            view={view}
            today={today}
            onHabit={(habit) => show({ sheet: 'habit', habit })}
            onNewHabit={() => show({ sheet: 'habit' })}
          />
        ) : place === 'settings' ? (
          <Settings view={view} onQuote={(quote) => show({ sheet: 'quote', quote })} />
        ) : (
          <Today
            view={view}
            today={today}
            onTask={({ id }) => go({ place: 'task', id })}
            onAddTomorrow={() => show({ sheet: 'task', due: addDays(today, 1) })}
            onNewHabit={() => show({ sheet: 'habit' })}
            onHabits={() => go({ place: 'habits' })}
            onNewQuote={() => {
              go({ place: 'settings' })
              show({ sheet: 'quote' })
            }}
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
        {round && (
          <RoundButton
            {...round}
            disabled={round.label === ALL_TICKED}
            onHold={() => {
              buzz('medium')
              show({ sheet: 'places' })
            }}
          />
        )}
      </div>
      <Sheet open={open} {...SHEETS[what.sheet]} onClose={close}>
        {what.sheet === 'places' && (
          <Switcher
            key={number}
            here={place === 'task' ? undefined : place}
            lines={{
              today: doneLine(tasksToday(street, today)) || 'No tasks today',
              habits: habitsLine(street.habits, today),
              settings: 'Quotes, signing out',
            }}
            onGo={(to) => {
              close()
              go({ place: to })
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
            onDelete={({ id, subject }) => {
              go({ place: 'today' })
              remove({ do: 'delete-task', id }, subject)
            }}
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
        {what.sheet === 'session' && (
          <SessionSheet
            key={number}
            session={what.session}
            about={what.about}
            today={today}
            onClose={close}
            onDelete={() => remove({ do: 'delete-session', id: what.session.id }, 'the session')}
          />
        )}
        {what.sheet === 'note' && (
          <NoteSheet
            key={number}
            note={what.note}
            about={what.about}
            onClose={close}
            onDelete={() => remove({ do: 'delete-note', id: what.note.id }, 'the note')}
          />
        )}
        {what.sheet === 'quote' && (
          <QuoteSheet
            key={number}
            today={today}
            quote={what.quote}
            onClose={close}
            onDelete={({ id }) => remove({ do: 'delete-quote', id }, 'the quote')}
          />
        )}
      </Sheet>
    </>
  )
}
