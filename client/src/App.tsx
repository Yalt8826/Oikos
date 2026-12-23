import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  buzz,
  NAMES,
  store,
  useBack,
  useDayToEnd,
  useKeepingUp,
  usePlace,
  useToday,
  useView,
  useWide,
  type Part,
  type Place,
} from './app'
import { useKeys, useNoStrayDrops } from './keys'
import { ActionButton } from './parts/ActionButton'
import { Elapsed } from './parts/Elapsed'
import type { Owner } from './parts/GreekKey'
import { TopRight } from './parts/Header'
import { Places } from './parts/Places'
import { Sheet } from './parts/Sheet'
import { Agents } from './screens/Agents'
import { Food } from './screens/Food'
import { Habits } from './screens/Habits'
import { Login } from './screens/Login'
import { Notes } from './screens/Notes'
import { SessionPage } from './screens/SessionPage'
import { Settings } from './screens/Settings'
import { SubtaskPage } from './screens/SubtaskPage'
import { TaskPage } from './screens/TaskPage'
import { Tasks } from './screens/Tasks'
import { Today } from './screens/Today'
import { doneLine, pagesLine } from './screens/words'
import { CaptureSheet } from './sheets/CaptureSheet'
import { EndDaySheet } from './sheets/EndDaySheet'
import { HabitSheet } from './sheets/HabitSheet'
import { MealSheet, NewMealSheet } from './sheets/MealSheet'
import { NoteSheet } from './sheets/NoteSheet'
import { PageSheet } from './sheets/PageSheet'
import { QuoteSheet } from './sheets/QuoteSheet'
import { SessionSheet } from './sheets/SessionSheet'
import { NewSubtasksSheet, SubtaskSheet } from './sheets/SubtaskSheet'
import { Switcher } from './sheets/Switcher'
import { TaskSheet } from './sheets/TaskSheet'
import { addDays, type Day } from './street/days'
import type { Habit, Meal, Note, Op, Page, Quote, Session, Subtask, Task } from './street/ops'
import { mealsLine, mealsOf } from './street/meals'
import { runningSession } from './street/sessions'
import { UNDO_MS } from './street/store'
import { subtasksOf } from './street/subtasks'
import { habitsLine, tasksLine, tasksToday } from './street/views'
import { startTimer, stopTimer, tickHabit } from './timer'
import { askForKeyboard, useTapped, useWidgets } from './widgets'
import { addPage, logMeal, saveTaskNote } from './writing'
import './App.css'

type Shown =
  | { sheet: 'places' }
  | { sheet: 'capture' }
  | { sheet: 'task'; task?: Task; subject?: string; due?: Day }
  | { sheet: 'habit'; habit?: Habit }
  | { sheet: 'session'; session: Session; about: string }
  | { sheet: 'note'; note?: Note; task: Task; subtask?: string | undefined }
  | { sheet: 'new-subtasks'; task: Task }
  | { sheet: 'subtask'; subtask: Subtask }
  | { sheet: 'page'; page?: Page }
  | { sheet: 'new-meal' }
  | { sheet: 'meal'; meal: Meal }
  | { sheet: 'quote'; quote?: Quote | undefined }
  | { sheet: 'end-day'; day: Day }

const SHEETS: Record<Shown['sheet'], { label: string; of: Owner }> = {
  places: { label: 'Switch screens', of: 'home' },
  capture: { label: 'Capture', of: 'home' },
  task: { label: 'Task', of: 'tasks' },
  habit: { label: 'Habit', of: 'habits' },
  session: { label: 'Session', of: 'tasks' },
  note: { label: 'Note', of: 'tasks' },
  'new-subtasks': { label: 'New subtasks', of: 'tasks' },
  subtask: { label: 'Subtask', of: 'tasks' },
  page: { label: 'Note', of: 'notes' },
  'new-meal': { label: 'Log a meal', of: 'food' },
  meal: { label: 'Meal', of: 'food' },
  quote: { label: 'Quote', of: 'home' },
  'end-day': { label: 'Start the next day', of: 'home' },
}

const ALL_TICKED = 'All ticked'

export function App() {
  const view = useView()
  useKeepingUp()
  useWidgets()
  if (view.phase === 'opening') return null
  return view.phase === 'signed-out' ? <Login /> : <Street />
}

