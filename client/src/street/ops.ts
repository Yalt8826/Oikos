import { dayOf, type Day, type DayEnd } from './days'
import { changeDays, type DaysChange } from './series'

export type Task = {
  id: string
  subject: string
  /** One-time: the day it is due. Repeating: the first day it can fall on. */
  due: Day
  /** Weekdays as digits, Monday 0; null for a one-time task. */
  repeat_days: string | null
  /** '17:00', when it is meant to be done on its day; null: at any time. Missing from a copy kept before there were any. */
  starts_at?: string | null
  ends_at?: string | null
  actor: string
}
/** A step of a task. Its tick stays when the task repeats: it tracks the work, not the day. */
export type Subtask = {
  id: string
  task_id: string
  name: string
  /** The day it was ticked; null while it is open. */
  done_on: Day | null
  actor: string
}
export type Habit = {
  id: string
  name: string
  per_week: number
  /** The weekdays it is planned for, Monday 0: '024' makes three a week. Null: any days. Missing from a copy kept before there were any. */
  repeat_days?: string | null
  /** The repeating task it follows, if any. */
  task_id: string | null
  position: number
  actor: string
  days: readonly Day[]
}
/**
 * One stretch of work on a task: a session, or one round of it. Times are UTC, as 'YYYY-MM-DDTHH:MM:SSZ'. The rounds
 * of a pomodoro are one session, put together by joined() in sessions.ts.
 */
export type Session = {
  id: string
  task_id: string
  /** The step it was for; null for the task as a whole. */
  subtask_id: string | null
  /** For a round after the first: that one. The note is there, and the step is the same on all. Missing from a copy kept before there were any. */
  first_id?: string | null
  /** Null for one that runs until it is stopped. Missing from a copy kept before it was known: see isPomodoro(). */
  kind?: 'pomodoro' | null
  /** The day it was started on. */
  day: Day
  started_at: string
  /** Null while the timer runs. Only one runs at a time. */
  ended_at: string | null
  note: string
  actor: string
}
/** Written on a task outside a session, or added to one by an agent. */
export type Note = {
  id: string
  task_id: string
  subtask_id: string | null
  /** The session it belongs to, by its first round. Missing from a copy kept before there were any. */
  session_id?: string | null
  text: string
  written_at: string
  actor: string
}
/** In the notebook: it belongs to no task. */
export type Page = {
  id: string
  text: string
  written_at: string
  actor: string
  /** Missing from a copy kept before there were any. */
  tags?: readonly string[]
  photo?: boolean
}
export type Meal = {
  id: string
  day: Day
  eaten_at: string
  text: string
  photo: boolean
  /** Null while it waits for an estimate. The other numbers may stay unknown. */
  kcal: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
  /** What the estimate assumed. */
  basis: string
  /** An agent, or 'human' when typed in. */
  counted_by: string | null
  asked_at: string
  actor: string
}
/** To be eaten on some day. Once it is, it becomes a meal with the same id. */
export type PlannedMeal = {
  id: string
  day: Day
  /** '13:00'; null when only the day is known. Before 04:00 it is late that night. */
  at: string | null
  text: string
  actor: string
}
/** What was eaten on one day. A sum is null when nothing is known of it. */
export type FoodDay = {
  day: Day
  meals: number
  waiting: number
  kcal: number | null
  protein: number | null
  carbs: number | null
}
export type Quote = {
  id: string
  text: string
  /** Who said it; may be empty. */
  author: string
  /** The day it was added. */
  day: Day
}

