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
import { WorkTime } from './parts/Elapsed'
import type { Owner } from './parts/GreekKey'
import { TopRight } from './parts/Header'
import { Places } from './parts/Places'
import { Sheet } from './parts/Sheet'
import type { AsKind } from './parts/WhatKind'
import { useLock } from './lock/keep'
import { useReminders } from './reminders'
import { Focus, useRounds } from './rounds'
import { Agents } from './screens/Agents'
import { Calendar, type CalendarShows } from './screens/Calendar'
import { ClosedApps } from './screens/ClosedApps'
import { FocusPage } from './screens/FocusPage'
import { Food, type FoodShows } from './screens/Food'
import { FoodDayPage } from './screens/FoodDayPage'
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
import { ActivitySheet } from './sheets/ActivitySheet'
import { BirthdaySheet } from './sheets/BirthdaySheet'
import { CaptureSheet } from './sheets/CaptureSheet'
import { EndDaySheet } from './sheets/EndDaySheet'
import { EventLook } from './sheets/EventLook'
import { EventSheet } from './sheets/EventSheet'
import { HabitSheet } from './sheets/HabitSheet'
import { MealSheet, NewMealSheet } from './sheets/MealSheet'
import { PlanSheet } from './sheets/PlanSheet'
import { NewSessionSheet } from './sheets/NewSessionSheet'
import { NoteSheet } from './sheets/NoteSheet'
import { PageSheet } from './sheets/PageSheet'
import { QuoteSheet } from './sheets/QuoteSheet'
import { SessionSheet } from './sheets/SessionSheet'
import { NewSubtasksSheet, SubtaskSheet } from './sheets/SubtaskSheet'
import { Switcher } from './sheets/Switcher'
import { TaskSheet } from './sheets/TaskSheet'
import { clockAt, eventsLine, isNight } from './street/calendar'
import { addDays, dateName, isDay, type Day } from './street/days'
import type { Activity, CalendarEvent, Habit, Meal, Note, Op, Page, PlannedMeal, Quote, Subtask, Task } from './street/ops'
import { mealsLine, mealsOf } from './street/meals'
import { heldOne, landsOn, moveOp, type Held, type Place as Spot } from './street/moving'
import { fateOf, isHome, workOf } from './street/pomodoro'
import type { Whole } from './street/sessions'
import { UNDO_MS } from './street/store'
import { subtasksOf } from './street/subtasks'
import { habitsFor, habitsLine, tasksLine, tasksToday } from './street/views'
import { forgetRounds, startTimer, stopTimer, tickHabit } from './timer'
import { askForKeyboard, useTapped, useWidgets } from './widgets'
import { addPage, eatPlan, firstWords, logMeal, saveTaskNote } from './writing'
import './App.css'

type Shown =
  | { sheet: 'places' }
  | { sheet: 'capture' }
  /** AnyKind: a new one from the calendar, which may still turn out to be another kind. */
  | { sheet: 'task'; task?: Task; subject?: string; due?: Day; from?: string | undefined; anyKind?: boolean }
  | { sheet: 'event' | 'reminder'; event?: CalendarEvent; title?: string; day?: Day; from?: string | undefined; anyKind?: boolean }
  | { sheet: 'birthday'; event?: CalendarEvent; title?: string; day?: Day; anyKind?: boolean }
  /** An event of any kind that has notes, to read them. */
  | { sheet: 'look'; event: CalendarEvent; day: Day }
  | { sheet: 'activity'; activity?: Activity; title?: string; day?: Day; from?: string | undefined; anyKind?: boolean }
  | { sheet: 'habit'; habit?: Habit }
  | { sheet: 'new-session'; task: Task; subtask: string | null }
  /** Without a session: one that was not timed. */
  | { sheet: 'session'; task: Task; session?: Whole; subtask?: string | undefined }
  | { sheet: 'note'; note?: Note; task: Task; subtask?: string | undefined }
  | { sheet: 'new-subtasks'; task: Task }
  | { sheet: 'subtask'; subtask: Subtask }
  | { sheet: 'page'; page?: Page }
  | { sheet: 'new-meal' }
  | { sheet: 'meal'; meal: Meal }
  | { sheet: 'plan'; plan?: PlannedMeal; text?: string; day?: Day; at?: string | undefined; anyKind?: boolean }
  | { sheet: 'quote'; quote?: Quote | undefined }
  | { sheet: 'end-day'; day: Day }