function Street() {
  const view = useView()
  const today = useToday()
  const toEnd = useDayToEnd()
  const wide = useWide()
  const [spot, go, from] = usePlace()
  const { street } = view
  const task = spot.place === 'task' ? street.tasks.find(({ id }) => id === spot.id) : undefined
  // A task that was deleted, perhaps on another device, has no page any more.
  const place = spot.place === 'task' && !task ? 'today' : spot.place
  const timing = runningSession(street)
  const running = task && timing?.task_id === task.id ? timing : undefined
  // The same for a session that was stopped elsewhere: its task shows its list.
  const part = spot.place !== 'task' || (spot.part === 'now' && !running) ? 'sessions' : spot.part
  const subtask = spot.place === 'task' && task ? subtasksOf(street, task.id).find(({ id }) => id === spot.subtask) : undefined
  const goTo = (id: string, at: Part, step?: Subtask) => go({ place: 'task', id, part: at, subtask: step?.id })
  const openTask = ({ id }: Task) =>
    goTo(id, timing?.task_id === id ? 'now' : subtasksOf(street, id).length > 0 ? 'subtasks' : 'sessions')

  /** The tag whose notes are shown. Notes always opens with all of them. */
  const [chosenTag, setTag] = useState<string | null>(null)
  if (place !== 'notes' && chosenTag !== null) setTag(null)
  const tag = street.notebook.some(({ tags }) => chosenTag !== null && tags?.includes(chosenTag)) ? chosenTag : null

  const [open, setOpen] = useState(false)
  // What the sheet holds. Kept while it slides away, and numbered so every opening starts fresh.
  const [shown, setShown] = useState<{ number: number; what: Shown }>({ number: 0, what: { sheet: 'places' } })
  const show = useCallback((what: Shown) => {
    setShown(({ number }) => ({ number: number + 1, what }))
    setOpen(true)
  }, [])
  const { number, what } = shown
  const close = useCallback(() => setOpen(false), [])

  /** A line above the action button for a few seconds, with one thing to do about it. */
  const [said, setSaid] = useState<{ text: string; label: string; act: () => void; leadsTo?: Place } | null>(null)
  useEffect(() => {
    if (!said) return
    const timer = window.setTimeout(() => setSaid(null), UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [said])
  const remove = (op: Op, name: string) => {
    close()
    void store
      .change(op, name, UNDO_MS)
      .then((key) => setSaid({ text: `Deleted ${name}.`, label: 'Undo', act: () => void store.drop(key) }))
  }

  useBack(
    useCallback(() => {
      if (open) close()
      else if (part === 'now' && spot.place === 'task') go({ ...spot, part: 'sessions' })
      else if (subtask && spot.place === 'task') go({ place: 'task', id: spot.id, part: 'subtasks' })
      else if (place !== 'today') go({ place: task || place === 'agents' ? from : 'today' })
      else return false
      return true
    }, [open, place, part, spot, task, subtask, from, close, go]),
  )

  const next = useMemo(() => street.habits.find(({ days }) => !days.includes(today)), [street.habits, today])
  /** A new meal is one of today's, so Food starts over there, whichever days it was showing. */
  const [mealsBegun, setMealsBegun] = useState(0)
  const logOne = () => {
    setMealsBegun((n) => n + 1)
    show({ sheet: 'new-meal' })
  }
  const newSession = (of: Task) => {
    startTimer(of, today, subtask)
    goTo(of.id, 'now', subtask)
  }
  const newNote = (of: Task) => show({ sheet: 'note', task: of, subtask: subtask?.id })
  const discard = (session: Session) => {
    goTo(session.task_id, 'sessions', subtask)
    remove({ do: 'delete-session', id: session.id }, 'the session')
  }
  const capture = () => show({ sheet: 'capture' })
  /** The timer of the page that is open: on a step's page only its own. */
  const timer = running && (!subtask || running.subtask_id === subtask.id) ? running : undefined
  const startOrStop = (of: Task) => {
    if (!timer) return newSession(of)
    stopTimer(timer, of.subject)
    goTo(of.id, 'sessions', subtask)
  }
  useTapped((path) => {
    const [first, about] = path.split('/')
    const writing: Partial<Record<string, [Place, Shown]>> = {
      task: ['today', { sheet: 'task' }],
      meal: ['food', { sheet: 'new-meal' }],
      note: ['notes', { sheet: 'page' }],
      habit: ['habits', { sheet: 'habit' }],
    }
    const [to, sheet] = (first === 'new' && writing[about ?? '']) || []
    if (to && sheet) {
      go({ place: to })
      // What was begun in the same sheet is still there.
      if (!open || what.sheet !== sheet.sheet) show(sheet)
      return askForKeyboard()
    }
    if (first === 'end-day' && toEnd) {
      go({ place: 'today' })
      return show({ sheet: 'end-day', day: toEnd })
    }
    close()
    const tapped = first === 'task' && street.tasks.find(({ id }) => id === about)
    if (tapped) openTask(tapped)
    else go({ place: first === 'habits' ? 'habits' : 'today' })
  })
  useNoStrayDrops()
  useKeys(
    { onCapture: capture, onPlace: (to) => go({ place: to }), onSpace: task && (() => startOrStop(task)) },
    open,
  )

  const action = actionButton()
  function actionButton() {
    // On a PC the pages have their own boxes and buttons, and this is always the same one.
    if (wide) {
      const isThere = place === 'today' || place === 'tasks' || place === 'habits'
      return isThere ? { of: 'home' as const, label: 'Capture', icon: 'add' as const, onTap: capture } : null
    }
    if (task && part === 'now') return null // the Stop bar is there instead
    if (place === 'agents') return null // each change has its own button
    if (task && part === 'subtasks' && !subtask) {
      const onTap = () => show({ sheet: 'new-subtasks', task })
      return { of: 'tasks' as const, label: 'New subtasks', icon: 'add' as const, tag: 'New subtasks', onTap }
    }
    if (task && part === 'notes') {
      const onTap = () => newNote(task)
      return { of: 'tasks' as const, label: 'New note', icon: 'write' as const, tag: 'New note', onTap }
    }
    if (task && timer) {
      const tag = <Elapsed since={timer.started_at} />
      const onTap = () => goTo(task.id, 'now', subtask)
      return { of: 'tasks' as const, label: 'Open the running session', icon: 'play' as const, tag, onTap }
    }
    if (task) {
      const onTap = () => newSession(task)
      return { of: 'tasks' as const, label: 'New session', icon: 'play' as const, tag: 'New session', onTap }
    }
    if (place === 'today') {
      return { of: 'home' as const, label: 'Capture', icon: 'add' as const, onTap: capture }
    }
    if (place === 'tasks') {
      return { of: 'tasks' as const, label: 'Add task', icon: 'add' as const, onTap: () => show({ sheet: 'task' }) }
    }
    if (place === 'food') {
      return { of: 'food' as const, label: 'Log a meal', icon: 'food' as const, onTap: logOne }
    }
    if (place === 'notes') {
      return { of: 'notes' as const, label: 'New note', icon: 'write' as const, onTap: () => show({ sheet: 'page' }) }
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

  const openSession = (session: Session) => {
    if (!task) return
    if (session === running) goTo(task.id, 'now', subtask)
    else show({ sheet: 'session', session, about: task.subject })
  }

  const here = place === 'task' ? 'tasks' : place === 'agents' ? 'settings' : place
  const places = wide && <Places here={here} exact={here === place} onGo={(to) => go({ place: to })} />
  return (
    <TopRight value={places}>
      <div inert={open}>
        {task && running && part === 'now' && !wide ? (
          <SessionPage
            key={running.id}
            view={view}
            task={task}
            session={running}
            today={today}
            onBack={() => goTo(task.id, 'sessions', subtask)}
            onDiscard={() => discard(running)}
          />
        ) : task && subtask ? (
          <SubtaskPage
            key={subtask.id}
            view={view}
            task={task}
            subtask={subtask}
            today={today}
            tab={part === 'notes' ? 'notes' : 'sessions'}
            onTab={(tab) => goTo(task.id, tab, subtask)}
            onBack={() => goTo(task.id, 'subtasks')}
            onEdit={() => show({ sheet: 'subtask', subtask })}
            onSession={openSession}
            onNote={(note) => show({ sheet: 'note', note, task })}
            onNewSession={() => newSession(task)}
            onNewNote={() => newNote(task)}
            onDiscard={discard}
          />
        ) : task ? (
          <TaskPage
            key={task.id}
            view={view}
            task={task}
            today={today}
            tab={part === 'now' ? 'sessions' : part}
            onTab={(tab) => goTo(task.id, tab)}
            onBack={() => go({ place: from })}
            backTo={NAMES[from]}
            onEdit={() => show({ sheet: 'task', task })}
            onNewSubtasks={() => show({ sheet: 'new-subtasks', task })}
            onSubtask={(step) => goTo(task.id, 'sessions', step)}
            onSession={openSession}
            onNote={(note) => show({ sheet: 'note', note, task })}
            onNewSession={() => newSession(task)}
            onNewNote={() => newNote(task)}
            onDiscard={discard}
          />
        ) : place === 'food' ? (
          <Food
            key={mealsBegun}
            view={view}
            today={today}
            onNew={() => show({ sheet: 'new-meal' })}
            onMeal={(meal) => show({ sheet: 'meal', meal })}
          />
        ) : place === 'notes' ? (
          <Notes
            view={view}
            today={today}
            tag={tag}
            onTag={setTag}
            onNew={() => show({ sheet: 'page' })}
            onPage={(page) => show({ sheet: 'page', page })}
          />
        ) : place === 'tasks' ? (
          <Tasks view={view} today={today} onTask={openTask} onNew={() => show({ sheet: 'task' })} />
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
            onFood={() => go({ place: 'food' })}
            onNewMeal={() => show({ sheet: 'new-meal' })}
            onNotes={() => go({ place: 'notes' })}
            onNewQuote={() => {
              go({ place: 'settings' })
              show({ sheet: 'quote' })
            }}
            onAgents={() => go({ place: 'agents' })}
            onCapture={capture}
            onEndDay={(day) => show({ sheet: 'end-day', day })}
          />
        )}
        {said && said.leadsTo !== place && (
          <div className="undo" role="status">
            <span>{said.text}</span>
            <button
              type="button"
              onClick={() => {
                said.act()
                setSaid(null)
              }}
            >
              {said.label}
            </button>
          </div>
        )}
        {action && (
          <ActionButton
            {...action}
            disabled={action.label === ALL_TICKED}
            onHold={
              wide
                ? undefined
                : () => {
                    buzz('medium')
                    show({ sheet: 'places' })
                  }
            }
          />
        )}
      </div>
      <Sheet open={open} number={number} {...SHEETS[what.sheet]} onClose={close}>
        {what.sheet === 'places' && (
          <Switcher
            key={number}
            here={place === 'task' || place === 'agents' ? undefined : place}
            lines={{
              today: doneLine(tasksToday(street, today)) || 'No tasks today',
              tasks: tasksLine(street, today),
              habits: habitsLine(street.habits, today),
              food: mealsLine(mealsOf(street, today)),
              notes: pagesLine(street.notebook, today, street.day_ends),
              settings: 'Quotes, agents, signing out',
            }}
            onGo={(to) => {
              close()
              go({ place: to })
            }}
            onCapture={capture}
            onClose={close}
          />
        )}
        {what.sheet === 'capture' && (
          <CaptureSheet
            key={number}
            onTask={(subject) => show({ sheet: 'task', subject })}
            onNote={(text, photo) => {
              addPage({ text, photo })
              setTag(null) // on Notes itself, so it is there to be seen
              close()
              const act = () => go({ place: 'notes' })
              setSaid({ text: 'Kept in Notes.', label: 'Open', act, leadsTo: 'notes' })
            }}
            onMeal={(text, photo) => {
              logMeal(text, today, photo)
              close()
              const act = () => go({ place: 'food' })
              setSaid({ text: 'Logged in Food.', label: 'Open', act, leadsTo: 'food' })
            }}
            onClose={close}
          />
        )}
        {what.sheet === 'end-day' && <EndDaySheet key={number} street={street} day={what.day} onClose={close} />}
        {what.sheet === 'task' && (
          <TaskSheet
            key={number}
            today={today}
            habits={street.habits}
            task={what.task}
            subject={what.subject}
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
            subtasks={subtasksOf(street, what.session.task_id)}
            today={today}
            onClose={close}
            onDelete={() => remove({ do: 'delete-session', id: what.session.id }, 'the session')}
          />
        )}
        {what.sheet === 'note' && (
          <NoteSheet
            key={number}
            was={what.note?.text}
            maxLength={5000}
            subtasks={subtasksOf(street, what.task.id)}
            subtask={what.note ? what.note.subtask_id : what.subtask}
            onSave={(text, step) => saveTaskNote(what.task, what.note, text, step)}
            onClose={close}
            onDelete={() => what.note && remove({ do: 'delete-note', id: what.note.id }, 'the note')}
          />
        )}
        {what.sheet === 'new-subtasks' && <NewSubtasksSheet key={number} task={what.task} onClose={close} />}
        {what.sheet === 'subtask' && (
          <SubtaskSheet
            key={number}
            subtask={what.subtask}
            hasWork={[...street.sessions, ...street.notes].some(({ subtask_id }) => subtask_id === what.subtask.id)}
            onClose={close}
            onDelete={() => {
              goTo(what.subtask.task_id, 'subtasks')
              remove({ do: 'delete-subtask', id: what.subtask.id }, what.subtask.name)
            }}
          />
        )}
        {what.sheet === 'page' && (
          <PageSheet
            key={number}
            page={what.page}
            notebook={street.notebook}
            queue={view.queue}
            tag={tag}
            onClose={close}
            onDelete={() => what.page && remove({ do: 'delete-page', id: what.page.id }, 'the note')}
          />
        )}
        {what.sheet === 'new-meal' && <NewMealSheet key={number} today={today} onClose={close} />}
        {what.sheet === 'meal' && (
          <MealSheet
            key={number}
            meal={what.meal}
            queue={view.queue}
            onClose={close}
            onDelete={() => remove({ do: 'delete-meal', id: what.meal.id }, 'the meal')}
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
    </TopRight>
  )
}