/** A birthday is whole days by year. A reminder ends when it starts, and rings then. docs/adr/015 */
export type EventKind = 'event' | 'birthday' | 'reminder'
/** What takes place at a time. Its days and hours are those on the wall, not moments. */
export type CalendarEvent = {
  id: string
  /** Missing from a copy kept before there were others, as are born and notes. */
  kind?: EventKind
  /** Of a birthday: whose it is. */
  title: string
  /** Repeating: the first day it can fall on. */
  day: Day
  /** The same day, unless it lasts for several whole ones. */
  last_day: Day
  /** '10:00'; null for the whole day. */
  starts_at: string | null
  /** Before starts_at: the next morning. */
  ends_at: string | null
  /** Weekdays as digits, Monday 0; 'month' or 'year' for the date of the first day; null for once. */
  repeat_days: string | null
  /** The last day it can fall on; null while it goes on. */
  until: Day | null
  /** The days a series is left out on, with a space between. Missing from a copy kept before there were any. */
  skip?: string | null
  place: string
  /** What it belongs to, in a word: 'College'. */
  label: string
  /** Minutes before it starts, whole days counting from 09:00. Missing from a copy kept before there were any. */
  remind?: number | null
  /** The year, for a birthday where it is known. */
  born?: number | null
  /** With links in it. */
  notes?: string
  actor: string
}

export type ActivityKind = 'watched' | 'played' | 'trained' | 'other'
/** What was done for its own sake, written down afterwards. Its day and hours are those on the wall, like an event's. */
export type Activity = {
  id: string
  kind: ActivityKind
  title: string
  /** The one it began on. */
  day: Day
  /** '20:00'; null when only the day is known. */
  starts_at: string | null
  /** Before starts_at: the next morning. */
  ends_at: string | null
  place: string
  /** The one it ticks. */
  habit_id: string | null
  actor: string
}

/** Something an agent did, in the server's words. Kept two weeks. */
export type Change = {
  id: string
  at: string
  actor: string
  what: string
  /** Who took it back, if anyone did. */
  undone_by: string | null
  /** An estimate that was waited for: listed, not announced. */
  routine: boolean
}

/** The data as /api/state gives it. */
export type Street = {
  tasks: readonly Task[]
  /** The steps of tasks, in the order they were written. */
  subtasks: readonly Subtask[]
  done: readonly { task_id: string; day: Day }[]
  habits: readonly Habit[]
  /** Where the next habit is built; places are never reused. */
  next_position: number
  sessions: readonly Session[]
  /** Those written on tasks. */
  notes: readonly Note[]
  /** Those that belong to no task, the oldest first. */
  notebook: readonly Page[]
  /** Of the last two weeks, and any older one that still waits. */
  meals: readonly Meal[]
  /** From today on. */
  planned_meals: readonly PlannedMeal[]
  /** The days before those, added up by the server. The newest first. */
  food_days: readonly FoodDay[]
  quotes: readonly Quote[]
  /** What agents did, the newest first. */
  changes: readonly Change[]
  /** The days that were ended by hand after midnight, the oldest first. */
  day_ends: readonly DayEnd[]
  /** All of them, those over long ago too. */
  events: readonly CalendarEvent[]
  /** The same. */
  activities: readonly Activity[]
}

export type TaskChange = Partial<Pick<Task, 'subject' | 'due' | 'repeat_days' | 'starts_at' | 'ends_at'>>
export type HabitChange = Partial<Pick<Habit, 'name' | 'per_week' | 'repeat_days' | 'task_id'>>
export type PlanChange = Partial<Omit<PlannedMeal, 'id' | 'actor'>>
export type PageChange = Partial<Pick<Page, 'text' | 'tags'>>
export type EventValues = Omit<CalendarEvent, 'id' | 'actor' | 'skip'>
/** What an event is, it stays. */
export type EventChange = Partial<Omit<EventValues, 'kind'>>
export type ActivityValues = Omit<Activity, 'id' | 'actor'>
export type SessionChange = Partial<Omit<Session, 'id' | 'task_id' | 'actor'>>

/** Everything the app can change. Each one is safe to send twice. */
type Started = Pick<Session, 'id' | 'task_id' | 'subtask_id' | 'first_id' | 'kind' | 'day' | 'started_at'>

