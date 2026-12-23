import { useCallback, useEffect, useMemo, useState } from 'react'
import { buzz, NAMES, store, useBack, useKeepingUp, usePlace, useToday, useView, type Part } from './app'
import { ActionButton } from './parts/ActionButton'
import { Elapsed } from './parts/Elapsed'
import type { Owner } from './parts/GreekKey'
import { Sheet } from './parts/Sheet'
import { Agents } from './screens/Agents'
import { Habits } from './screens/Habits'
import { Login } from './screens/Login'
import { SessionPage } from './screens/SessionPage'
import { Settings } from './screens/Settings'
import { TaskPage } from './screens/TaskPage'
import { Tasks } from './screens/Tasks'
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
import { habitsLine, tasksLine, tasksToday } from './street/views'
import { startTimer, tickHabit } from './timer'
import './App.css'

type Shown =
  | { sheet: 'places' }
  | { sheet: 'task'; task?: Task; due?: Day }
  | { sheet: 'habit'; habit?: Habit }
  | { sheet: 'session'; session: Session; about: string }
  | { sheet: 'note'; note?: Note; task: Task }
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
  const [spot, go, from] = usePlace()
  const { street } = view
  const task = spot.place === 'task' ? street.tasks.find(({ id }) => id === spot.id) : undefined
  // A task that was deleted, perhaps on another device, has no page any more.
  const place = spot.place === 'task' && !task ? 'today' : spot.place
  const timing = runningSession(street)
  const running = task && timing?.task_id === task.id ? timing : undefined
  // The same for a session that was stopped elsewhere: its task shows its list.
  const part = spot.place !== 'task' || (spot.part === 'now' && !running) ? 'sessions' : spot.part
  const goTo = (id: string, at: Part) => go({ place: 'task', id, part: at })
  const openTask = ({ id }: Task) => goTo(id, timing?.task_id === id ? 'now' : 'sessions')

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
      else if (part === 'now' && spot.place === 'task') go({ ...spot, part: 'sessions' })
      else if (place !== 'today') go({ place: task || place === 'agents' ? from : 'today' })
      else return false
      return true
    }, [open, place, part, spot, task, from, close, go]),
  )

  const next = useMemo(() => street.habits.find(({ days }) => !days.includes(today)), [street.habits, today])
  const action = actionButton()
  function actionButton() {
    if (task && part === 'now') return null // the Stop bar is there instead
    if (place === 'agents') return null // each change has its own button
    if (task && part === 'notes') {
      const onTap = () => show({ sheet: 'note', task })
      return { of: 'tasks' as const, label: 'New note', icon: 'write' as const, tag: 'New note', onTap }
    }
    if (task && running) {
      const tag = <Elapsed since={running.started_at} />
      const onTap = () => goTo(task.id, 'now')
      return { of: 'tasks' as const, label: 'Open the running session', icon: 'play' as const, tag, onTap }
    }
    if (task) {
      const onTap = () => {
        startTimer(task, today)
        goTo(task.id, 'now')
      }
      return { of: 'tasks' as const, label: 'New session', icon: 'play' as const, tag: 'New session', onTap }
    }
    if (place === 'today' || place === 'tasks') {
      const of = place === 'today' ? ('home' as const) : ('tasks' as const)
      return { of, label: 'Add task', icon: 'add' as const, onTap: () => show({ sheet: 'task' }) }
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
        {task && running && part === 'now' ? (
          <SessionPage
            key={running.id}
            view={view}
            task={task}
            session={running}
            today={today}
            onBack={() => goTo(task.id, 'sessions')}
            onDiscard={() => {
              goTo(task.id, 'sessions')
              remove({ do: 'delete-session', id: running.id }, 'the session')
            }}
          />
        ) : task ? (
          <TaskPage
            key={task.id}
            view={view}
            task={task}
            today={today}
            tab={part === 'notes' ? 'notes' : 'sessions'}
            onTab={(tab) => goTo(task.id, tab)}
            onBack={() => go({ place: from })}
            backTo={NAMES[from]}
            onEdit={() => show({ sheet: 'task', task })}
            onSession={(session) =>
              session === running ? goTo(task.id, 'now') : show({ sheet: 'session', session, about: task.subject })
            }
            onNote={(note) => show({ sheet: 'note', note, task })}
          />
        ) : place === 'tasks' ? (
          <Tasks view={view} today={today} onTask={openTask} />
        ) : place === 'habits' ? (
          <Habits
            view={view}
            today={today}
            onHabit={(habit) => show({ sheet: 'habit', habit })}
            onNewHabit={() => show({ sheet: 'habit' })}
          />
        ) : place === 'settings' ? (
          <Settings
            view={view}
            onQuote={(quote) => show({ sheet: 'quote', quote })}
            onAgents={() => go({ place: 'agents' })}
          />
        ) : place === 'agents' ? (
          <Agents view={view} today={today} onBack={() => go({ place: from })} backTo={NAMES[from]} />
        ) : (
          <Today
            view={view}
            today={today}
            onTask={openTask}
            onAddTomorrow={() => show({ sheet: 'task', due: addDays(today, 1) })}
            onNewHabit={() => show({ sheet: 'habit' })}
            onTasks={() => go({ place: 'tasks' })}
            onHabits={() => go({ place: 'habits' })}
            onNewQuote={() => {
              go({ place: 'settings' })
              show({ sheet: 'quote' })
            }}
            onAgents={() => go({ place: 'agents' })}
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
        {action && (
          <ActionButton
            {...action}
            disabled={action.label === ALL_TICKED}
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
            here={place === 'task' || place === 'agents' ? undefined : place}
            lines={{
              today: doneLine(tasksToday(street, today)) || 'No tasks today',
              tasks: tasksLine(street, today),
              habits: habitsLine(street.habits, today),
              settings: 'Quotes, agents, signing out',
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
              if (task) go({ place: from })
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
            task={what.task}
            onClose={close}
            onDelete={({ id }) => remove({ do: 'delete-note', id }, 'the note')}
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