const SHEETS: Record<Shown['sheet'], { label: string; of: Owner }> = {
  places: { label: 'Switch screens', of: 'home' },
  capture: { label: 'Capture', of: 'home' },
  task: { label: 'Task', of: 'tasks' },
  event: { label: 'Event', of: 'calendar' },
  reminder: { label: 'Reminder', of: 'calendar' },
  birthday: { label: 'Birthday', of: 'calendar' },
  look: { label: 'Notes', of: 'calendar' },
  activity: { label: 'Activity', of: 'calendar' },
  habit: { label: 'Habit', of: 'habits' },
  'new-session': { label: 'New session', of: 'tasks' },
  session: { label: 'Session', of: 'tasks' },
  note: { label: 'Note', of: 'tasks' },
  'new-subtasks': { label: 'New subtasks', of: 'tasks' },
  subtask: { label: 'Subtask', of: 'tasks' },
  page: { label: 'Note', of: 'notes' },
  'new-meal': { label: 'Log a meal', of: 'food' },
  meal: { label: 'Meal', of: 'food' },
  plan: { label: 'Planned meal', of: 'food' },
  quote: { label: 'Quote', of: 'home' },
  'end-day': { label: 'Start the next day', of: 'home' },
}

const ALL_TICKED = 'All ticked'
const THIS_MONTH: CalendarShows = { view: 'month', day: null }