export type Op =
  | { do: 'add-task'; task: Omit<Task, 'actor'> }
  | { do: 'edit-task'; id: string; change: TaskChange }
  | { do: 'delete-task'; id: string }
  | { do: 'tick-task'; id: string; day: Day; on: boolean }
  | { do: 'add-habit'; habit: Pick<Habit, 'id' | 'name' | 'per_week' | 'repeat_days' | 'task_id'> }
  | { do: 'edit-habit'; id: string; change: HabitChange }
  | { do: 'delete-habit'; id: string }
  | { do: 'tick-habit'; id: string; day: Day; on: boolean }
  | { do: 'add-subtask'; subtask: Pick<Subtask, 'id' | 'task_id' | 'name'> }
  | { do: 'edit-subtask'; id: string; name: string }
  /** Day: when it was done; null takes the tick away. */
  | { do: 'tick-subtask'; id: string; day: Day | null }
  | { do: 'delete-subtask'; id: string }
  | { do: 'start-session'; session: Started }
  /** Work that was not timed. The timer runs on. */
  | { do: 'add-session'; session: Omit<Session, 'actor'> }
  | { do: 'edit-session'; id: string; change: SessionChange }
  /** The first round takes the others along. */
  | { do: 'delete-session'; id: string }
  | { do: 'add-note'; note: Omit<Note, 'actor'> }
  | { do: 'edit-note'; id: string; text: string; subtask_id?: string | null }
  | { do: 'delete-note'; id: string }
  /** The photo is a JPEG as base64, and goes to the server only. Meals do the same. */
  | { do: 'add-page'; page: Pick<Page, 'id' | 'text' | 'written_at' | 'tags'>; photo?: string }
  | ({ do: 'edit-page'; id: string; photo?: string } & PageChange)
  | { do: 'delete-page'; id: string }
  | { do: 'add-meal'; meal: Pick<Meal, 'id' | 'day' | 'eaten_at' | 'text'>; photo?: string }
  /** At: other words ask for another estimate, which then has its own two hours. */
  | { do: 'edit-meal'; id: string; text: string; at: string }
  | { do: 'count-meal'; id: string; count: Pick<Meal, 'kcal' | 'protein' | 'carbs' | 'fat'> }
  | { do: 'ask-meal'; id: string; at: string }
  | { do: 'delete-meal'; id: string }
  | { do: 'plan-meal'; plan: Omit<PlannedMeal, 'actor'> }
  | { do: 'edit-plan'; id: string; change: PlanChange }
  | { do: 'delete-plan'; id: string }
  /** Day and at: when it was eaten, which may be another day than it was planned for. */
  | { do: 'eat-plan'; id: string; day: Day; at: string }
  | { do: 'add-quote'; quote: Quote }
  | { do: 'edit-quote'; id: string; change: Partial<Pick<Quote, 'text' | 'author'>> }
  | { do: 'delete-quote'; id: string }
  | { do: 'add-event'; event: { id: string } & EventValues }
  | { do: 'edit-event'; id: string; change: EventChange }
  | { do: 'delete-event'; id: string }
  /** To some days of a series. */
  | ({ do: 'change-days' } & DaysChange)
  | { do: 'add-activity'; activity: { id: string } & ActivityValues }
  | { do: 'edit-activity'; id: string; change: Partial<ActivityValues> }
  | { do: 'delete-activity'; id: string }
  /** Never taken back. */
  | { do: 'end-day'; day: Day; at: string }

export const EMPTY: Street = {
  tasks: [],
  subtasks: [],
  done: [],
  habits: [],
  next_position: 0,
  sessions: [],
  notes: [],
  notebook: [],
  meals: [],
  planned_meals: [],
  food_days: [],
  quotes: [],
  changes: [],
  day_ends: [],
  events: [],
  activities: [],
}

export function request(op: Op): { method: string; path: string; body?: unknown } {
  switch (op.do) {
    case 'add-task':
      return { method: 'POST', path: '/tasks', body: op.task }
    case 'edit-task':
      return { method: 'PATCH', path: `/tasks/${op.id}`, body: op.change }
    case 'delete-task':
      return { method: 'DELETE', path: `/tasks/${op.id}` }
    case 'tick-task':
      return { method: op.on ? 'PUT' : 'DELETE', path: `/tasks/${op.id}/done/${op.day}` }
    case 'add-habit':
      return { method: 'POST', path: '/habits', body: op.habit }
    case 'edit-habit':
      return { method: 'PATCH', path: `/habits/${op.id}`, body: op.change }
    case 'delete-habit':
      return { method: 'DELETE', path: `/habits/${op.id}` }
    case 'tick-habit':
      return { method: op.on ? 'PUT' : 'DELETE', path: `/habits/${op.id}/ticks/${op.day}` }
    case 'add-subtask':
      return { method: 'POST', path: '/subtasks', body: op.subtask }
    case 'edit-subtask':
      return { method: 'PATCH', path: `/subtasks/${op.id}`, body: { name: op.name } }
    case 'tick-subtask':
      return { method: 'PATCH', path: `/subtasks/${op.id}`, body: { done_on: op.day } }
    case 'delete-subtask':
      return { method: 'DELETE', path: `/subtasks/${op.id}` }
    case 'start-session':
    case 'add-session':
      return { method: 'POST', path: '/sessions', body: op.session }
    case 'edit-session':
      return { method: 'PATCH', path: `/sessions/${op.id}`, body: op.change }
    case 'delete-session':
      return { method: 'DELETE', path: `/sessions/${op.id}` }
    case 'add-note':
      return { method: 'POST', path: '/task-notes', body: op.note }
    case 'edit-note':
      return { method: 'PATCH', path: `/task-notes/${op.id}`, body: noteChange(op) }
    case 'delete-note':
      return { method: 'DELETE', path: `/task-notes/${op.id}` }
    case 'add-page':
      return { method: 'POST', path: '/notes', body: { ...op.page, ...(op.photo ? { photo: op.photo } : {}) } }
    case 'edit-page':
      return { method: 'PATCH', path: `/notes/${op.id}`, body: { ...pageChange(op), ...(op.photo ? { photo: op.photo } : {}) } }
    case 'delete-page':
      return { method: 'DELETE', path: `/notes/${op.id}` }
    case 'add-meal':
      return { method: 'POST', path: '/meals', body: { ...op.meal, ...(op.photo ? { photo: op.photo } : {}) } }
    case 'edit-meal':
      return { method: 'PATCH', path: `/meals/${op.id}`, body: { text: op.text } }
    case 'count-meal':
      return { method: 'PUT', path: `/meals/${op.id}/count`, body: op.count }
    case 'ask-meal':
      return { method: 'POST', path: `/meals/${op.id}/ask` }
    case 'delete-meal':
      return { method: 'DELETE', path: `/meals/${op.id}` }
    case 'plan-meal':
      return { method: 'POST', path: '/planned-meals', body: op.plan }
    case 'edit-plan':
      return { method: 'PATCH', path: `/planned-meals/${op.id}`, body: op.change }
    case 'delete-plan':
      return { method: 'DELETE', path: `/planned-meals/${op.id}` }
    case 'eat-plan':
      return { method: 'PUT', path: `/planned-meals/${op.id}/eaten`, body: { day: op.day, eaten_at: op.at } }
    case 'add-quote':
      return { method: 'POST', path: '/quotes', body: op.quote }
    case 'edit-quote':
      return { method: 'PATCH', path: `/quotes/${op.id}`, body: op.change }
    case 'delete-quote':
      return { method: 'DELETE', path: `/quotes/${op.id}` }
    case 'add-event':
      return { method: 'POST', path: '/events', body: op.event }
    case 'edit-event':
      return { method: 'PATCH', path: `/events/${op.id}`, body: op.change }
    case 'delete-event':
      return { method: 'DELETE', path: `/events/${op.id}` }
    case 'change-days':
      return { method: 'POST', path: `/events/${op.id}/days/${op.day}`, body: { later: op.later, instead: op.instead } }
    case 'add-activity':
      return { method: 'POST', path: '/activities', body: op.activity }
    case 'edit-activity':
      return { method: 'PATCH', path: `/activities/${op.id}`, body: op.change }
    case 'delete-activity':
      return { method: 'DELETE', path: `/activities/${op.id}` }
    case 'end-day':
      return { method: 'PUT', path: `/days/${op.day}/end`, body: { ended_at: op.at } }
  }
}

/**
 * What the street looks like after a change, worked out here so it shows at once and without a
 * connection. Mirrors street.py, sessions.py and meals.py on the server, whose own answer replaces it later.
 */