export function App() {
  const view = useView()
  useKeepingUp()
  useWidgets()
  useRounds()
  useLock()
  useReminders()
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
  /** The day whose meals are open. Today's are on Food itself. */
  const day = spot.place === 'day' && spot.day < today ? spot.day : undefined
  // A task that was deleted, perhaps on another device, has no page any more.
  const place = spot.place === 'task' && !task ? 'today' : spot.place === 'day' && !day ? 'food' : spot.place
  const work = workOf(view)
  const running = task && work?.task_id === task.id ? work : undefined
  /** All rounds are done, and the voyage shows it until it is left. */
  const arrived =
    task && !work && view.pomodoro?.task_id === task.id && isHome(view.pomodoro) && fateOf(view.pomodoro, view) === 'goes on'
      ? view.pomodoro
      : undefined
  // The same for a session that was stopped elsewhere: its task shows its list.
  const isOver = spot.place === 'task' && ((spot.part === 'now' && !running) || (spot.part === 'voyage' && !running && !arrived))
  const part = spot.place !== 'task' || isOver ? 'sessions' : spot.part
  const subtask = spot.place === 'task' && task ? subtasksOf(street, task.id).find(({ id }) => id === spot.subtask) : undefined
  const goTo = (id: string, at: Part, step?: Subtask) => go({ place: 'task', id, part: at, subtask: step?.id })
  const openTask = ({ id }: Task) =>
    goTo(id, work?.task_id === id ? 'now' : subtasksOf(street, id).length > 0 ? 'subtasks' : 'sessions')

  /** The tag whose notes are shown. Notes always opens with all of them. */
  const [chosenTag, setTag] = useState<string | null>(null)
  if (place !== 'notes' && chosenTag !== null) setTag(null)
  const tag = street.notebook.some(({ tags }) => chosenTag !== null && tags?.includes(chosenTag)) ? chosenTag : null

  /** Kept while one of the previous days is open, so coming back leads to the same list. */
  const [foodShows, setFoodShows] = useState<FoodShows>('today')
  if (place !== 'food' && place !== 'day' && foodShows !== 'today') setFoodShows('today')

  /** Kept while a task is open that was found in the calendar. */
  const [calendarShows, setCalendarShows] = useState<CalendarShows>(THIS_MONTH)
  if (place !== 'calendar' && place !== 'task' && calendarShows !== THIS_MONTH) setCalendarShows(THIS_MONTH)

  /** A line above the action button for a few seconds, with one thing to do about it. */
  const [said, setSaid] = useState<{ text: string; label: string; act: () => void; leadsTo?: Place; untilSheet?: true } | null>(null)
  useEffect(() => {
    if (!said) return
    const timer = window.setTimeout(() => setSaid(null), UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [said])

  const [open, setOpen] = useState(false)
  // What the sheet holds. Kept while it slides away, and numbered so every opening starts fresh.
  const [shown, setShown] = useState<{ number: number; what: Shown }>({ number: 0, what: { sheet: 'places' } })
  const show = useCallback((what: Shown) => {
    setShown(({ number }) => ({ number: number + 1, what }))
    setOpen(true)
    // What was moved or eaten may be changed in there, and then that can't be taken back on its own.
    setSaid((said) => (said?.untilSheet ? null : said))
  }, [])
  const { number, what } = shown
  const close = useCallback(() => setOpen(false), [])

  const remove = (op: Op, name: string) => {
    close()
    void store
      .change(op, name, UNDO_MS)
      .then((key) => setSaid({ text: `Deleted ${name}.`, label: 'Undo', act: () => void store.drop(key) }))
  }

  /** To the page with the note and the step, from where it can be stopped. On a PC that is the task's page. */
  const leaveVoyage = useCallback(() => {
    if (spot.place !== 'task') return
    if (arrived) forgetRounds()
    go({ ...spot, part: arrived || wide ? 'sessions' : 'now' })
  }, [spot, arrived, wide, go])

  useBack(
    useCallback(() => {
      if (open) close()
      else if (part === 'voyage') leaveVoyage()
      else if (part === 'now' && spot.place === 'task') go({ ...spot, part: 'sessions' })
      else if (subtask && spot.place === 'task') go({ place: 'task', id: spot.id, part: 'subtasks' })
      else if (place === 'day') go({ place: 'food' })
      else if (place !== 'today') go({ place: task || place === 'agents' || place === 'lock' ? from : 'today' })
      else return false
      return true
    }, [open, place, part, spot, task, subtask, from, close, go, leaveVoyage]),
  )

  const next = useMemo(() => habitsFor(street.habits, today).find(({ days }) => !days.includes(today)), [street.habits, today])
  /** A new meal is one of today's, so that is what Food shows then. */
  const logOne = () => {
    setFoodShows('today')
    show({ sheet: 'new-meal' })
  }
  const newSession = (of: Task) => show({ sheet: 'new-session', task: of, subtask: subtask?.id ?? null })
  const logSession = (of: Task) => show({ sheet: 'session', task: of, subtask: subtask?.id })
  const newNote = (of: Task) => show({ sheet: 'note', task: of, subtask: subtask?.id })
  const discard = (session: Whole) => {
    goTo(session.task_id, 'sessions', subtask)
    remove({ do: 'delete-session', id: session.id }, 'the session')
  }
  const capture = () => show({ sheet: 'capture' })
  const newEvent = (day: Day, from?: string) => show({ sheet: 'event', day, from, anyKind: true })
  const editEvent = (event: CalendarEvent, day: Day) => show({ sheet: event.kind ?? 'event', event, day })
  const openEvent = (event: CalendarEvent, day: Day) => (event.notes ? show({ sheet: 'look', event, day }) : editEvent(event, day))
  const asKind: AsKind = (kind, title, day, from) => {
    if (kind === 'birthday') return show({ sheet: kind, title, day, anyKind: true })
    if (kind === 'event' || kind === 'reminder' || kind === 'activity') return show({ sheet: kind, title, day, from, anyKind: true })
    const evening = from && isNight(from) ? addDays(day, -1) : day
    if (kind === 'task') show({ sheet: 'task', subject: title, due: evening, from, anyKind: true })
    else show({ sheet: 'plan', text: title, day: evening, at: from, anyKind: true })
  }
  const planOpens = {
    onPlan: (plan: PlannedMeal) => show({ sheet: 'plan', plan }),
    onEaten: (plan: PlannedMeal) => {
      const takeBack = eatPlan(plan, today)
      setSaid({ text: `Eaten: ${firstWords(plan.text)}.`, label: 'Undo', act: takeBack, untilSheet: true })
    },
  }
  /** What is new in the calendar is shown where it landed, or how to get there is said. */
  const showAdded = (on: Day) => {
    const look = () => setCalendarShows(({ view }) => ({ view, day: on === today ? null : on }))
    if (place === 'calendar') return look()
    const act = () => {
      go({ place: 'calendar' })
      look()
    }
    setSaid({ text: `In the calendar, ${on === today ? 'today' : dateName(on)}.`, label: 'Open', act, leadsTo: 'calendar' })
  }
  const move = (held: Held, to: Spot) => {
    const one = heldOne(street, held)
    const op = moveOp(street, held, to, today, crypto.randomUUID())
    if (!one || !op) return
    const on = landsOn(held, to)
    // The day first: a long name is cut off at the end.
    const text = `Moved to ${on === today ? 'today' : dateName(on)}, ${clockAt(to.from)}: ${firstWords(one.title)}.`
    void store
      .change(op, one.title, UNDO_MS)
      .then((key) => setSaid({ text, label: 'Undo', act: () => void store.drop(key), untilSheet: true }))
  }
  /** The timer of the page that is open: on a step's page only its own. */
  const timer = running && (!subtask || running.session.subtask_id === subtask.id) ? running : undefined
  const startOrStop = (of: Task) => {
    if (!timer) return newSession(of)
    stopTimer()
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
    // From a notification that a round or a break is over.
    const at = first === 'voyage' && (work?.task_id ?? view.pomodoro?.task_id)
    if (at) return goTo(at, 'voyage')
    // From a reminder: the day of its event.
    if (first === 'calendar' && about && isDay(about)) {
      go({ place: 'calendar' })
      return setCalendarShows({ view: 'month', day: about === today ? null : about })
    }
    const tapped = first === 'task' && street.tasks.find(({ id }) => id === about)
    if (tapped) openTask(tapped)
    else go({ place: first === 'habits' ? 'habits' : 'today' })
  })
  useNoStrayDrops()
  useKeys(
    { onCapture: capture, onPlace: (to) => go({ place: to }), onSpace: task && part !== 'voyage' ? () => startOrStop(task) : undefined },
    open,
  )

  const action = actionButton()
  function actionButton() {
    if (part === 'voyage') return null // it has the whole screen
    // On a PC the pages have their own boxes and buttons, and this is always the same one.
    if (wide) {
      const isThere = place === 'today' || place === 'tasks' || place === 'habits'
      return isThere ? { of: 'home' as const, label: 'Capture', icon: 'add' as const, onTap: capture } : null
    }
    if (task && part === 'now') return null // the Stop bar is there instead
    if (place === 'agents' || place === 'lock') return null // the rows have their own buttons
    if (place === 'day') return null // a new meal would be one of today's
    if (task && part === 'subtasks' && !subtask) {
      const onTap = () => show({ sheet: 'new-subtasks', task })
      return { of: 'tasks' as const, label: 'New subtasks', icon: 'add' as const, tag: 'New subtasks', onTap }
    }
    if (task && part === 'notes') {
      const onTap = () => newNote(task)
      return { of: 'tasks' as const, label: 'New note', icon: 'write' as const, tag: 'New note', onTap }
    }
    if (task && timer) {
      const tag = <WorkTime work={timer} />
      const onTap = () => goTo(task.id, 'voyage', subtask)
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
    if (place === 'calendar') {
      const onTap = () => newEvent(calendarShows.day ?? today)
      return { of: 'calendar' as const, label: 'New event', icon: 'add' as const, onTap }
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

  const openSession = (session: Whole) => {
    if (!task) return
    if (session.id === running?.session.id) goTo(task.id, wide ? 'voyage' : 'now', subtask)
    else show({ sheet: 'session', task, session })
  }

  const here = place === 'task' ? 'tasks' : place === 'agents' || place === 'lock' ? 'settings' : place === 'day' ? 'food' : place
  const places = wide && <Places here={here} exact={here === place} onGo={(to) => go({ place: to })} />
  return (
    <TopRight value={places}>
      <div inert={open}>
        {task && part === 'voyage' ? (
          <FocusPage
            view={view}
            task={task}
            pomodoro={arrived ?? running?.pomodoro ?? null}
            onBack={leaveVoyage}
            onOver={() => {
              if (arrived) forgetRounds()
              goTo(task.id, 'sessions', subtask)
            }}
          />
        ) : task && running && part === 'now' && !wide ? (
          <SessionPage
            key={running.session.id}
            view={view}
            task={task}
            work={running}
            today={today}
            onBack={() => goTo(task.id, 'sessions', subtask)}
            onDiscard={() => discard(running.session)}
            onShow={() => goTo(task.id, 'voyage', subtask)}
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
            onLogSession={() => logSession(task)}
            onNewNote={() => newNote(task)}
            onDiscard={discard}
            onShow={() => goTo(task.id, 'voyage', subtask)}
          />
        ) : task ? (
          <TaskPage
            key={task.id}
            view={view}
            task={task}
            today={today}
            tab={part === 'now' || part === 'voyage' ? 'sessions' : part}
            onTab={(tab) => goTo(task.id, tab)}
            onBack={() => go({ place: from })}
            backTo={NAMES[from]}
            onEdit={() => show({ sheet: 'task', task })}
            onNewSubtasks={() => show({ sheet: 'new-subtasks', task })}
            onSubtask={(step) => goTo(task.id, 'sessions', step)}
            onSession={openSession}
            onNote={(note) => show({ sheet: 'note', note, task })}
            onNewSession={() => newSession(task)}
            onLogSession={() => logSession(task)}
            onNewNote={() => newNote(task)}
            onDiscard={discard}
            onShow={() => goTo(task.id, 'voyage')}
          />
        ) : day ? (
          <FoodDayPage
            key={day}
            view={view}
            day={day}
            today={today}
            onBack={() => go({ place: 'food' })}
            onMeal={(meal) => show({ sheet: 'meal', meal })}
          />
        ) : place === 'food' ? (
          <Food
            view={view}
            today={today}
            shows={foodShows}
            onShow={setFoodShows}
            onNew={() => show({ sheet: 'new-meal' })}
            onMeal={(meal) => show({ sheet: 'meal', meal })}
            onDay={(past) => go({ place: 'day', day: past })}
            onNewPlan={() => show({ sheet: 'plan' })}
            {...planOpens}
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
        ) : place === 'calendar' ? (
          <Calendar
            view={view}
            today={today}
            shows={calendarShows}
            onShow={setCalendarShows}
            onNew={newEvent}
            onMove={move}
            onEvent={openEvent}
            onActivity={(activity) => show({ sheet: 'activity', activity })}
            onTask={openTask}
            onMeal={(meal) => show({ sheet: 'meal', meal })}
            {...planOpens}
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
            onLock={() => go({ place: 'lock' })}
          />
        ) : place === 'lock' ? (
          <ClosedApps onBack={() => go({ place: from })} backTo={NAMES[from]} />
        ) : place === 'agents' ? (
          <Agents view={view} today={today} onBack={() => go({ place: from })} backTo={NAMES[from]} />
        ) : (
          <Today
            view={view}
            today={today}
            onTask={openTask}
            onEvent={openEvent}
            onAddTomorrow={() => show({ sheet: 'task', due: addDays(today, 1) })}
            onNewHabit={() => show({ sheet: 'habit' })}
            onTasks={() => go({ place: 'tasks' })}
            onHabits={() => go({ place: 'habits' })}
            onFood={() => go({ place: 'food' })}
            onNewMeal={() => show({ sheet: 'new-meal' })}
            {...planOpens}
            onNotes={() => go({ place: 'notes' })}
            onNewQuote={() => {
              go({ place: 'settings' })
              show({ sheet: 'quote' })
            }}
            onAgents={() => go({ place: 'agents' })}
            onLock={() => go({ place: 'lock' })}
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
            here={place === 'task' || place === 'agents' || place === 'lock' || place === 'day' ? undefined : place}
            lines={{
              today: doneLine(tasksToday(street, today)) || 'No tasks today',
              calendar: eventsLine(street, today),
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
            onEvent={(title) => show({ sheet: 'event', title })}
            onReminder={(title) => show({ sheet: 'reminder', title })}
            onActivity={(title) => show({ sheet: 'activity', title })}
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
        {what.sheet === 'end-day' && <EndDaySheet key={number} view={view} day={what.day} onClose={close} />}
        {what.sheet === 'task' && (
          <TaskSheet
            key={number}
            today={today}
            habits={street.habits}
            task={what.task}
            subject={what.subject}
            due={what.due}
            from={what.from}
            onKind={what.anyKind ? asKind : undefined}
            onClose={close}
            onDelete={({ id, subject }) => {
              if (task) go({ place: from })
              remove({ do: 'delete-task', id }, subject)
            }}
          />
        )}
        {what.sheet === 'look' && (
          <EventLook
            key={number}
            event={what.event}
            day={what.day}
            onEdit={() => editEvent(what.event, what.day)}
            onClose={close}
          />
        )}
        {what.sheet === 'birthday' && (
          <BirthdaySheet
            key={number}
            today={today}
            event={what.event}
            title={what.title}
            day={what.day}
            onKind={what.anyKind ? asKind : undefined}
            onAdded={showAdded}
            onClose={close}
            onDelete={remove}
          />
        )}
        {(what.sheet === 'event' || what.sheet === 'reminder') && (
          <EventSheet
            key={number}
            kind={what.sheet}
            today={today}
            events={street.events}
            event={what.event}
            title={what.title}
            day={what.day}
            from={what.from}
            onKind={what.anyKind ? asKind : undefined}
            onAdded={showAdded}
            onClose={close}
            onDelete={remove}
          />
        )}
        {what.sheet === 'activity' && (
          <ActivitySheet
            key={number}
            today={today}
            activities={street.activities}
            habits={street.habits}
            activity={what.activity}
            title={what.title}
            day={what.day}
            from={what.from}
            onKind={what.anyKind ? asKind : undefined}
            onAdded={showAdded}
            onClose={close}
            onDelete={({ id, title }) => remove({ do: 'delete-activity', id }, title)}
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
        {what.sheet === 'new-session' && (
          <NewSessionSheet
            key={number}
            task={what.task}
            subtasks={subtasksOf(street, what.task.id)}
            subtask={what.subtask}
            onClose={close}
            onStart={(plan, step) => {
              if (plan) void Focus.ask()
              startTimer(what.task, today, step, plan)
              close()
              goTo(what.task.id, 'voyage', subtask)
            }}
          />
        )}
        {what.sheet === 'session' && (
          <SessionSheet
            key={number}
            street={street}
            task={what.task}
            session={what.session}
            subtask={what.subtask}
            today={today}
            onClose={close}
            onDelete={({ id }) => remove({ do: 'delete-session', id }, 'the session')}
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
        {what.sheet === 'plan' && (
          <PlanSheet
            key={number}
            today={today}
            plan={what.plan}
            text={what.text}
            day={what.day}
            at={what.at}
            onKind={what.anyKind ? asKind : undefined}
            onAdded={(on) => place !== 'food' && showAdded(on)}
            onEaten={planOpens.onEaten}
            onClose={close}
            onDelete={({ id, text }) => remove({ do: 'delete-plan', id }, firstWords(text))}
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