export function apply(street: Street, op: Op): Street {
  switch (op.do) {
    case 'add-task':
      if (street.tasks.some(({ id }) => id === op.task.id)) return street
      return { ...street, tasks: [...street.tasks, { ...op.task, actor: 'human' }] }
    case 'edit-task': {
      const tasks = street.tasks.map((task) => (task.id === op.id ? { ...task, ...op.change } : task))
      const once = tasks.some(({ id, repeat_days }) => id === op.id && repeat_days === null)
      return { ...street, tasks, habits: once ? unlink(street.habits, op.id) : street.habits }
    }
    case 'delete-task':
      return {
        ...street,
        tasks: street.tasks.filter(({ id }) => id !== op.id),
        subtasks: street.subtasks.filter(({ task_id }) => task_id !== op.id),
        done: street.done.filter(({ task_id }) => task_id !== op.id),
        sessions: street.sessions.filter(({ task_id }) => task_id !== op.id),
        notes: street.notes.filter(({ task_id }) => task_id !== op.id),
        habits: unlink(street.habits, op.id),
      }
    case 'tick-task':
      return tickTask(street, op.id, op.day, op.on)
    case 'add-habit': {
      if (street.habits.some(({ id }) => id === op.habit.id)) return street
      const position = street.next_position
      const habit: Habit = { ...op.habit, position, actor: 'human', days: [] }
      const habits = [...street.habits, tickPastDays(street, habit)]
      return { ...street, habits, next_position: position + 1 }
    }
    case 'edit-habit':
      return {
        ...street,
        habits: street.habits.map((habit) =>
          // A task has days of its own.
          habit.id === op.id ? tickPastDays(street, { ...habit, ...op.change, ...(op.change.task_id ? { repeat_days: null } : {}) }) : habit,
        ),
      }
    case 'delete-habit':
      return { ...street, habits: street.habits.filter(({ id }) => id !== op.id) }
    case 'tick-habit':
      return tickHabit(street, op.id, op.day, op.on)
    case 'add-subtask':
      if (street.subtasks.some(({ id }) => id === op.subtask.id)) return street
      return { ...street, subtasks: [...street.subtasks, { ...op.subtask, done_on: null, actor: 'human' }] }
    case 'edit-subtask':
      return { ...street, subtasks: changed(street.subtasks, op.id, { name: op.name }) }
    case 'tick-subtask':
      return { ...street, subtasks: changed(street.subtasks, op.id, { done_on: op.day }) }
    case 'delete-subtask':
      return { ...street, subtasks: without(street.subtasks, op.id) }
    case 'start-session':
      return startSession(street, op.session)
    case 'add-session':
      if (street.sessions.some(({ id }) => id === op.session.id)) return street
      return { ...street, sessions: [...street.sessions, { ...op.session, actor: 'human' }] }
    case 'edit-session':
      return editSession(street, op.id, op.change)
    case 'delete-session':
      return { ...street, sessions: street.sessions.filter(({ id, first_id }) => id !== op.id && first_id !== op.id) }
    case 'add-note':
      if (street.notes.some(({ id }) => id === op.note.id)) return street
      return { ...street, notes: [...street.notes, { ...op.note, actor: 'human' }] }
    case 'edit-note':
      return { ...street, notes: changed(street.notes, op.id, noteChange(op)) }
    case 'delete-note':
      return { ...street, notes: without(street.notes, op.id) }
    case 'add-page':
      if (street.notebook.some(({ id }) => id === op.page.id)) return street
      return { ...street, notebook: [...street.notebook, { ...op.page, photo: op.photo !== undefined, actor: 'human' }] }
    case 'edit-page':
      return { ...street, notebook: changed(street.notebook, op.id, { ...pageChange(op), ...(op.photo ? { photo: true } : {}) }) }
    case 'delete-page':
      return { ...street, notebook: without(street.notebook, op.id) }
    case 'add-meal': {
      if (street.meals.some(({ id }) => id === op.meal.id)) return street
      const asked = { photo: op.photo !== undefined, asked_at: op.meal.eaten_at, actor: 'human' }
      return { ...street, meals: [...street.meals, { ...op.meal, ...UNCOUNTED, ...asked }] }
    }
    case 'edit-meal':
      return {
        ...street,
        meals: street.meals.map((meal) => {
          if (meal.id !== op.id || meal.text === op.text) return meal
          return { ...meal, ...(meal.counted_by === 'human' ? {} : { ...UNCOUNTED, asked_at: op.at }), text: op.text }
        }),
      }
    case 'count-meal':
      return { ...street, meals: changed(street.meals, op.id, { ...op.count, basis: '', counted_by: 'human' }) }
    case 'ask-meal':
      return { ...street, meals: changed(street.meals, op.id, { ...UNCOUNTED, asked_at: op.at }) }
    case 'delete-meal':
      return { ...street, meals: without(street.meals, op.id) }
    case 'plan-meal':
      if (street.planned_meals.some(({ id }) => id === op.plan.id)) return street
      return { ...street, planned_meals: [...street.planned_meals, { ...op.plan, actor: 'human' }] }
    case 'edit-plan':
      return { ...street, planned_meals: changed(street.planned_meals, op.id, op.change) }
    case 'delete-plan':
      return { ...street, planned_meals: without(street.planned_meals, op.id) }
    case 'eat-plan': {
      const plan = street.planned_meals.find(({ id }) => id === op.id)
      if (!plan) return street
      const meal = { id: plan.id, day: op.day, eaten_at: op.at, text: plan.text, ...UNCOUNTED, photo: false, asked_at: op.at, actor: 'human' }
      return { ...street, planned_meals: without(street.planned_meals, op.id), meals: [...street.meals, meal] }
    }
    case 'add-quote':
      if (street.quotes.some(({ id }) => id === op.quote.id)) return street
      return { ...street, quotes: [...street.quotes, op.quote] }
    case 'edit-quote':
      return { ...street, quotes: changed(street.quotes, op.id, op.change) }
    case 'delete-quote':
      return { ...street, quotes: without(street.quotes, op.id) }
    case 'add-event':
      if (street.events.some(({ id }) => id === op.event.id)) return street
      return { ...street, events: [...street.events, { ...op.event, actor: 'human' }] }
    case 'edit-event':
      // Once it no longer repeats there is nothing to leave out.
      return { ...street, events: changed(street.events, op.id, op.change.repeat_days === null ? { ...op.change, skip: null } : op.change) }
    case 'delete-event':
      return { ...street, events: without(street.events, op.id) }
    case 'change-days':
      return { ...street, events: changeDays(street.events, op) }
    case 'add-activity':
      if (street.activities.some(({ id }) => id === op.activity.id)) return street
      return withActivities(street, op.activity.id, [...street.activities, { ...op.activity, actor: 'human' }])
    case 'edit-activity':
      return withActivities(street, op.id, changed(street.activities, op.id, op.change))
    case 'delete-activity':
      return withActivities(street, op.id, without(street.activities, op.id))
    case 'end-day':
      if (street.day_ends.some(({ day }) => day === op.day)) return street
      return { ...street, day_ends: [...street.day_ends, { day: op.day, ended_at: op.at }] }
  }
}

const UNCOUNTED = { kcal: null, protein: null, carbs: null, fat: null, basis: '', counted_by: null }

const noteChange = ({ text, subtask_id }: { text: string; subtask_id?: string | null }) => ({
  text,
  ...(subtask_id === undefined ? {} : { subtask_id }),
})

const pageChange = ({ text, tags }: PageChange): PageChange => ({
  ...(text === undefined ? {} : { text }),
  ...(tags === undefined ? {} : { tags }),
})

const changed = <T extends { id: string }>(rows: readonly T[], id: string, change: Partial<NoInfer<T>>) =>
  rows.map((row) => (row.id === id ? { ...row, ...change } : row))
const without = <T extends { id: string }>(rows: readonly T[], id: string) => rows.filter((row) => row.id !== id)

/** Of two timers, the one that began first ends where the other begins. */
function startSession(street: Street, started: Started): Street {
  if (street.sessions.some(({ id }) => id === started.id)) return street
  const session: Session = { ...started, ended_at: null, note: '', actor: 'human' }
  const sessions = street.sessions.map((other) => {
    if (other.ended_at !== null) return other
    if (other.started_at <= session.started_at) return { ...other, ended_at: session.started_at }
    session.ended_at = other.started_at
    return other
  })
  return { ...street, sessions: [...sessions, session] }
}

/** The times are those of this round. The note and the step belong to the whole session, and its notes go with it. */
function editSession(street: Street, id: string, { note, subtask_id, ...times }: SessionChange): Street {
  const whole = (row: Session) => row.first_id ?? row.id
  const row = street.sessions.find((session) => session.id === id)
  if (!row) return street
  const rounds = street.sessions.filter((other) => whole(other) === whole(row))
  const first = rounds.find((round) => round.id === whole(row)) ?? rounds[0]
  const step = subtask_id === undefined ? {} : { subtask_id }
  return {
    ...street,
    sessions: street.sessions.map((session) => {
      if (!rounds.includes(session)) return session
      return { ...session, ...step, ...(session.id === id ? times : {}), ...(session === first && note !== undefined ? { note } : {}) }
    }),
    notes: subtask_id === undefined ? street.notes : street.notes.map((of) => (of.session_id === whole(row) ? { ...of, ...step } : of)),
  }
}

/** Ticks a task and the habit that follows it: there is only one tick. */
function tickTask(street: Street, taskId: string, day: Day, on: boolean): Street {
  const task = street.tasks.find(({ id }) => id === taskId)
  if (!task) return street
  const others = street.done.filter((done) => done.task_id !== taskId || done.day !== day)
  if (on && task.repeat_days === null && others.some((done) => done.task_id === taskId)) {
    return street // a one-time task is done once
  }
  return {
    ...street,
    done: on ? [...others, { task_id: taskId, day }] : others,
    habits: setLit(street.habits, (habit) => habit.task_id === taskId, day, on),
  }
}

function tickHabit(street: Street, habitId: string, day: Day, on: boolean): Street {
  const habit = street.habits.find(({ id }) => id === habitId)
  if (habit?.task_id) return tickTask(street, habit.task_id, day, on)
  return { ...street, habits: setLit(street.habits, ({ id }) => id === habitId, day, on) }
}

/** After one of them changed: its habit's tick goes along, unless another one counts for that day too. */
function withActivities(street: Street, id: string, activities: readonly Activity[]): Street {
  const ticks = (activity: Activity | undefined) =>
    activity?.habit_id ? { habit: activity.habit_id, day: habitDay(activity, street.day_ends) } : null
  const find = (all: readonly Activity[]) => ticks(all.find((activity) => activity.id === id))
  const [was, now] = [find(street.activities), find(activities)]
  const same = (one: typeof was, other: typeof was) => one?.habit === other?.habit && one?.day === other?.day
  let after: Street = { ...street, activities }
  if (same(was, now)) return after
  if (was && !activities.some((other) => same(was, ticks(other)))) after = tickHabit(after, was.habit, was.day, false)
  return now ? tickHabit(after, now.habit, now.day, true) : after
}

/** An activity goes by the calendar, a habit by the app's day: the gym at 00:30 counts for the evening before. */
const habitDay = ({ day, starts_at }: Activity, ends: readonly DayEnd[]): Day =>
  starts_at === null ? day : dayOf(new Date(`${day}T${starts_at}`), ends)

function setLit(
  habits: readonly Habit[],
  which: (habit: Habit) => boolean,
  day: Day,
  on: boolean,
): readonly Habit[] {
  return habits.map((habit) => {
    if (!which(habit) || habit.days.includes(day) === on) return habit
    const days = on ? [...habit.days, day].sort() : habit.days.filter((ticked) => ticked !== day)
    return { ...habit, days }
  })
}

function tickPastDays(street: Street, habit: Habit): Habit {
  if (!habit.task_id) return habit
  const past = street.done.filter(({ task_id }) => task_id === habit.task_id).map(({ day }) => day)
  return { ...habit, days: [...new Set([...habit.days, ...past])].sort() }
}

function unlink(habits: readonly Habit[], taskId: string): readonly Habit[] {
  return habits.map((habit) => (habit.task_id === taskId ? { ...habit, task_id: null } : habit))
}
