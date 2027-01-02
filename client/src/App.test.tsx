import 'fake-indexeddb/auto'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { PastDay } from './street/calendar'
import { apply, EMPTY, type Activity, type ActivityValues, type CalendarEvent, type EventValues, type Habit, type HabitChange, type Meal, type Op, type PageChange, type PlanChange, type PlannedMeal, type SessionChange, type Street, type TaskChange } from './street/ops'
import type { DaysChange } from './street/series'

const WEDNESDAY = '2026-12-23'
const READ = { id: 'task-read', subject: 'Read 30 pages', due: '2026-12-01', repeat_days: '0123456', actor: 'human' }
const LIVED_IN: Street = {
  tasks: [READ, { id: 'task-eggs', subject: 'Buy eggs', due: '2026-12-22', repeat_days: null, actor: 'human' }],
  subtasks: [],
  done: [],
  habits: [
    { id: 'habit-gym', name: 'Gym', per_week: 4, task_id: null, position: 0, actor: 'human', days: [] },
    { id: 'habit-read', name: 'Reading', per_week: 7, task_id: 'task-read', position: 1, actor: 'human', days: [] },
  ],
  next_position: 2,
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

let street: Street
/** Those the server only sends when their day is asked for. */
let older: Meal[]
let past: PastDay
let listened: number
let refuse = false
/** Whether the window has room for the wide layouts. */
let wide = false
let wrote: { method: string; path: string; body: unknown }[]

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** The browser's way in: a cookie that is already there. */
function answer(url: string, { method = 'GET', body }: RequestInit = {}) {
  const path = url.replace('/api', '')
  if (path === '/state') return json(street)
  if (path.startsWith('/past?')) return json(past)
  if (path.startsWith('/summary?day=')) return json({ meals: older.filter(({ day }) => day === path.slice(-10)) })
  wrote.push({ method, path, body: typeof body === 'string' ? JSON.parse(body) : undefined })
  if (refuse) return json({ detail: 'This task was deleted.' }, 404)
  const [, kind, id = '', , day = ''] = path.split('/')
  if (kind === 'changes') {
    const changes = street.changes.map((change) => (change.id === id ? { ...change, undone_by: 'human' } : change))
    street = { ...street, changes, tasks: street.tasks.filter((task) => task.id !== id) }
    return json({ id: 'the-undo' })
  }
  if (kind === 'days') {
    const { ended_at } = JSON.parse(String(body)) as { ended_at: string }
    street = apply(street, { do: 'end-day', day: id, at: ended_at })
  } else if (path.includes('/done/')) street = apply(street, { do: 'tick-task', id, day, on: method === 'PUT' })
  else if (path.includes('/days/') && kind === 'events') {
    street = apply(street, { do: 'change-days', id, day, ...(JSON.parse(String(body)) as Pick<DaysChange, 'later' | 'instead'>) })
  } else if (path.includes('/ticks/')) street = apply(street, { do: 'tick-habit', id, day, on: method === 'PUT' })
  else if (path.endsWith('/eaten')) {
    const { day, eaten_at } = JSON.parse(String(body)) as { day: string; eaten_at: string }
    street = apply(street, { do: 'eat-plan', id, day, at: eaten_at })
  } else if (path.endsWith('/ask')) street = apply(street, { do: 'ask-meal', id, at: new Date().toISOString() })
  else if (path.endsWith('/count')) {
    const count = JSON.parse(String(body)) as Pick<Meal, 'kcal' | 'protein' | 'carbs' | 'fat'>
    street = apply(street, { do: 'count-meal', id, count })
  } else if (method === 'POST') {
    const made = JSON.parse(String(body)) as { ended_at?: string }
    const ops: Record<string, unknown> = {
      tasks: { do: 'add-task', task: made },
      habits: { do: 'add-habit', habit: made },
      sessions: { do: made.ended_at ? 'add-session' : 'start-session', session: made },
      subtasks: { do: 'add-subtask', subtask: made },
      'task-notes': { do: 'add-note', note: made },
      quotes: { do: 'add-quote', quote: made },
      notes: { do: 'add-page', page: made },
      meals: { do: 'add-meal', meal: made },
      'planned-meals': { do: 'plan-meal', plan: made },
      events: { do: 'add-event', event: made },
      activities: { do: 'add-activity', activity: made },
    }
    street = apply(street, ops[kind ?? ''] as Op)
  } else if (kind === 'tasks' && method === 'PATCH') {
    street = apply(street, { do: 'edit-task', id, change: JSON.parse(String(body)) as TaskChange })
  } else if (kind === 'habits') {
    street = apply(street, { do: 'edit-habit', id, change: JSON.parse(String(body)) as HabitChange })
  } else if (kind === 'events') {
    if (method === 'DELETE') street = apply(street, { do: 'delete-event', id })
    else street = apply(street, { do: 'edit-event', id, change: JSON.parse(String(body)) as Partial<EventValues> })
  } else if (kind === 'activities') {
    if (method === 'DELETE') street = apply(street, { do: 'delete-activity', id })
    else street = apply(street, { do: 'edit-activity', id, change: JSON.parse(String(body)) as Partial<ActivityValues> })
  } else if (kind === 'notes' && method === 'PATCH') {
    street = apply(street, { do: 'edit-page', id, ...(JSON.parse(String(body)) as PageChange) })
  } else if (kind === 'planned-meals') {
    if (method === 'DELETE') street = apply(street, { do: 'delete-plan', id })
    else street = apply(street, { do: 'edit-plan', id, change: JSON.parse(String(body)) as PlanChange })
  } else if (kind === 'meals' && method === 'DELETE') {
    street = apply(street, { do: 'delete-meal', id })
  } else if (kind === 'meals' && method === 'PATCH') {
    const { text } = JSON.parse(String(body)) as { text: string }
    street = apply(street, { do: 'edit-meal', id, text, at: new Date().toISOString() })
  } else if (kind === 'subtasks' && method === 'PATCH') {
    const change = JSON.parse(String(body)) as { name?: string; done_on?: string | null }
    if (change.name) street = apply(street, { do: 'edit-subtask', id, name: change.name })
    if (change.done_on !== undefined) street = apply(street, { do: 'tick-subtask', id, day: change.done_on })
  } else if (path.startsWith('/sessions/') && method === 'PATCH') {
    street = apply(street, { do: 'edit-session', id, change: JSON.parse(String(body)) as SessionChange })
  } else if (path.startsWith('/sessions/')) {
    street = apply(street, { do: 'delete-session', id })
  }
  return json({})
}

/** The app starts afresh in every test, on a device that kept nothing. */
async function start(at = new Date(2026, 11, 23, 18, 10)) {
  vi.setSystemTime(at)
  vi.resetModules()
  const { App } = await import('./App')
  render(<App />)
}
/** What a PC was told to show, once it may. */
function notifications() {
  const shown: { title: string; body: string; onclick?: () => void }[] = []
  class Shown {
    static permission = 'granted'
    static requestPermission = () => Promise.resolve('granted')
    onclick?: () => void
    title: string
    body: string
    constructor(title: string, { body }: { body: string }) {
      this.title = title
      this.body = body
      shown.push(this)
    }
  }
  vi.stubGlobal('Notification', Shown)
  return shown
}
const button = (name: string | RegExp) => screen.findByRole('button', { name })
/** With what the sheet offers. */
async function begin() {
  fireEvent.click(await button(/^New session/))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'New session' })).getByRole('button', { name: 'Start' }))
}

beforeEach(async () => {
  street = LIVED_IN
  older = []
  past = { done: [], sessions: [] }
  refuse = false
  listened = 0
  wide = false
  wrote = []
  history.replaceState(null, '', '/')
  localStorage.clear()
  const { IDBFactory } = await import('fake-indexeddb')
  vi.stubGlobal('indexedDB', new IDBFactory())
  // Asked for news, the server says nothing until there is some.
  const silence = new Promise<Response>(() => undefined)
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
    url.includes('/changes/last') ? (listened++, silence) : Promise.resolve(answer(url, init)),
  )
  vi.stubGlobal('scrollTo', () => undefined)
  vi.stubGlobal('matchMedia', () => ({ matches: wide, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
  Object.defineProperty(navigator, 'storage', { configurable: true, value: { persist: () => Promise.resolve(true) } })
  // jsdom has no dialogs yet.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('ticking a task ticks its habit, in one request', async () => {
  await start()
  expect(await screen.findByText('0/2', { selector: '.of-tasks *' })).toBeTruthy()
  fireEvent.click(await button('Mark Read 30 pages done'))
  expect(screen.getByText('1/2', { selector: '.of-tasks *' })).toBeTruthy()
  expect(await button('Reading: 1 day running. Open Habits')).toBeTruthy()
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'PUT', path: `/tasks/task-read/done/${WEDNESDAY}` }]))
})

test('at 01:30 it is still the evening before', async () => {
  await start(new Date(2026, 11, 24, 1, 30))
  expect(await screen.findByRole('heading', { level: 1, name: 'Wednesday' })).toBeTruthy()
  fireEvent.click(await button('Mark Buy eggs done'))
  await waitFor(() => expect(wrote).toMatchObject([{ path: `/tasks/task-eggs/done/${WEDNESDAY}` }]))
})

test('after midnight the next day is started by hand, which stops the timer and is written down', async () => {
  const timer = { id: 'session-1', task_id: 'task-read', subtask_id: null, day: WEDNESDAY, note: '', actor: 'human' }
  street = { ...LIVED_IN, sessions: [{ ...timer, started_at: '2026-12-23T19:00:00Z', ended_at: null }] }
  await start(new Date(2026, 11, 24, 1, 25))
  fireEvent.click(await button('Start Thursday'))
  const sheet = within(screen.getByRole('dialog', { name: 'Start the next day' }))
  expect(sheet.getByText('The timer on Read 30 pages stops.')).toBeTruthy()
  expect(sheet.getByText('1 open task moves on to Thursday.')).toBeTruthy()
  expect(sheet.getByText('Not ticked for Wednesday: Read 30 pages, Gym. Tick them first if you did them.')).toBeTruthy()
  expect(wrote).toEqual([])
  fireEvent.click(sheet.getByRole('button', { name: 'Start Thursday' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Thursday' })).toBeTruthy()
  expect(screen.queryByText(/past midnight/)).toBeNull()
  await waitFor(() =>
    expect(wrote).toEqual([
      { method: 'PATCH', path: '/sessions/session-1', body: { ended_at: '2026-12-23T19:55:00Z' } },
      { method: 'PUT', path: `/days/${WEDNESDAY}/end`, body: { ended_at: '2026-12-23T19:55:00Z' } },
    ]),
  )
  fireEvent.click(await button('Mark Buy eggs done'))
  await waitFor(() => expect(wrote.at(-1)).toMatchObject({ path: '/tasks/task-eggs/done/2026-12-24' }))
})

test('before midnight, and once the day was ended elsewhere, there is nothing to start', async () => {
  street = { ...LIVED_IN, day_ends: [{ day: WEDNESDAY, ended_at: '2026-12-23T19:55:00Z' }] }
  await start(new Date(2026, 11, 23, 23, 59))
  expect(await button('Mark Buy eggs done')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^Start / })).toBeNull()
  cleanup()
  await start(new Date(2026, 11, 24, 1, 40))
  expect(await screen.findByRole('heading', { level: 1, name: 'Thursday' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^Start / })).toBeNull()
})

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } })

test('captured as a task: it goes on to its day, then is on the list at once', async () => {
  await start()
  fireEvent.click(await button(/^Capture\. Hold/))
  const capture = within(screen.getByRole('dialog', { name: 'Capture' }))
  expect(capture.getByRole<HTMLButtonElement>('button', { name: 'Task' }).disabled).toBe(true)
  type(capture.getByLabelText('What is it?'), '  Call the bank ')
  fireEvent.click(capture.getByRole('button', { name: 'Task' }))
  const sheet = within(screen.getByRole('dialog', { name: 'Task' }))
  expect(sheet.getByLabelText<HTMLInputElement>('What needs doing?').value).toBe('Call the bank')
  fireEvent.click(sheet.getByRole('button', { name: 'Add task' }))
  expect(await button('Mark Call the bank done')).toBeTruthy()
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ subject: 'Call the bank', due: WEDNESDAY, repeat_days: null }))
  fireEvent.click(await button(/^Capture\. Hold/))
  expect(capture.getByLabelText<HTMLTextAreaElement>('What is it?').value).toBe('')
})

test('captured as a note: kept from any screen, and one tap from being read', async () => {
  await start()
  fireEvent.keyDown(await button(/^Capture\. Hold/), { key: 'Enter', shiftKey: true })
  fireEvent.click(await button('Capture anything'))
  const capture = within(screen.getByRole('dialog', { name: 'Capture' }))
  type(capture.getByLabelText('What is it?'), `Ask about the room\n${'x'.repeat(200)}`)
  expect(capture.getByRole<HTMLButtonElement>('button', { name: 'Task' }).disabled).toBe(true) // too long for one
  fireEvent.click(capture.getByRole('button', { name: 'Note' }))
  expect(await screen.findByText('Kept in Notes.')).toBeTruthy()
  fireEvent.click(await button('Open'))
  expect(location.pathname).toBe('/notes')
  expect(await button(/^Ask about the room[^]*Today, 18:10$/)).toBeTruthy()
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'POST', path: '/notes' }]))
})

test('a note is opened, changed, and deleted with a way back', async () => {
  street = {
    ...LIVED_IN,
    notebook: [
      { id: 'page-rent', text: 'Rent on the 5th', written_at: '2026-12-22T06:00:00Z', actor: 'human' },
      { id: 'page-room', text: 'Ask about the room', written_at: '2026-12-23T06:00:00Z', actor: 'agent:noesis' },
    ],
  }
  history.replaceState(null, '', '/notes')
  await start()
  const rows = (await screen.findAllByRole('listitem')).map((row) => row.textContent)
  expect(rows.slice(0, 2)).toEqual([
    'Ask about the roomToday, 11:30. Added by Noesis',
    'Rent on the 5thYesterday, 11:30',
  ])
  fireEvent.click(await button(/^Rent on the 5th/))
  const sheet = within(screen.getByRole('dialog', { name: 'Note' }))
  type(sheet.getByLabelText('Note'), 'Rent on the 1st')
  fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'PATCH', path: '/notes/page-rent', body: { text: 'Rent on the 1st' } }]))
  fireEvent.click(await button(/^Ask about the room/))
  fireEvent.click(sheet.getByRole('button', { name: 'Delete' }))
  expect(screen.queryByRole('button', { name: /^Ask about the room/ })).toBeNull()
  fireEvent.click(await button('Undo'))
  expect(await button(/^Ask about the room/)).toBeTruthy()
  expect(wrote).toHaveLength(1)
})

const MEAL = {
  id: 'meal-dal',
  day: WEDNESDAY,
  eaten_at: '2026-12-23T06:40:00Z',
  text: 'Dal, rice and salad',
  photo: false,
  kcal: 930,
  protein: 36,
  carbs: 140,
  fat: 22,
  basis: '1 cup of dal',
  counted_by: 'agent:hygeia',
  asked_at: '2026-12-23T06:40:00Z',
  actor: 'human',
}
const UNCOUNTED = { kcal: null, protein: null, carbs: null, fat: null, basis: '', counted_by: null }

test('a meal is logged at once and never guessed at', async () => {
  street = { ...LIVED_IN, meals: [MEAL] }
  history.replaceState(null, '', '/food')
  await start()
  fireEvent.click(await button(/^Log a meal\. Hold/))
  const sheet = within(screen.getByRole('dialog', { name: 'Log a meal' }))
  type(sheet.getByLabelText('What did you eat?'), ' Curd and peanuts ')
  fireEvent.click(sheet.getByRole('button', { name: 'Log meal' }))
  const rows = (await screen.findAllByRole('listitem')).map((row) => row.textContent)
  expect(rows.slice(0, 2)).toEqual([
    'Curd and peanuts18:10Estimating',
    'Dal, rice and salad12:10930 kcal36 g protein',
  ])
  expect(screen.getByText('140 g')).toBeTruthy()
  expect(screen.getByText('930')).toBeTruthy() // the total leaves out the one that waits
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'POST', path: '/meals', body: { text: 'Curd and peanuts', day: WEDNESDAY } }]))
})

/** jsdom draws nothing, so a chosen file becomes this. */
const PICTURE = 'the-picture'
function canDraw() {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:it', revokeObjectURL: () => undefined }))
  HTMLImageElement.prototype.decode = () => Promise.resolve()
  HTMLCanvasElement.prototype.getContext = () => null
  HTMLCanvasElement.prototype.toDataURL = () => `data:image/jpeg;base64,${PICTURE}`
}
const choose = (field: HTMLElement) => fireEvent.change(field, { target: { files: [new File(['x'], 'it.jpg')] } })

test('a photo in Capture is kept as a meal or as a note', async () => {
  canDraw()
  await start()
  fireEvent.click(await button(/^Capture\. Hold/))
  let capture = within(screen.getByRole('dialog', { name: 'Capture' }))
  const can = (name: string) => !capture.getByRole<HTMLButtonElement>('button', { name }).disabled
  expect(capture.getByLabelText('Take a photo').getAttribute('capture')).toBe('environment')
  choose(capture.getByLabelText('Choose one'))
  expect(await capture.findByAltText('The photo you added')).toBeTruthy()
  expect([can('Task'), can('Meal'), can('Note')]).toEqual([false, false, true]) // a meal needs words
  type(capture.getByLabelText('What is it?'), 'Rajma rice')
  expect([can('Task'), can('Meal'), can('Note')]).toEqual([false, true, true])
  fireEvent.click(capture.getByRole('button', { name: 'Meal' }))
  await waitFor(() => expect(wrote[0]).toMatchObject({ path: '/meals', body: { text: 'Rajma rice', photo: PICTURE } }))

  fireEvent.click(await button(/^Capture\. Hold/))
  capture = within(screen.getByRole('dialog', { name: 'Capture' }))
  choose(capture.getByLabelText('Take a photo'))
  await capture.findByAltText('The photo you added')
  fireEvent.click(capture.getByRole('button', { name: 'Note' }))
  await waitFor(() => expect(wrote[1]).toMatchObject({ path: '/notes', body: { text: 'Photo', photo: PICTURE } }))
})

test('a note that is there already can still get a photo', async () => {
  canDraw()
  street = { ...LIVED_IN, notebook: [{ id: 'n1', text: 'Heaps', written_at: '2026-12-22T10:00:00Z', actor: 'human' }] }
  history.replaceState(null, '', '/notes')
  await start()
  fireEvent.click(await button(/^Heaps/))
  const sheet = within(screen.getByRole('dialog', { name: 'Note' }))
  choose(sheet.getByLabelText('Choose one'))
  await sheet.findByAltText('The photo you added')
  fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'PATCH', path: '/notes/n1', body: { photo: PICTURE } }]))
  fireEvent.click(await button(/^Heaps/))
  expect(await sheet.findByRole('button', { name: /^The photo of this note/ })).toBeTruthy()
  expect(sheet.queryByLabelText('Choose one')).toBeNull()
})

test('tags: like folders to look into, and a new note lands in the one that is open', async () => {
  const note = (id: string, text: string, tags?: string[]) => ({ id, text, written_at: '2026-12-22T10:00:00Z', actor: 'human', ...(tags && { tags }) })
  street = { ...LIVED_IN, notebook: [note('n1', 'Heaps', ['DSA']), note('n2', 'Hostel rent'), note('n3', 'Graphs', ['DSA', 'to read'])] }
  history.replaceState(null, '', '/notes')
  await start()
  const bar = within(await screen.findByRole('group', { name: 'Show' }))
  expect(bar.getAllByRole('button').map(({ textContent }) => textContent)).toEqual(['All3', 'DSA2', 'to read1'])
  fireEvent.click(bar.getByRole('button', { name: /^DSA/ }))
  expect(screen.queryByText('Hostel rent')).toBeNull()

  fireEvent.click(await button(/^New note\. Hold/))
  const sheet = within(screen.getByRole('dialog', { name: 'Note' }))
  expect(sheet.getByRole('button', { name: 'DSA' }).getAttribute('aria-pressed')).toBe('true')
  type(sheet.getByLabelText('Note'), 'Tries')
  type(sheet.getByLabelText('New tag'), 'To Read') // spelled as it is already; Enter is not needed
  fireEvent.click(sheet.getByRole('button', { name: 'Add note' }))
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ text: 'Tries', tags: ['DSA', 'to read'] }))

  fireEvent.click(await button(/^Heaps/))
  const edit = within(screen.getByRole('dialog', { name: 'Note' }))
  fireEvent.click(edit.getByRole('button', { name: 'DSA' }))
  type(edit.getByLabelText('New tag'), 'exam')
  fireEvent.keyDown(edit.getByLabelText('New tag'), { key: 'Enter' })
  fireEvent.click(edit.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[1]).toMatchObject({ method: 'PATCH', path: '/notes/n1', body: { tags: ['exam'] } }))
  expect(wrote[1]?.body).not.toHaveProperty('text')
  expect(wrote[1]?.body).not.toHaveProperty('photo')
  expect(screen.queryByText('Heaps', { selector: '.log *' })).toBeNull() // no longer in this one
})

test('previous days: one line each, and what never got its numbers', async () => {
  const yesterday = { day: '2026-12-22', eaten_at: '2026-12-22T14:00:00Z', asked_at: '2026-12-22T14:00:00Z' }
  street = {
    ...LIVED_IN,
    meals: [
      MEAL,
      { ...MEAL, ...yesterday, id: 'meal-1', kcal: 700 },
      { ...MEAL, ...yesterday, id: 'meal-2', kcal: 650, carbs: null },
      { ...MEAL, ...yesterday, ...UNCOUNTED, id: 'meal-3', text: 'Curd' },
    ],
    food_days: [{ day: '2026-12-08', meals: 3, waiting: 0, kcal: 1980, protein: 88, carbs: null }],
  }
  history.replaceState(null, '', '/food')
  await start()
  fireEvent.click(await screen.findByRole('tab', { name: 'Previous days' }))
  const rows = screen.getAllByRole('row').map((row) => [...row.children].map(({ textContent }) => textContent))
  expect(rows).toEqual([
    ['Day', 'kcal', 'protein', 'carbs'],
    ['Yesterday1 not counted', '1,350', '72 g', '140 g'],
    ['8 December', '1,980', '88 g', '–'],
  ])
  expect(screen.getAllByRole('listitem')[0]?.textContent).toMatch(/^CurdYesterday, 19:30No answer/)
  // What is logged now belongs to today, so that is where it leads.
  fireEvent.click(await button(/^Log a meal\. Hold/))
  expect(screen.getByRole('tab', { name: 'Today', hidden: true }).getAttribute('aria-selected')).toBe('true')
})

test('a previous day opens, with what was eaten on it', async () => {
  const yesterday = { day: '2026-12-22', eaten_at: '2026-12-22T07:00:00Z', asked_at: '2026-12-22T07:00:00Z' }
  street = {
    ...LIVED_IN,
    meals: [
      MEAL,
      { ...MEAL, ...yesterday, id: 'meal-1', text: 'Idli', kcal: 300 },
      { ...MEAL, ...yesterday, id: 'meal-2', text: 'Rajma rice', kcal: 650, eaten_at: '2026-12-22T14:00:00Z' },
    ],
  }
  history.replaceState(null, '', '/food')
  await start()
  fireEvent.click(await screen.findByRole('tab', { name: 'Previous days' }))
  fireEvent.click(await button('Open Yesterday'))
  expect(location.pathname).toBe('/food/2026-12-22')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Yesterday')
  // The time alone: the day is the title.
  const page = within(screen.getByRole('main'))
  expect(page.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
    'Rajma rice19:30650 kcal36 g protein',
    'Idli12:30300 kcal36 g protein',
  ])
  expect(screen.getByText('950')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^Log a meal/ })).toBeNull() // it would be one of today's

  fireEvent.click(await button('Open Idli'))
  const sheet = within(screen.getByRole('dialog', { name: 'Meal' }))
  type(sheet.getByLabelText('kcal'), '350')
  fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('1,000')).toBeTruthy()

  fireEvent.click(await button('Back to Food'))
  expect(screen.getByRole('tab', { name: 'Previous days' }).getAttribute('aria-selected')).toBe('true')
})

test('a day of more than two weeks ago is fetched, and can be corrected too', async () => {
  const then = { day: '2026-12-01', eaten_at: '2026-12-01T07:00:00Z', asked_at: '2026-12-01T07:00:00Z' }
  older = [{ ...MEAL, ...then, id: 'meal-old', text: 'Poha' }]
  street = { ...LIVED_IN, food_days: [{ day: then.day, meals: 1, waiting: 0, kcal: 930, protein: 36, carbs: null }] }
  history.replaceState(null, '', '/food/2026-12-01')
  await start()
  fireEvent.click(await button('Open Poha'))
  expect(screen.getByText('Tuesday', { selector: '.note' })).toBeTruthy()
  const sheet = within(screen.getByRole('dialog', { name: 'Meal' }))
  type(sheet.getByLabelText('kcal'), '400')
  fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('400 kcal')).toBeTruthy()
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'PUT', path: '/meals/meal-old/count', body: { kcal: 400 } }]))
})

test.each(['/food/2026-12-23', '/food/2026-12-31', '/food/2026-02-30', '/food/lunch'])('%s is no day that is over', async (path) => {
  street = { ...LIVED_IN, meals: [MEAL] }
  history.replaceState(null, '', path)
  await start()
  expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Food')
})

test('nobody answered for two hours: ask again, or type it in', async () => {
  street = { ...LIVED_IN, meals: [{ ...MEAL, ...UNCOUNTED }] }
  history.replaceState(null, '', '/food')
  await start()
  expect(await screen.findByText('No estimate for over 2 hours.')).toBeTruthy()
  fireEvent.click(await button('Ask again'))
  expect(await screen.findByText('Estimating')).toBeTruthy()
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'POST', path: '/meals/meal-dal/ask' }]))
  fireEvent.click(await button('Open Dal, rice and salad'))
  const sheet = within(screen.getByRole('dialog', { name: 'Meal' }))
  type(sheet.getByLabelText('kcal'), '9a00')
  type(sheet.getByLabelText('Protein, g'), '35')
  type(sheet.getByLabelText('Carbs, g'), '120')
  fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('900 kcal')).toBeTruthy()
  await waitFor(() => expect(wrote[1]).toMatchObject({ path: '/meals/meal-dal/count', body: { kcal: 900, protein: 35, carbs: 120, fat: null } }))
})

test('other words are estimated anew, and the sheet says so', async () => {
  street = { ...LIVED_IN, meals: [MEAL] }
  history.replaceState(null, '', '/food')
  await start()
  fireEvent.click(await button('Open Dal, rice and salad'))
  const sheet = within(screen.getByRole('dialog', { name: 'Meal' }))
  expect(sheet.getByText(/^Estimated by Hygeia, with 22 g fat\. 1 cup of dal/)).toBeTruthy()
  type(sheet.getByLabelText('What you ate'), 'Dal and rice')
  expect(sheet.getByText('With other words it is estimated anew.')).toBeTruthy()
  fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Estimating')).toBeTruthy()
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'PATCH', path: '/meals/meal-dal', body: { text: 'Dal and rice' } }]))
})

test('some days: the chosen weekdays are sent', async () => {
  await start()
  fireEvent.click(await button('Add for tomorrow'))
  const sheet = within(screen.getByRole('dialog', { name: 'Task' }))
  fireEvent.change(sheet.getByLabelText('What needs doing?'), { target: { value: 'Run' } })
  fireEvent.click(sheet.getByRole('button', { name: 'Some days' }))
  expect(sheet.getByRole('button', { name: 'Thursday' }).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(sheet.getByRole('button', { name: 'Monday' }))
  fireEvent.click(sheet.getByRole('button', { name: 'Add task' }))
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ due: '2026-12-24', repeat_days: '03' }))
})

test('deleting can be undone, and then nothing was ever sent', async () => {
  await start()
  fireEvent.click(await button('Open Buy eggs'))
  fireEvent.click(await button('Edit'))
  fireEvent.click(await button('Delete'))
  expect(await screen.findByText('Deleted Buy eggs.')).toBeTruthy()
  expect(location.pathname).toBe('/')
  expect(screen.queryByRole('button', { name: 'Mark Buy eggs done' })).toBeNull()
  fireEvent.click(await button('Undo'))
  expect(await button('Mark Buy eggs done')).toBeTruthy()
  expect(wrote).toEqual([])
})

test('a refused tick says so, offers Retry, and Discard after a second no', async () => {
  await start()
  refuse = true
  fireEvent.click(await button('Mark Buy eggs done'))
  expect(await screen.findByText("This tick didn't save")).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Discard' })).toBeNull()
  fireEvent.click(await button('Retry'))
  fireEvent.click(await button('Discard'))
  await waitFor(() => expect(screen.queryByText("This tick didn't save")).toBeNull())
})

test('a refused habit tick shows on its card, and in the list once it can be discarded', async () => {
  await start()
  refuse = true
  fireEvent.click(await button('Tick Gym for today'))
  fireEvent.click(await button("The tick for Gym didn't save. Try again"))
  const list = await screen.findByRole('list', { name: "Didn't save" })
  fireEvent.click(within(list).getByRole('button', { name: 'Discard' }))
  expect(await button('Tick Gym for today')).toBeTruthy()
})

test('Habits: the action button ticks the next habit until none are left', async () => {
  await start()
  fireEvent.click(await button(/^Gym.*Open Habits$/))
  expect(location.pathname).toBe('/habits')
  fireEvent.click(await button('Tick Gym. Hold to switch screens'))
  fireEvent.click(await button('Tick Reading. Hold to switch screens'))
  expect(await screen.findByText('2 of 2 today', { selector: '.note' })).toBeTruthy()
  await waitFor(() => expect(street.done).toEqual([{ task_id: 'task-read', day: WEDNESDAY }]))
})

test('a habit is planned for set days: they are in the calendar, and on the others it can wait', async () => {
  await start() // a Wednesday
  fireEvent.click(await button(/^Gym.*Open Habits$/))
  fireEvent.click(await button('Change Gym'))
  const about = sheet('Habit')
  const save = about.getByRole<HTMLButtonElement>('button', { name: 'Save' })
  fireEvent.click(about.getByRole('button', { name: 'Set days' }))
  expect(save.disabled).toBe(true)
  for (const day of ['Monday', 'Friday', 'Saturday']) fireEvent.click(about.getByRole('button', { name: day }))
  expect(about.getByText('3 times a week. Done on another day, it counts too.')).toBeTruthy()
  fireEvent.click(save)
  await waitFor(() => expect(wrote[0]?.body).toEqual({ per_week: 3, repeat_days: '045' }))
  expect(await screen.findByText('0 of 3, next on Friday. Mon, Fri, Sat')).toBeTruthy()
  expect(screen.getByText('0 of 1 today', { selector: '.note' })).toBeTruthy() // only Reading is meant for today
  expect(await button('Tick Reading. Hold to switch screens')).toBeTruthy()

  // Gone a day early, it counts.
  fireEvent.click(await button('Tick Gym for today'))
  expect(await screen.findByText('1 of 2 today', { selector: '.note' })).toBeTruthy()
  expect(screen.getByText('1 of 3 this week. Mon, Fri, Sat')).toBeTruthy()

  fireEvent.click(await button('Change Gym'))
  expect(about.getByRole('button', { name: 'Friday' }).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(sheet('Habit').getByRole('button', { name: 'Times a week' }))
  expect(sheet('Habit').getByRole('button', { name: '3' }).getAttribute('aria-pressed')).toBe('true') // as many as before
  fireEvent.click(sheet('Habit').getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote.at(-1)?.body).toEqual({ repeat_days: null }))
})

test('set days in the calendar: planned on the coming ones, done on those behind', async () => {
  const [gym, read] = LIVED_IN.habits as [Habit, Habit]
  street = { ...LIVED_IN, habits: [{ ...gym, per_week: 2, repeat_days: '14', days: ['2026-12-21'] }, read] }
  history.replaceState(null, '', '/calendar')
  await start()
  const listed = async (day: RegExp) => {
    fireEvent.click(await button(day))
    const habits = screen.queryByRole('region', { name: 'Habits' })
    return habits && Array.from(habits.querySelectorAll('.habit-row'), ({ textContent }) => textContent)
  }
  expect(await listed(/^21 December/)).toEqual(['GymDONE'])
  expect(await listed(/^22 December/)).toBeNull() // it was planned, but not done
  expect(await listed(/^23 December/)).toEqual(['ReadingTick']) // today
  expect(await listed(/^25 December/)).toEqual(['Gym'])
  expect(await listed(/^26 December/)).toBeNull()
  cleanup()
  wide = true
  await start()
  const friday = (await button(/^Open 25 December/)).closest('.cell') as HTMLElement
  expect(within(friday).getByText('Gym').getAttribute('data-done')).toBeNull()
  const monday = (await button(/^Open 21 December/)).closest('.cell') as HTMLElement
  expect(within(monday).getByText('Gym').getAttribute('data-done')).toBe('true')
})

test('the first day invites, and a new habit is there at once', async () => {
  street = EMPTY
  await start()
  expect(await screen.findByText(/^No tasks today/, { selector: '.nothing' })).toBeTruthy()
  fireEvent.click(await button('Add your first habit'))
  const sheet = within(screen.getByRole('dialog', { name: 'Habit' }))
  fireEvent.change(sheet.getByLabelText('Name'), { target: { value: 'Gym' } })
  fireEvent.click(sheet.getByRole('button', { name: '4' }))
  fireEvent.click(sheet.getByRole('button', { name: 'Add habit' }))
  expect(await button('Gym: 0 of 4 this week. Open Habits')).toBeTruthy()
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ name: 'Gym', per_week: 4, task_id: null }))
})

test('a new session: its own page, seen on Today, and on top of the list once stopped', async () => {
  await start()
  await openReading()
  expect(location.pathname).toBe('/task/task-read/sessions')
  expect(await screen.findByText(/^No sessions yet/)).toBeTruthy()
  await begin()
  expect(location.pathname).toBe('/task/task-read/voyage')
  expect(screen.queryByRole('button', { name: /Hold to switch screens$/ })).toBeNull()
  expect(screen.getByRole('timer').textContent).toBe('0:00')
  expect(screen.getByText('Started 18:10')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Break now' })).toBeNull()
  fireEvent.click(await button('Back, the timer runs on'))
  expect(location.pathname).toBe('/task/task-read/now')

  fireEvent.click(await button('Back to the sessions'))
  expect(await button(/^Session \d.*Running since/)).toBeTruthy()
  fireEvent.click(await button('Back to Today'))
  vi.setSystemTime(new Date(2026, 11, 23, 18, 52, 17))
  document.dispatchEvent(new Event('visibilitychange'))
  expect(await screen.findByText('42:17')).toBeTruthy()

  await openReading()
  expect(location.pathname).toBe('/task/task-read/now')
  fireEvent.change(await screen.findByRole('textbox', { name: 'Note for this session' }), {
    target: { value: 'Chapter 5 ' },
  })
  fireEvent.click(await button('Stop and save'))
  expect(location.pathname).toBe('/task/task-read/sessions')
  expect(await button(/^Session 1(?!, pomodoro).*Today, 18:10 to 18:52.*42 min$/)).toBeTruthy()
  expect(screen.queryByText('Chapter 5')).toBeNull() // that is under Notes
  await waitFor(() =>
    expect(street.sessions).toMatchObject([{ task_id: 'task-read', day: WEDNESDAY, note: 'Chapter 5' }]),
  )
  expect(street.sessions[0]?.ended_at).not.toBeNull()
  fireEvent.click(await button('Back to Today'))
  expect(await screen.findByText(/42 min today/)).toBeTruthy()
})

test('a session started by mistake can be discarded, and that undone', async () => {
  await start()
  await openReading()
  await begin()
  fireEvent.click(await button('Back, the timer runs on'))
  fireEvent.click(await button('Discard'))
  expect(await screen.findByText(/^No sessions yet/)).toBeTruthy()
  fireEvent.click(await button('Undo'))
  expect(await button(/^Session \d.*Running since/)).toBeTruthy()
  fireEvent.click(await button(/^Open the running session/))
  expect(await button('Stop and save')).toBeTruthy()
})

/** The time goes on while nobody looks, and the app is opened again. */
function later(minutes: number) {
  vi.setSystemTime(Date.now() + minutes * 60_000)
  document.dispatchEvent(new Event('visibilitychange'))
}
async function writeNote(text: string, by = 'Write a note') {
  const label = 'Note for this session'
  fireEvent.click(await button(by))
  const panel = within((await screen.findByLabelText(label)).closest('dialog') ?? document.body)
  type(panel.getByLabelText(label), text)
  fireEvent.click(panel.getByRole('button', { name: 'Close' }))
}
async function chooseRounds(focus: string, rest: string, rounds: string) {
  fireEvent.click(await button(/^New session/))
  const sheet = within(screen.getByRole('dialog', { name: 'New session' }))
  fireEvent.click(sheet.getByRole('button', { name: /^Pomodoro/ }))
  type(sheet.getByLabelText('Focus, minutes'), focus)
  type(sheet.getByLabelText('Break, minutes'), rest)
  type(sheet.getByLabelText('Rounds'), rounds)
  return sheet
}

test('a pomodoro: its rounds are one session with one note, and the break counts for nothing', async () => {
  await start()
  await openReading()
  const sheet = await chooseRounds('45', '10', '2')
  fireEvent.click(sheet.getByRole('button', { name: 'More: focus, minutes' }))
  expect(sheet.getByText('1 h 40 min of work in 1 h 50 min. Home at 20:00.')).toBeTruthy()
  fireEvent.click(sheet.getByRole('button', { name: 'Start' }))
  expect(await screen.findByText('Round 1 of 2')).toBeTruthy()
  expect(screen.getByRole('timer').textContent).toBe('50:00')
  await writeNote('Chapter 5')

  later(52)
  expect(await screen.findByText('Break, then round 2 of 2')).toBeTruthy()
  expect(screen.getByRole('timer').textContent).toBe('8:00')
  fireEvent.click(await button('Go on'))
  expect(await screen.findByText('Round 2 of 2')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Break now' })).toBeNull() // no break after the last one
  await writeNote('Chapter 5 and 6', 'Edit note') // the same one

  later(50)
  expect(await screen.findByText('2 rounds, 1 h 40 min of work')).toBeTruthy()
  expect(screen.getByRole('timer').textContent).toBe('Home')
  fireEvent.click(await button('Done'))
  expect(await screen.findByText('1 h 40 min in all')).toBeTruthy()
  expect(await button(/^Session 1, pomodoro.*Today, 18:10 to 19:52.*2 rounds.*1 h 40 min$/)).toBeTruthy()
  expect(screen.getByRole('tab', { name: /^Sessions/ }).textContent).toBe('Sessions 1')
  await waitFor(() =>
    expect(street.sessions).toMatchObject([
      { started_at: '2026-12-23T12:40:00Z', ended_at: '2026-12-23T13:30:00Z', note: 'Chapter 5 and 6', kind: 'pomodoro' },
      { started_at: '2026-12-23T13:32:00Z', ended_at: '2026-12-23T14:22:00Z', note: '', first_id: street.sessions[0]?.id },
    ]),
  )
  // What was chosen is there the next time.
  fireEvent.click(await button(/^New session/))
  const again = within(screen.getByRole('dialog', { name: 'New session' }))
  expect(again.getByLabelText<HTMLInputElement>('Focus, minutes').value).toBe('50')
})

test('in a break: the session goes on everywhere, and finishing the task means no round follows', async () => {
  await start()
  await openReading()
  fireEvent.click((await chooseRounds('25', '5', '4')).getByRole('button', { name: 'Start' }))
  later(12)
  fireEvent.click(await button('Break now'))
  expect(await screen.findByText('Break, then round 2 of 4')).toBeTruthy()
  fireEvent.click(await button('Back, the timer runs on'))
  expect(await screen.findByText(/^Break, then round 2 of 4/)).toBeTruthy()
  expect(await button('Stop')).toBeTruthy()
  fireEvent.click(await button('Back to the sessions'))
  fireEvent.click(await button(/^Session 1, pomodoro.*Running since 18:10.*Break 5:00$/)) // not one of those before
  expect(await button('Stop')).toBeTruthy()
  fireEvent.click(await button('Back to the sessions'))
  fireEvent.click(await button('Back to Today'))
  expect(await screen.findByText('Break 5:00')).toBeTruthy()

  fireEvent.click(await button('Mark Read 30 pages done'))
  expect(screen.queryByText(/^Break /)).toBeNull()
  later(60)
  await waitFor(() => expect(street.done).toHaveLength(1))
  expect(street.sessions).toMatchObject([{ started_at: '2026-12-23T12:40:00Z', ended_at: '2026-12-23T12:52:00Z' }])
})

test('discarded in its second round, all of it goes, and comes back', async () => {
  await start()
  await openReading()
  fireEvent.click((await chooseRounds('25', '5', '4')).getByRole('button', { name: 'Start' }))
  later(31)
  expect(await screen.findByText('Round 2 of 4')).toBeTruthy()
  fireEvent.click(await button('Back, the timer runs on'))
  expect(await screen.findByText('Round 2 of 4, 26 min today')).toBeTruthy()
  fireEvent.click(await button('Discard'))
  expect(await screen.findByText(/^No sessions yet/)).toBeTruthy()
  fireEvent.click(await button('Undo'))
  expect(await button(/^Session 1, pomodoro.*Running since 18:10.*2 rounds/)).toBeTruthy()
})

test('on a PC the note that is being written is not among those from before, in a break either', async () => {
  wide = true
  street = { ...LIVED_IN, sessions: [{ ...session('s-1', sent(23, 9, 0), sent(23, 9, 30)), note: 'From before' }] }
  history.replaceState(null, '', '/task/task-read')
  await start()
  fireEvent.click(await button('New session'))
  const about = within(screen.getByRole('dialog', { name: 'New session' }))
  fireEvent.click(about.getByRole('button', { name: /^Pomodoro/ }))
  fireEvent.click(about.getByRole('button', { name: 'Start' }))
  await writeNote('Chapter 5')
  later(26)
  fireEvent.click(await button('Back, the timer runs on'))
  expect(await screen.findByText(/^Break, then round 2 of 4/)).toBeTruthy()
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Note for this session' }).value).toBe('Chapter 5')
  const notes = within(await screen.findByRole('region', { name: 'Notes' }))
  expect(notes.getByText('From before')).toBeTruthy()
  expect(notes.queryByText('Chapter 5')).toBeNull()
  expect(notes.getByText('Session 1')).toBeTruthy()
  expect(screen.getByText('Session 2').closest('form')?.className).toBe('timer-box')
  expect(within(screen.getByRole('region', { name: 'Sessions' })).getByText('30 min in all')).toBeTruthy()
  // All of it is sent, or it would reach the next test.
  await waitFor(() => expect(street.sessions.at(-1)).toMatchObject({ note: 'Chapter 5', ended_at: sent(23, 18, 35) }))
})

/** 10:00 to 10:25, 10:30 to 10:55 and 11:00 to 11:25, in a copy that came from the server. */
const inRounds = () =>
  [0, 30, 60].map((after, n) => ({
    ...session(`round-${n + 1}`, sent(22, 10, after), sent(22, 10, after + 25)),
    ...{ day: '2026-12-22', first_id: n === 0 ? null : 'round-1', note: n === 0 ? 'Chapter 5' : '' },
  }))

test('the hours of each round can be corrected, and one left out', async () => {
  street = { ...LIVED_IN, sessions: inRounds() }
  history.replaceState(null, '', '/task/task-read')
  await start()
  fireEvent.click(await button(/^Session 1, pomodoro.*Yesterday, 10:00 to 11:25.*3 rounds.*1 h 15 min$/))
  const about = sheet('Session')
  const save = about.getByRole<HTMLButtonElement>('button', { name: 'Save' })
  expect(about.getByText('1 h 15 min in 3 rounds')).toBeTruthy()
  type(about.getByLabelText('Round 2, from'), '10:20')
  expect(about.getByText('Round 2 begins before round 1 is over.')).toBeTruthy()
  expect(save.disabled).toBe(true)
  type(about.getByLabelText('Round 2, from'), '10:35')
  expect(about.getByText('1 h 10 min in 3 rounds')).toBeTruthy()
  fireEvent.click(about.getByRole('button', { name: 'Leave out round 1' }))
  expect(about.getByText('45 min in 2 rounds')).toBeTruthy()
  type(about.getByLabelText('Note'), 'Chapter 6')
  fireEvent.click(save)
  await waitFor(() => expect(wrote).toHaveLength(3))
  expect(wrote).toMatchObject([
    { method: 'PATCH', path: '/sessions/round-1', body: { started_at: sent(22, 10, 35), ended_at: sent(22, 10, 55), note: 'Chapter 6' } },
    { method: 'PATCH', path: '/sessions/round-2', body: { started_at: sent(22, 11, 0), ended_at: sent(22, 11, 25) } },
    { method: 'DELETE', path: '/sessions/round-3' },
  ])
  expect(await button(/^Session 1, pomodoro.*Yesterday, 10:35 to 11:25.*2 rounds.*45 min$/)).toBeTruthy()
})

test('moved to another day, all rounds go along', async () => {
  street = { ...LIVED_IN, sessions: inRounds() }
  history.replaceState(null, '', '/task/task-read')
  await start()
  fireEvent.click(await button(/Yesterday, 10:00/))
  type(sheet('Session').getByLabelText('Day'), '2026-12-21')
  fireEvent.click(sheet('Session').getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote).toHaveLength(3))
  expect(street.sessions.map(({ day, started_at }) => [day, started_at])).toEqual([0, 30, 60].map((after) => ['2026-12-21', sent(21, 10, after)]))
})

test('what was written and studied in a session stands under Notes, with its number, and not under Sessions', async () => {
  const href = 'https://anagnosis.yalt8826.com/open/c1/p2'
  const note = { id: 'n-1', task_id: 'task-read', subtask_id: null, session_id: 'round-1', text: `Information Theory\n• [2.1 Entropy](${href})` }
  const own = { id: 'n-2', task_id: 'task-read', subtask_id: null, text: 'Library copy', written_at: sent(22, 8, 0), actor: 'human' }
  const before = { ...session('s-1', sent(21, 9, 0), sent(21, 9, 30)), day: '2026-12-21' }
  street = { ...LIVED_IN, sessions: [...inRounds(), before], notes: [{ ...note, written_at: sent(22, 11, 40), actor: 'agent:anagnosis' }, own] }
  history.replaceState(null, '', '/task/task-read')
  await start()
  expect(await button(/^Session 2, pomodoro.*Yesterday, 10:00 to 11:25.*3 rounds.*1 h 15 min$/)).toBeTruthy()
  expect(await button(/^Session 1(?!, pomodoro).*Monday, 09:00 to 09:30.*30 min$/)).toBeTruthy()
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.queryByText('Chapter 5')).toBeNull()

  fireEvent.click(await screen.findByRole('tab', { name: /^Notes/ }))
  const link = await screen.findByRole('link', { name: '2.1 Entropy' })
  expect(link.getAttribute('href')).toBe(href)
  expect(link.closest('li')?.textContent).toMatch(/^Session 2, pomodoro.*Yesterday, 11:40\. Added by Anagnosis$/s)
  expect(await button(/^Session 2, pomodoro.*Chapter 5.*Yesterday, 10:00\. 1 h 15 min$/)).toBeTruthy()
  expect(await button(/^Library copy.*Yesterday, 08:00$/)).toBeTruthy()
})

test('a pomodoro stopped in its first round still shows as one, a normal session does not', async () => {
  await start()
  await openReading()
  fireEvent.click((await chooseRounds('25', '5', '4')).getByRole('button', { name: 'Start' }))
  later(12)
  fireEvent.click(await button('Back, the timer runs on'))
  fireEvent.click(await button('Stop and save'))
  expect(await button(/^Session 1, pomodoro.*Today, 18:10 to 18:22.*12 min$/)).toBeTruthy()
  await waitFor(() => expect(street.sessions).toMatchObject([{ kind: 'pomodoro', ended_at: sent(23, 18, 22) }]))
})

const STEPS = ['Chapter 5', 'Chapter 6'].map((name, n) => ({
  id: `step-${n + 5}`,
  task_id: 'task-read',
  name,
  done_on: null,
  actor: 'human',
}))

/** Repeating, so it is on tomorrow's list as well. */
const readToday = async () =>
  within(await screen.findByRole('region', { name: 'Tasks today' })).getByRole('button', { name: 'Open Read 30 pages' })

test('a task is split into steps, one on each line, and they are ticked one by one', async () => {
  await start()
  fireEvent.click(await readToday())
  fireEvent.click(screen.getByRole('tab', { name: /^Subtasks/ }))
  fireEvent.click(await button(/^New subtasks\. Hold/))
  const sheet = within(screen.getByRole('dialog', { name: 'New subtasks' }))
  type(sheet.getByLabelText('Subtasks'), 'Chapter 5\n\n  Chapter 6 \n')
  fireEvent.click(sheet.getByRole('button', { name: 'Add 2 subtasks' }))
  fireEvent.click(await button('Mark Chapter 5 done'))
  expect((await button('Open Chapter 5')).textContent).toBe('Chapter 5Done today')
  await waitFor(() => expect(street.subtasks).toMatchObject([{ done_on: WEDNESDAY }, { name: 'Chapter 6', done_on: null }]))
  fireEvent.click(await button(/^Back to/))
  expect((await readToday()).textContent).toMatch(/1 of 2 subtasks$/)
})

test("a session started on a step's page is for that step, and can be moved", async () => {
  street = { ...LIVED_IN, subtasks: STEPS }
  await start()
  fireEvent.click(await readToday()) // with steps, they come first
  fireEvent.click(await button('Open Chapter 5'))
  await begin()
  expect(screen.getByRole('heading', { level: 1, name: 'Chapter 5' })).toBeTruthy()
  fireEvent.click(await button('Back, the timer runs on'))
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ task_id: 'task-read', subtask_id: 'step-5' }))
  const picker = await within(screen.getByRole('main')).findByLabelText<HTMLSelectElement>('For')
  expect(picker.selectedOptions[0]?.text).toBe('Chapter 5')
  fireEvent.click(await button('Stop and save'))
  expect(await screen.findByRole('heading', { level: 1, name: 'Chapter 5' })).toBeTruthy()
  expect(screen.getByRole('tab', { name: 'Sessions 1' })).toBeTruthy()
  // On the task it says which step it was for; there it is moved to the other one.
  fireEvent.click(await button('Back to Read 30 pages'))
  fireEvent.click(screen.getByRole('tab', { name: /^Sessions/ }))
  fireEvent.click(await button(/Chapter 5/))
  const sheet = within(screen.getByRole('dialog', { name: 'Session' }))
  type(sheet.getByLabelText('For'), 'step-6')
  fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
  expect(await button(/Chapter 6/)).toBeTruthy()
  await waitFor(() => expect(wrote.at(-1)).toMatchObject({ method: 'PATCH', body: { subtask_id: 'step-6' } }))
})

test('a note is written for a step; without steps there is nothing to pick', async () => {
  street = { ...LIVED_IN, subtasks: STEPS }
  history.replaceState(null, '', '/task/task-read/notes/step-6')
  await start()
  fireEvent.click(await button(/^New note\. Hold/))
  const sheet = within(screen.getByRole('dialog', { name: 'Note' }))
  type(sheet.getByLabelText('Note'), 'Library copy')
  fireEvent.click(sheet.getByRole('button', { name: 'Add note' }))
  expect(await button(/^Library copy/)).toBeTruthy()
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ text: 'Library copy', subtask_id: 'step-6' }))
  cleanup()
  street = LIVED_IN
  history.replaceState(null, '', '/task/task-read/notes')
  await start()
  fireEvent.click(await button(/^New note\. Hold/))
  expect(within(screen.getByRole('dialog', { name: 'Note' })).queryByLabelText('For')).toBeNull()
})

test('finishing a task stops its timer, from the habit it counts for too', async () => {
  for (const tick of ['Mark Read 30 pages done', 'Tick Reading for today']) {
    street = { ...LIVED_IN, sessions: [session('running', '2026-12-23T12:10:00Z', null)] }
    await start()
    fireEvent.click(await button(tick))
    await waitFor(() => expect(wrote).toHaveLength(2))
    expect(wrote[0]).toMatchObject({ method: 'PATCH', path: '/sessions/running' })
    expect(screen.queryByRole('timer')).toBeNull()
    cleanup()
    wrote = []
  }
})

test('a repeating task shows every session; one left running can be corrected', async () => {
  const days = Array.from({ length: 40 }, (_, n) => new Date(Date.UTC(2026, 10, 10 + n, 5)).toISOString().slice(0, 10))
  street = {
    ...LIVED_IN,
    sessions: days.map((day, n) => ({ ...session(`s-${n}`, `${day}T05:00:00Z`, `${day}T06:00:00Z`), day })),
  }
  history.replaceState(null, '', '/task/task-read')
  await start()
  expect(await screen.findByText('40 h in all')).toBeTruthy()
  fireEvent.click(await button('Show all 40'))
  fireEvent.click(await button(/10 November, /))
  const sheet = within(screen.getByRole('dialog', { name: 'Session' }))
  type(sheet.getByLabelText('To'), `${new Date('2026-11-10T05:45:00Z')}`.slice(16, 21))
  expect(sheet.getByText('45 min')).toBeTruthy()
  fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[0]?.body).toEqual({ ended_at: '2026-11-10T05:45:00Z' }))
  expect(await screen.findByText('39 h 45 min in all')).toBeTruthy()
})

/** The moment of an hour here, the way it is sent and kept. */
const sent = (day: number, hour: number, minute: number, second = 0) =>
  `${new Date(2026, 11, day, hour, minute, second).toISOString().slice(0, 19)}Z`

test('work that was not timed is logged for a step, and corrected later', async () => {
  street = { ...LIVED_IN, subtasks: STEPS }
  history.replaceState(null, '', '/task/task-read/sessions/step-5')
  await start() // 18:10
  fireEvent.click(await button('Log a past session'))
  const about = sheet('Session')
  expect(['Day', 'From', 'To'].map((name) => field('Session', name).value)).toEqual([WEDNESDAY, '17:10', '18:10'])
  type(about.getByLabelText('To'), '18:30')
  expect(about.getByText('That is still to come.')).toBeTruthy()
  const log = about.getByRole<HTMLButtonElement>('button', { name: 'Log session' })
  expect(log.disabled).toBe(true)
  type(about.getByLabelText('To'), '17:10')
  expect(about.getByText('It cannot end when it starts.')).toBeTruthy()
  expect(log.disabled).toBe(true)
  type(about.getByLabelText('Day'), '2026-12-22')
  type(about.getByLabelText('From'), '16:40')
  type(about.getByLabelText('To'), '18:10')
  expect(about.getByText('1 h 30 min')).toBeTruthy()
  type(about.getByLabelText('Note'), ' In the library ')
  fireEvent.click(log)
  expect(await button(/^Session 1(?!, pomodoro).*Yesterday, 16:40 to 18:10.*1 h 30 min$/)).toBeTruthy()
  await waitFor(() => expect(wrote).toHaveLength(1))
  expect(wrote[0]).toMatchObject({
    ...{ method: 'POST', path: '/sessions' },
    body: { task_id: 'task-read', subtask_id: 'step-5', day: '2026-12-22', started_at: sent(22, 16, 40), ended_at: sent(22, 18, 10), note: 'In the library' },
  })

  // After midnight it was still that day.
  fireEvent.click(await button(/Yesterday, 16:40/))
  type(field('Session', 'From'), '00:30')
  type(field('Session', 'To'), '01:15')
  expect(sheet('Session').getByText('45 min, late that night')).toBeTruthy()
  fireEvent.click(sheet('Session').getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[1]?.body).toEqual({ started_at: sent(23, 0, 30), ended_at: sent(23, 1, 15) }))
  expect(await button(/Yesterday, 00:30/)).toBeTruthy()
  fireEvent.click(await button(/Yesterday, 00:30/))
  fireEvent.click(sheet('Session').getByRole('button', { name: 'Save' }))
  await new Promise((done) => setTimeout(done, 20))
  expect(wrote).toHaveLength(2) // nothing changed is nothing sent
})

test('a timer started too late: the hour before it is added, and it runs on', async () => {
  street = { ...LIVED_IN, sessions: [session('running', sent(23, 17, 50, 23), null)] }
  history.replaceState(null, '', '/task/task-read/sessions')
  await start()
  fireEvent.click(await button('Log a past session'))
  expect(['From', 'To'].map((name) => field('Session', name).value)).toEqual(['16:50', '17:50'])
  expect(sheet('Session').queryByText(/count twice/)).toBeNull()
  type(field('Session', 'To'), '18:00')
  expect(sheet('Session').getByText('Since 17:50 the timer runs on Read 30 pages. That would count twice.')).toBeTruthy()
  type(field('Session', 'To'), '17:50')
  fireEvent.click(sheet('Session').getByRole('button', { name: 'Log session' }))
  expect(await button(/Today, 16:50 to 17:50.*1 h$/)).toBeTruthy()
  expect(await button(/^Session \d.*Running since/)).toBeTruthy()
  await waitFor(() => expect(street.sessions.map(({ ended_at }) => ended_at)).toEqual([null, sent(23, 17, 50)]))
})

test('a timer that ran for more than a day keeps its times when only the note is changed', async () => {
  street = { ...LIVED_IN, sessions: [{ ...session('long', sent(21, 9, 0, 12), sent(22, 15, 0, 40)), day: '2026-12-21' }] }
  history.replaceState(null, '', '/task/task-read/sessions')
  await start()
  fireEvent.click(await button(/Monday, 09:00/))
  expect(sheet('Session').getByText('30 h, until Tuesday 22 December')).toBeTruthy()
  type(field('Session', 'Note'), 'Fell asleep')
  fireEvent.click(sheet('Session').getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[0]?.body).toEqual({ note: 'Fell asleep' }))
  fireEvent.click(await button(/Monday, 09:00/))
  type(field('Session', 'To'), '10:30')
  fireEvent.click(sheet('Session').getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[1]?.body).toEqual({ ended_at: sent(21, 10, 30) }))
})

test('Tasks: every task in one place, and back from one leads here again', async () => {
  const later = { id: 'task-card', subject: 'Library card', due: '2027-01-01', repeat_days: null, actor: 'human' }
  const past = { id: 'task-form', subject: 'Send the form', due: '2026-12-20', repeat_days: null, actor: 'human' }
  street = { ...LIVED_IN, tasks: [...LIVED_IN.tasks, later, past], done: [{ task_id: 'task-form', day: '2026-12-21' }] }
  await start()
  fireEvent.click(await button('1 more later. See all tasks'))
  expect(location.pathname).toBe('/tasks')
  const names = (section: string) =>
    within(screen.getByRole('region', { name: section }))
      .getAllByRole('button', { name: /^Open / })
      .map((row) => row.getAttribute('aria-label'))
  expect(names('To do')).toEqual(['Open Buy eggs', 'Open Library card'])
  expect(names('Repeating')).toEqual(['Open Read 30 pages'])
  expect(names('Finished')).toEqual(['Open Send the form'])

  fireEvent.click(await button('Open Send the form'))
  expect(await button('Done Monday')).toBeTruthy()
  fireEvent.click(await button('Back to Tasks'))

  // One ticked now stays where it is; one finished days ago can be opened again
  fireEvent.click(await button('Mark Buy eggs done'))
  expect(names('To do')).toEqual(['Open Buy eggs', 'Open Library card'])
  fireEvent.click(await button('Send the form is done, tap to undo'))
  expect(names('To do')).toEqual(['Open Send the form', 'Open Buy eggs', 'Open Library card'])
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'PUT' }, { method: 'DELETE', path: '/tasks/task-form/done/2026-12-21' }]))

  fireEvent.click(await button('Open Library card'))
  fireEvent.click(await button('Back to Tasks'))
  expect(location.pathname).toBe('/tasks')
  fireEvent.click(await button(/^Add task/))
  expect(screen.getByRole('dialog', { name: 'Task' }).closest('.sheet')?.getAttribute('data-open')).toBe('true')
})

test('Notes: written ones and those of sessions, in one list', async () => {
  street = {
    ...LIVED_IN,
    sessions: [{ ...session('s-1', '2026-12-22T05:00:00Z', '2026-12-22T05:55:00Z'), day: '2026-12-22', note: 'Half of it' }],
  }
  await start()
  await openReading()
  fireEvent.click(await screen.findByRole('tab', { name: /^Notes/ }))
  expect(await button(/^Session 1.*Half of it.*Yesterday, 10:30\. 55 min$/)).toBeTruthy()
  fireEvent.click(await button(/^New note/))
  const sheet = within(screen.getByRole('dialog', { name: 'Note' }))
  fireEvent.change(sheet.getByLabelText('Note'), { target: { value: 'Library copy ' } })
  fireEvent.click(sheet.getByRole('button', { name: 'Add note' }))
  expect(await screen.findByText('Today, 18:10')).toBeTruthy()
  await waitFor(() => expect(street.notes).toMatchObject([{ task_id: 'task-read', text: 'Library copy' }]))
})

test('Notes: a link in one can be tapped, and the note still opens', async () => {
  const href = 'https://anagnosis.yalt8826.com/open/c1/p2'
  street = {
    ...LIVED_IN,
    sessions: [{ ...session('s-1', '2026-12-22T05:00:00Z', '2026-12-22T05:55:00Z'), day: '2026-12-22', note: `• [2.1 Entropy](${href})` }],
  }
  await start()
  await openReading()
  fireEvent.click(await screen.findByRole('tab', { name: /^Notes/ }))
  const link = await screen.findByRole('link', { name: '2.1 Entropy' })
  expect(link.getAttribute('href')).toBe(href)
  expect(link.closest('button')).toBeNull()
  fireEvent.click(await button(/Yesterday, 10:30\. 55 min/))
  expect(screen.getByRole('dialog', { name: 'Session' }).closest('.sheet')?.getAttribute('data-open')).toBe('true')
})

test('quotes: adding one closes the sheet, and Today shows it', async () => {
  await start()
  fireEvent.click(await button('Add your first quote'))
  expect(location.pathname).toBe('/settings')
  const dialog = screen.getByRole('dialog', { name: 'Quote' })
  const sheet = within(dialog)
  for (const [text, author] of [['Know thyself', 'Delphi'], ['Nothing in excess', '']] as const) {
    if (text !== 'Know thyself') fireEvent.click(await button('Add a quote'))
    expect(sheet.getByLabelText<HTMLTextAreaElement>('Quote').value).toBe('')
    fireEvent.change(sheet.getByLabelText('Quote'), { target: { value: text } })
    fireEvent.change(sheet.getByLabelText('Who said it'), { target: { value: author } })
    fireEvent.click(sheet.getByRole('button', { name: 'Add quote' }))
    expect(dialog.closest('.sheet')?.getAttribute('data-open')).toBe('false')
  }
  await waitFor(() => expect(street.quotes).toHaveLength(2))
  act(() => {
    history.replaceState(null, '', '/')
    window.dispatchEvent(new Event('popstate'))
  })
  expect(await screen.findByText('Know thyself', { selector: 'blockquote' })).toBeTruthy()
  expect(screen.getByText('Delphi', { selector: 'figcaption' })).toBeTruthy()
})

/** From today's list; a daily task is on tomorrow's too. */
async function openReading() {
  const list = within(await screen.findByRole('region', { name: 'Tasks today' }))
  fireEvent.click(list.getByRole('button', { name: 'Open Read 30 pages' }))
}

function session(id: string, started_at: string, ended_at: string | null) {
  return { id, task_id: 'task-read', subtask_id: null, day: WEDNESDAY, started_at, ended_at, note: '', actor: 'human' }
}

const BY_NOESIS: Street = {
  ...LIVED_IN,
  tasks: [
    ...LIVED_IN.tasks,
    { id: 'c-stamps', subject: 'Buy stamps', due: WEDNESDAY, repeat_days: null, actor: 'agent:noesis' },
  ],
  changes: [
    { id: 'c-stamps', at: '2026-12-23T12:00:00Z', actor: 'agent:noesis', what: 'Added the task “Buy stamps”', undone_by: null, routine: false },
    { id: 'c-gym', at: '2026-12-22T12:00:00Z', actor: 'agent:hygeia', what: 'Ticked “Gym”', undone_by: 'agent:hygeia', routine: false },
  ],
}

test('what an agent added carries its name, is announced once, and can be undone', async () => {
  street = BY_NOESIS
  await start()
  const row = await button('Open Buy stamps')
  expect(row.textContent).toContain('Added by Noesis')
  expect((await button('Open Buy eggs')).textContent).not.toContain('Added by')

  fireEvent.click(await button(/^Noesis changed 1 thing/))
  expect(location.pathname).toBe('/agents')
  expect(screen.getByText(/Undone by Hygeia/)).toBeTruthy()
  fireEvent.click(await button('Undo: Added the task “Buy stamps”'))
  expect(await screen.findByText(/Undone by you/)).toBeTruthy()
  expect(wrote).toMatchObject([{ method: 'POST', path: '/changes/c-stamps/undo' }])

  fireEvent.click(await button('Back to Today'))
  expect(screen.queryByRole('button', { name: 'Open Buy stamps' })).toBeNull()
  expect(screen.queryByRole('button', { name: /changed/ })).toBeNull()
})

test('an undo that is refused says why and leaves everything as it is', async () => {
  street = BY_NOESIS
  history.replaceState(null, '', '/agents')
  await start()
  refuse = true
  fireEvent.click(await button('Undo: Added the task “Buy stamps”'))
  expect((await screen.findByRole('alert')).textContent).toBe('This task was deleted.')
  expect(await button('Undo: Added the task “Buy stamps”')).toBeTruthy()
})

test('Settings leads to what agents changed, seen or not', async () => {
  street = BY_NOESIS
  history.replaceState(null, '', '/settings')
  await start()
  fireEvent.click(await button(/^Noesis and Hygeia changed 2 things/))
  fireEvent.click(await button('Back to Settings'))
  expect(location.pathname).toBe('/settings')
})

test('on a PC the places are always in view, and the round button always captures', async () => {
  wide = true
  history.replaceState(null, '', '/habits')
  await start()
  // The second one is in the closed sheet, which a browser leaves out.
  const [bar] = await screen.findAllByRole('navigation', { name: 'Places' })
  const places = within(bar as HTMLElement)
  expect(places.getByRole('button', { name: 'Habits' }).getAttribute('aria-current')).toBe('page')
  const capture = screen.getByRole('button', { name: 'Capture' })
  fireEvent.keyDown(capture, { key: 'Enter', shiftKey: true }) // nothing to hold it for
  expect(screen.getByRole('dialog').closest('.sheet')?.getAttribute('data-open')).toBe('false')
  fireEvent.click(places.getByRole('button', { name: 'Food' }))
  expect(location.pathname).toBe('/food')
  expect(screen.queryByRole('button', { name: 'Capture' })).toBeNull()
})

test('on a PC a meal and a note are written on the page itself', async () => {
  wide = true
  history.replaceState(null, '', '/food')
  await start()
  type(await screen.findByLabelText('What did you eat?'), ' Rajma rice ')
  fireEvent.click(await button('Log meal'))
  expect(await button('Open Rajma rice')).toBeTruthy()
  expect(screen.getByLabelText<HTMLTextAreaElement>('What did you eat?').value).toBe('')

  fireEvent.click(await button('Notes'))
  const field = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Note' })
  type(field, 'Rent on the 5th')
  fireEvent.click(await button('Add note'))
  expect(field.value).toBe('')
  expect(within(screen.getByRole('region', { name: 'The newest' })).getByText('Rent on the 5th')).toBeTruthy()
  await waitFor(() => expect(wrote.map(({ path }) => path)).toEqual(['/meals', '/notes']))
})

test('on a PC a task has all its lists in view, with the timer above its sessions', async () => {
  wide = true
  street = { ...LIVED_IN, subtasks: STEPS }
  await start()
  fireEvent.click(await readToday())
  expect(screen.queryByRole('tab')).toBeNull()
  await begin()
  fireEvent.click(await button('Back, the timer runs on'))
  const sessions = within(screen.getByRole('region', { name: 'Sessions' }))
  expect(await sessions.findByRole('timer')).toBeTruthy()
  expect(screen.getByRole('region', { name: 'Subtasks' })).toBeTruthy()
  type(sessions.getByLabelText('For'), 'step-6')
  type(sessions.getByLabelText('Note for this session'), 'Half of it')
  fireEvent.click(sessions.getByRole('button', { name: 'Stop and save' }))
  expect(sessions.queryByRole('timer')).toBeNull()
  expect(sessions.getByRole('button', { name: /^Session 1.*Today, 18:10.*Chapter 6$/ })).toBeTruthy()
  expect(await within(screen.getByRole('region', { name: 'Notes' })).findByText('Half of it')).toBeTruthy()
  await waitFor(() => expect(street.sessions).toMatchObject([{ subtask_id: 'step-6', note: 'Half of it' }]))
})

test("a PC's keys: places, capture, a session; in a field they are only letters", async () => {
  wide = true
  await start()
  await readToday()
  const press = (key: string, on: Element = document.body, held = {}) => fireEvent.keyDown(on, { key, ...held })
  press('3')
  expect(location.pathname).toBe('/tasks')
  press('3', document.body, { ctrlKey: true }) // the browser's own
  press('6')
  expect(location.pathname).toBe('/notes')
  const field = screen.getByRole('textbox', { name: 'Note' })
  press('1', field)
  expect(location.pathname).toBe('/notes')
  type(field, 'Written with keys')
  press('Enter', field, { ctrlKey: true })
  expect(await button(/^Written with keys/)).toBeTruthy()

  press('n')
  const capture = within(screen.getByRole('dialog', { name: 'Capture' }))
  press('4') // a window is open
  expect(location.pathname).toBe('/notes')
  type(capture.getByLabelText('What is it?'), 'A thought')
  press('Enter', capture.getByLabelText('What is it?'), { ctrlKey: true })
  expect(await screen.findByText('A thought', { selector: '.log *' })).toBeTruthy()

  press('3')
  fireEvent.click(await button('Open Read 30 pages'))
  press(' ', await button('Edit')) // presses that button instead
  expect(screen.queryByRole('timer')).toBeNull()
  press(' ')
  expect(document.activeElement?.textContent).toBe('Start') // so the next press starts it
  fireEvent.click(document.activeElement as Element)
  expect(await screen.findByRole('timer')).toBeTruthy()
  press(' ') // at sea nothing stops it by accident
  expect(location.pathname).toBe('/task/task-read/voyage')
  press('Escape')
  expect(location.pathname).toBe('/task/task-read/sessions')
  expect(screen.getByRole('timer')).toBeTruthy()
  press(' ')
  expect(screen.queryByRole('timer')).toBeNull()
  await waitFor(() => expect(street.sessions).toMatchObject([{ task_id: 'task-read' }]))
})

test('a window that stays open shows what changed elsewhere once it is looked at', async () => {
  await start()
  await readToday()
  street = { ...street, done: [{ task_id: 'task-read', day: WEDNESDAY }] }
  fireEvent.focus(window)
  expect(await screen.findAllByRole('button', { name: 'Read 30 pages is done, tap to undo' })).toBeTruthy()
})

test('it listens for changes only while it is on the screen', async () => {
  const turn = (now: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: now })
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
  }
  turn('hidden')
  await start()
  await button('Mark Read 30 pages done')
  expect(listened).toBe(0)
  turn('visible')
  await waitFor(() => expect(listened).toBe(1))
})

test('the keys pressed in an open list are for the list alone', async () => {
  street = { ...LIVED_IN, subtasks: STEPS }
  history.replaceState(null, '', '/task/task-read/notes/step-6')
  await start()
  fireEvent.click(await button(/^New note\. Hold/))
  const sheet = within(screen.getByRole('dialog', { name: 'Note' }))
  type(sheet.getByLabelText('Note'), 'Library copy')
  // Where the list is styled, its row has the focus while it is open.
  const row = sheet.getByRole('option', { name: 'Chapter 6' })
  fireEvent.keyDown(row, { key: 'Escape' })
  fireEvent.keyDown(row, { key: 'Enter', ctrlKey: true })
  expect(sheet.getByLabelText<HTMLTextAreaElement>('Note').value).toBe('Library copy')
  expect(wrote).toEqual([])
  fireEvent.keyDown(sheet.getByLabelText('For'), { key: 'Escape' })
  await waitFor(() => expect(document.querySelector('.sheet')?.getAttribute('data-open')).toBe('false'))
})

const event = (id: string, more: Partial<CalendarEvent>): CalendarEvent => ({
  ...{ id, title: id, day: WEDNESDAY, last_day: WEDNESDAY, starts_at: null, ends_at: null },
  ...{ repeat_days: null, until: null, place: '', label: '', actor: 'human', ...more },
})
const LAB = event('event-lab', { title: 'Database lab', repeat_days: '2', starts_at: '14:00', ends_at: '16:00', label: 'College' })
const sheet = (name: string) => within(screen.getByRole('dialog', { name }))

test('the calendar: a day is chosen in the month, and an event is written for it', async () => {
  street = { ...street, events: [LAB] }
  notifications()
  history.replaceState(null, '', '/calendar')
  await start()
  const today = await button('23 December, 1 event, 2 tasks')
  expect(today.getAttribute('aria-current')).toBe('date')
  expect(await button('Open Database lab')).toBeTruthy()
  expect(await button('Mark Buy eggs done')).toBeTruthy() // carried over, as on Today

  fireEvent.click(await button('26 December, 1 task'))
  expect(screen.queryByRole('button', { name: 'Open Database lab' })).toBeNull()
  expect(screen.getByRole('heading', { name: 'Saturday' })).toBeTruthy()
  fireEvent.click(await button(/^New event/))
  type(sheet('Event').getByLabelText('What is it?'), ' Dentist ')
  type(sheet('Event').getByLabelText('From'), '11:30')
  expect(sheet('Event').getByLabelText<HTMLInputElement>('To').value).toBe('12:30') // as long as before
  type(sheet('Event').getByLabelText('To'), '12:15')
  expect(sheet('Event').getByText('Rings Saturday at 11:20.')).toBeTruthy()
  fireEvent.click(sheet('Event').getByRole('button', { name: 'College' }))
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Add event' }))
  expect(await button('26 December, 1 event, 1 task')).toBeTruthy()
  await waitFor(() => expect(wrote).toHaveLength(1))
  expect(wrote[0]?.body).toMatchObject({
    ...{ title: 'Dentist', day: '2026-12-26', last_day: '2026-12-26', starts_at: '11:30', ends_at: '12:15' },
    ...{ repeat_days: null, until: null, label: 'College', remind: 10 },
  })
})

test('a reminder: the sheet says when it rings, and whole days have their own', async () => {
  street = { ...street, events: [{ ...LAB, remind: 90 }] }
  notifications()
  await start()
  fireEvent.click(await button('Open Database lab'))
  const about = sheet('Event')
  fireEvent.click(about.getByRole('button', { name: 'All' }))
  const pressed = () => about.getAllByRole('button', { pressed: true }).map(({ textContent }) => textContent)
  expect(pressed()).toContain('90 min') // chosen by an agent
  expect(about.getByText('Rings each time, next 30 December at 12:30.')).toBeTruthy() // today's is past
  fireEvent.click(about.getByRole('button', { name: '1 day' }))
  expect(about.getByText('Rings each time, next Tuesday at 14:00.')).toBeTruthy()
  fireEvent.click(about.getByRole('button', { name: 'Never' }))
  expect(about.getByText('That time has passed, so it will not ring.')).toBeTruthy()
  type(about.getByLabelText('Day'), '2026-12-31')
  expect(about.getByText('Rings 30 December at 14:00.')).toBeTruthy()

  fireEvent.click(about.getByRole('button', { name: 'Whole days' }))
  expect(about.queryByText(/^Rings/)).toBeNull()
  fireEvent.click(about.getByRole('button', { name: 'That morning' }))
  expect(about.getByText('Rings 31 December at 09:00.')).toBeTruthy()
  fireEvent.click(about.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote).toHaveLength(1))
  expect(wrote[0]?.body).toMatchObject({ day: '2026-12-31', starts_at: null, repeat_days: null, remind: 0 })
})

test('after midnight the sheet goes by the calendar: what rings in two minutes does not ring tomorrow', async () => {
  street = { ...street, events: [event('event-bus', { title: 'Bus', day: '2026-12-24', last_day: '2026-12-24', starts_at: '00:45', ends_at: '01:15', remind: 10 })] }
  notifications()
  await start(new Date(2026, 11, 24, 0, 33))
  fireEvent.click(await button('Open Bus'))
  expect(sheet('Event').getByText('Rings today at 00:35.')).toBeTruthy()
})

test.each([
  [new Date(2026, 11, 24, 0, 31), ['2026-12-24', '01:00', '02:00']], // still Wednesday in the app
  [new Date(2026, 11, 23, 22, 30), ['2026-12-23', '23:00', '00:00']],
])('a new event at %s is suggested for an hour that is still to come', async (now, when) => {
  history.replaceState(null, '', '/calendar')
  await start(now)
  fireEvent.click(await button(/^New event/))
  expect(['Day', 'From', 'To'].map((name) => sheet('Event').getByLabelText<HTMLInputElement>(name).value)).toEqual(when)
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Task' })) // for a task it is still the evening before
  expect(sheet('Task').getByRole('button', { name: 'Today' }).getAttribute('aria-pressed')).toBe('true')
})

test('where notifications are off, the sheet of an event says so', async () => {
  street = { ...street, events: [{ ...LAB, remind: 10 }] }
  await start() // there are none at all in a browser without them
  fireEvent.click(await button('Open Database lab'))
  fireEvent.click(sheet('Event').getByRole('button', { name: 'All' }))
  expect(await screen.findByText(/^Notifications are off for OIKOS, so this device will not ring/)).toBeTruthy()
  fireEvent.click(sheet('Event').getByRole('button', { name: 'No' }))
  expect(screen.queryByText(/^Notifications are off/)).toBeNull()
})

test('an event an agent adds in time for nothing but now rings on a PC, and leads to its day', async () => {
  const shown = notifications()
  await start()
  await readToday()
  street = { ...street, events: [event('event-train', { title: 'Night train', day: '2026-12-24', last_day: '2026-12-24', starts_at: '00:10', ends_at: '06:30', remind: 1440, actor: 'agent:noesis' })] }
  fireEvent.focus(window)
  await waitFor(() => expect(shown).toMatchObject([{ title: 'Night train', body: 'Tomorrow, 00:10 to 06:30' }]))
  vi.stubGlobal('focus', () => undefined)
  act(() => shown[0]?.onclick?.())
  expect(await screen.findByRole('heading', { name: 'Tomorrow' })).toBeTruthy()
  expect(location.pathname).toBe('/calendar')
})

test('an event is moved as one whole, and deleting it can be undone', async () => {
  const trip = event('event-trip', { title: 'Hampi trip', day: '2026-12-23', last_day: '2026-12-25' })
  street = { ...street, events: [trip] }
  await start()
  const [first] = await screen.findAllByRole('button', { name: 'Open Hampi trip' }) // today, and tomorrow as well
  fireEvent.click(first as Element)
  type(sheet('Event').getByLabelText('First day'), '2026-12-24')
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Save' }))
  // The last day goes along though it is the same: the server would move it too.
  await waitFor(() => expect(wrote[0]?.body).toEqual({ day: '2026-12-24', last_day: '2026-12-25' }))
  fireEvent.click(await button('Open Hampi trip')) // now under tomorrow
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Delete' }))
  expect(screen.queryByRole('button', { name: 'Open Hampi trip' })).toBeNull()
  fireEvent.click(await button('Undo'))
  expect(await button('Open Hampi trip')).toBeTruthy()
  expect(wrote).toHaveLength(1)
})

/** The lab is every Wednesday. This opens the one a week from today, in the calendar. */
async function openNextLab() {
  street = { ...street, events: [LAB] }
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button('30 December, 1 event, 1 task'))
  fireEvent.click(await button('Open Database lab'))
  return sheet('Event')
}

test('one day of a repeating event is changed, and the others stay', async () => {
  const about = await openNextLab()
  expect(about.getByLabelText<HTMLInputElement>('Day').value).toBe('2026-12-30')
  expect(about.queryByText('Repeats')).toBeNull() // it is about one of them
  type(about.getByLabelText('Day'), '2026-12-31')
  type(about.getByLabelText('Place'), 'Lab 7')
  fireEvent.click(about.getByRole('button', { name: 'Save' }))
  expect(await button('31 December, 1 event, 1 task')).toBeTruthy()
  expect(await button('30 December, 1 task')).toBeTruthy()
  expect(await button('23 December, 1 event, 2 tasks')).toBeTruthy()
  await waitFor(() => expect(wrote).toHaveLength(1))
  expect(wrote[0]).toMatchObject({
    path: '/events/event-lab/days/2026-12-30',
    body: { later: false, instead: { title: 'Database lab', day: '2026-12-31', last_day: '2026-12-31', repeat_days: null, place: 'Lab 7' } },
  })
})

test('one day of it is cancelled, which can be undone; nothing changed is nothing sent', async () => {
  const about = await openNextLab()
  fireEvent.click(about.getByRole('button', { name: 'Save' }))
  fireEvent.click(await button('Open Database lab'))
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Delete' }))
  expect(await screen.findByText('Deleted 30 December of Database lab.')).toBeTruthy()
  expect(await button('30 December, 1 task')).toBeTruthy()
  expect(await button('23 December, 1 event, 2 tasks')).toBeTruthy()
  fireEvent.click(await button('Undo'))
  expect(await button('30 December, 1 event, 1 task')).toBeTruthy()
  expect(wrote).toHaveLength(0)
})

test('it changes from a day on, and those before stay', async () => {
  const about = await openNextLab()
  fireEvent.click(about.getByRole('button', { name: 'From this one on' }))
  expect(about.getByLabelText<HTMLInputElement>('From this day on').value).toBe('2026-12-30')
  fireEvent.click(about.getByRole('button', { name: 'Thursday' }))
  fireEvent.click(about.getByRole('button', { name: 'Save' }))
  expect(await button('31 December, 1 event, 1 task')).toBeTruthy()
  expect(await button('24 December, 1 task')).toBeTruthy()
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ later: true, instead: { day: '2026-12-30', repeat_days: '23' } }))
})

test('all of them are changed at once, from the first one', async () => {
  const about = await openNextLab()
  fireEvent.click(about.getByRole('button', { name: 'All' }))
  expect(about.getByLabelText<HTMLInputElement>('From this day on').value).toBe(WEDNESDAY)
  type(about.getByLabelText('Place'), 'Lab 7')
  fireEvent.click(about.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[0]).toMatchObject({ path: '/events/event-lab', body: { place: 'Lab 7' } }))
})

test('an event by month: on its date, or on the last day of a shorter one', async () => {
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button('31 December, 1 task'))
  fireEvent.click(await button(/^New event/))
  const about = sheet('Event')
  type(about.getByLabelText('What is it?'), 'Rent')
  fireEvent.click(about.getByRole('button', { name: 'Whole days' }))
  fireEvent.click(about.getByRole('button', { name: 'Every month' }))
  expect(about.getByText('In a shorter month it is on the last day.')).toBeTruthy()
  fireEvent.click(about.getByRole('button', { name: 'Add event' }))
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ day: '2026-12-31', repeat_days: 'month', starts_at: null }))
  fireEvent.click(await button('The next month'))
  expect(await button('31 January, 1 event, 1 task')).toBeTruthy()
})

test('what an event cannot be is said, and cannot be saved', async () => {
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button(/^New event/))
  const about = sheet('Event')
  const add = about.getByRole<HTMLButtonElement>('button', { name: 'Add event' })
  expect(add.disabled).toBe(true)
  type(about.getByLabelText('What is it?'), 'Night train')
  expect(add.disabled).toBe(false)
  type(about.getByLabelText('To'), '06:30')
  expect(about.getByText('It ends the next morning, Thursday 24 December.')).toBeTruthy()
  type(about.getByLabelText('To'), about.getByLabelText<HTMLInputElement>('From').value)
  expect(add.disabled).toBe(true)
  type(about.getByLabelText('To'), '23:00')
  fireEvent.click(about.getByRole('button', { name: 'Some days' }))
  fireEvent.click(about.getByRole('button', { name: 'Wednesday' })) // the one that was suggested
  expect(add.disabled).toBe(true)
  fireEvent.click(about.getByRole('button', { name: 'Monday' }))
  expect(add.disabled).toBe(false)
  type(about.getByLabelText('Until, if it ends some day'), '2026-12-25')
  expect(add.disabled).toBe(true)
  expect(about.getByText('None of its days comes before it ends.')).toBeTruthy()
})

test('a birthday: the year can stay empty, and with it the calendar says how old', async () => {
  notifications()
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button('30 December, 1 task'))
  fireEvent.click(await button(/^New event/))
  type(sheet('Event').getByLabelText('What is it?'), 'Ana')
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Birthday' }))
  const about = sheet('Birthday')
  const add = about.getByRole<HTMLButtonElement>('button', { name: 'Add birthday' })
  expect(about.getByLabelText<HTMLInputElement>('Whose is it?').value).toBe('Ana')
  expect(about.getByText('Next on Wednesday, 30 December.')).toBeTruthy()
  expect(about.getByText('Rings each time, next 30 December at 09:00.')).toBeTruthy()

  type(about.getByLabelText('Day'), '29')
  type(about.getByLabelText('Month'), '02')
  expect(about.getByText('Next on Sunday, 28 February. In other years it is on 28 February.')).toBeTruthy()
  type(about.getByLabelText('Year'), '199')
  expect(about.getByText('The year needs all four digits, or none.')).toBeTruthy()
  type(about.getByLabelText('Year'), '1999')
  expect(about.getByText('There is no such day.')).toBeTruthy()
  type(about.getByLabelText('Year'), '2030')
  expect(add.disabled).toBe(true)

  type(about.getByLabelText('Day'), '28')
  type(about.getByLabelText('Month'), '12')
  expect(about.getByText('That day is still to come.')).toBeTruthy()
  type(about.getByLabelText('Year'), '1999')
  expect(about.getByText('Turns 27 on Monday, 28 December.')).toBeTruthy()
  fireEvent.click(add)
  await waitFor(() => expect(wrote).toHaveLength(1))
  expect(wrote[0]).toMatchObject({
    path: '/events',
    body: { kind: 'birthday', title: 'Ana', day: '1999-12-28', last_day: '1999-12-28', repeat_days: 'year', remind: 0, born: 1999, notes: '' },
  })
  expect((await button('Open Ana')).textContent).toContain('Birthday. Turns 27') // its day is shown

  // It is one for all years, so nothing asks which of them is meant.
  fireEvent.click(await button('Open Ana'))
  expect(about.queryByText('It repeats. Change')).toBeNull()
  type(about.getByLabelText('Year'), '')
  fireEvent.click(about.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[1]?.body).toEqual({ day: '2024-12-28', last_day: '2024-12-28', born: null }))
})

test('a reminder: an hour without an end, which is when it rings', async () => {
  notifications()
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button(/^New event/))
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Reminder' }))
  const about = sheet('Reminder')
  expect(about.queryByLabelText('To')).toBeNull()
  expect(about.queryByLabelText('Place')).toBeNull()
  type(about.getByLabelText('Remind me to'), 'Call the bank')
  type(about.getByLabelText('At'), '18:05')
  expect(about.getByText('That time has passed, so it will not ring.')).toBeTruthy()
  type(about.getByLabelText('At'), '19:30')
  expect(about.getByText('Rings today at 19:30.')).toBeTruthy()
  fireEvent.click(about.getByRole('button', { name: 'Every day' }))
  fireEvent.click(about.getByRole('button', { name: 'Add reminder' }))
  await waitFor(() => expect(wrote).toHaveLength(1))
  expect(wrote[0]?.body).toMatchObject({
    ...{ kind: 'reminder', title: 'Call the bank', day: WEDNESDAY, starts_at: '19:30', ends_at: '19:30' },
    ...{ repeat_days: '0123456', remind: 0 },
  })
  const row = await button('Open Call the bank')
  expect(row.textContent).toContain('Reminder. Every day')
  expect(row.textContent).not.toContain('to 19:30')

  // One day of it stays a reminder.
  fireEvent.click(row)
  type(about.getByLabelText('At'), '20:00')
  fireEvent.click(about.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[1]?.body).toMatchObject({ instead: { kind: 'reminder', starts_at: '20:00', ends_at: '20:00', repeat_days: null } }))
})

test('captured as a reminder, it goes on to its hour', async () => {
  await start()
  fireEvent.click(await button(/^Capture\./))
  type(sheet('Capture').getByLabelText('What is it?'), 'Renew the passport')
  fireEvent.click(sheet('Capture').getByRole('button', { name: 'Reminder' }))
  expect(sheet('Reminder').getByLabelText<HTMLInputElement>('Remind me to').value).toBe('Renew the passport')
})

test('an event with notes opens to be read, with its links to tap', async () => {
  const notes = 'Bring the sheet.\nhttps://www.meet.example.com/abc-defg'
  street = { ...street, events: [{ ...LAB, notes }, event('event-walk', { title: 'Walk' })] }
  await start()
  fireEvent.click(await button('Open Database lab'))
  const read = sheet('Notes')
  expect(read.getByText('Wednesday, 23 December, 14:00 to 16:00')).toBeTruthy()
  const link = read.getByRole<HTMLAnchorElement>('link', { name: 'meet.example.com/abc-defg' })
  expect([link.getAttribute('href'), link.target]).toEqual(['https://www.meet.example.com/abc-defg', '_blank'])
  fireEvent.click(read.getByRole('button', { name: 'Edit' }))
  fireEvent.click(sheet('Event').getByRole('button', { name: 'All' }))
  expect(sheet('Event').getByLabelText<HTMLTextAreaElement>('Notes and links').value).toBe(notes)
  type(sheet('Event').getByLabelText('Notes and links'), '')
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[0]).toMatchObject({ path: '/events/event-lab', body: { notes: '' } }))
  fireEvent.click(await button('Open Walk')) // nothing to read, so it is the form at once
  expect(sheet('Event').getByRole('heading', { name: 'Edit event' })).toBeTruthy()
})

test('in the calendar a new event may turn out to be a task, with its words and its day', async () => {
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button('29 December, 1 task'))
  fireEvent.click(await button(/^New event/))
  type(sheet('Event').getByLabelText('What is it?'), 'Problem set 4')
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Task' }))
  expect(sheet('Task').getByLabelText<HTMLInputElement>('What needs doing?').value).toBe('Problem set 4')
  fireEvent.click(sheet('Task').getByRole('button', { name: 'Add task' }))
  expect(await button('29 December, 2 tasks')).toBeTruthy()
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ subject: 'Problem set 4', due: '2026-12-29' }))
})

test('a day by the clock: the plan, the work and the meals, and back from a task to the same day', async () => {
  const worked = { subtask_id: null, note: '', actor: 'human' }
  street = {
    ...street,
    events: [event('event-dsa', { title: 'DSA lecture', day: '2026-12-22', last_day: '2026-12-22', starts_at: '10:00', ends_at: '11:00' })],
    done: [{ task_id: 'task-read', day: '2026-12-22' }],
    sessions: [
      {
        ...{ id: 'session-1', task_id: 'task-read', day: '2026-12-22', ...worked },
        started_at: new Date(2026, 11, 23, 0, 30).toISOString(), // after midnight, still Tuesday
        ended_at: new Date(2026, 11, 23, 1, 15).toISOString(),
      },
    ],
  }
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await screen.findByRole('tab', { name: 'Day' }))
  fireEvent.click(await button('The day before'))
  expect(screen.getByRole('heading', { level: 1, name: 'Yesterday' })).toBeTruthy()
  expect(await button('DSA lecture, 10:00 to 11:00')).toBeTruthy()
  fireEvent.click(await button('Read 30 pages, 00:30 to 01:15'))
  expect(location.pathname).toMatch('/task/task-read')
  fireEvent.click(await button('Back to Calendar'))
  expect(screen.getByRole('heading', { level: 1, name: 'Yesterday' })).toBeTruthy()
})

test('work on a subtask says which one, by the clock and under its task', async () => {
  const at = (hour: number, minute = 0) => new Date(2026, 11, 23, hour, minute).toISOString()
  street = {
    ...street,
    subtasks: [{ id: 'step-6', task_id: 'task-read', name: 'Chapter 6', done_on: null, actor: 'human' }],
    sessions: [{ id: 's-1', task_id: 'task-read', subtask_id: 'step-6', day: WEDNESDAY, started_at: at(9), ended_at: at(10, 25), note: '', actor: 'human' }],
  }
  history.replaceState(null, '', '/calendar')
  await start()
  expect(await screen.findByText(/1 h 25 min on Chapter 6$/)).toBeTruthy()
  fireEvent.click(await screen.findByRole('tab', { name: 'Day' }))
  const block = await button('Read 30 pages, Chapter 6, 09:00 to 10:25')
  expect(Array.from(block.children, ({ textContent }) => textContent)).toEqual(['Read 30 pages', 'Chapter 6', '1 h 25 min'])
})

test('a day with work on a task that was not finished lists it', async () => {
  const at = (hour: number) => new Date(2026, 11, 22, hour).toISOString()
  const session = { id: 's-1', task_id: 'task-eggs', subtask_id: 'step-1', day: '2026-12-22', started_at: at(9), ended_at: at(10), note: '', actor: 'human' }
  street = {
    ...street,
    subtasks: [{ id: 'step-1', task_id: 'task-eggs', name: 'Find a shop', done_on: null, actor: 'human' }],
    sessions: [session, { ...session, id: 's-2', ended_at: at(11) }],
  }
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button(/^22 December/))
  expect(await screen.findByText('3 h on Find a shop')).toBeTruthy()
  expect(screen.queryByText('Nothing is known of this day.')).toBeNull()
})

test('turned back to a month long past, it asks for what was done then', async () => {
  const then = { day: '2026-10-05', task_id: 'task-library', subject: 'Return library books' }
  past = { done: [then], sessions: [] }
  history.replaceState(null, '', '/calendar')
  await start()
  await button('23 December, 2 tasks')
  fireEvent.click(await button('The month before'))
  fireEvent.click(await button('The month before'))
  fireEvent.click(await button('5 October, 1 task'))
  // It is not among the app's own tasks any more, so there is nothing to open.
  expect(screen.getByText('Return library books').closest('button')?.disabled).toBe(true)
  fireEvent.click(await button('Today'))
  expect(screen.getByRole('heading', { level: 1, name: 'December' })).toBeTruthy()
})

test('the list: what comes up, and anything found by a word in it', async () => {
  const exam = event('event-exam', { title: 'Compilers exam', day: '2026-11-20', last_day: '2026-11-20', label: 'College' })
  street = { ...street, events: [LAB, exam] }
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await screen.findByRole('tab', { name: 'List' }))
  expect(screen.getAllByRole('button', { name: 'Open Database lab' })).toHaveLength(2) // today and in a week
  fireEvent.click(await button('Show two more weeks'))
  expect(screen.getAllByRole('button', { name: 'Open Database lab' })).toHaveLength(4)
  type(screen.getByRole('searchbox'), 'COLLEGE')
  expect(within(screen.getByRole('region', { name: 'Coming' })).getAllByRole('button')).toHaveLength(1)
  expect(within(screen.getByRole('region', { name: 'Earlier' })).getByText(/^20 November/)).toBeTruthy()
  type(screen.getByRole('searchbox'), 'gibberish')
  expect(screen.getByText('Nothing has these words in it.')).toBeTruthy()
})

test('on a PC the month has names in it, and each kind can be left out, for good', async () => {
  wide = true
  street = { ...street, events: [LAB] }
  history.replaceState(null, '', '/calendar')
  await start()
  await button('Open 23 December, 1 event, 2 tasks')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Tasks' }))
  expect(await button('Open 23 December, 1 event')).toBeTruthy()
  cleanup()
  await start()
  fireEvent.click(await button('Open 23 December, 1 event'))
  expect(screen.getByRole('tab', { name: 'Day' }).getAttribute('aria-selected')).toBe('true')
  expect(screen.getByRole('heading', { name: 'Wednesday, 23 December' })).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Tasks' })).toBeNull()
})

test('captured as an event: it goes on to its hours, then is one tap away in the calendar', async () => {
  await start()
  fireEvent.click(await button(/^Capture\./))
  type(sheet('Capture').getByLabelText('What is it?'), 'Movie night')
  fireEvent.click(sheet('Capture').getByRole('button', { name: 'Event' }))
  type(sheet('Event').getByLabelText('Day'), '2026-12-28')
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Add event' }))
  expect(await screen.findByText('In the calendar, 28 December.')).toBeTruthy()
  fireEvent.click(await button('Open'))
  expect(location.pathname).toBe('/calendar')
  expect(await button('Open Movie night')).toBeTruthy()
})

const GYM: Activity = {
  ...{ id: 'activity-gym', kind: 'trained', title: 'Gym', day: '2026-12-21', starts_at: '18:00', ends_at: '19:10' },
  ...{ place: 'Cult', habit_id: null, actor: 'human' },
}
const field = (of: string, name: string) => sheet(of).getByLabelText<HTMLInputElement>(name)

test('an activity: it has just ended, and what was done before is two taps away', async () => {
  street = { ...street, activities: [GYM] }
  history.replaceState(null, '', '/calendar')
  await start() // 18:10
  fireEvent.click(await button(/^New event/))
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Activity' }))
  expect(['Day', 'From', 'To'].map((name) => field('Activity', name).value)).toEqual([WEDNESDAY, '17:10', '18:10'])
  expect(sheet('Activity').getByLabelText('What did you watch?')).toBeTruthy()
  fireEvent.click(sheet('Activity').getByRole('button', { name: 'Trained' }))
  fireEvent.click(within(sheet('Activity').getByRole('group', { name: 'The same as before' })).getByRole('button', { name: 'Gym' }))
  expect(field('Activity', 'Place').value).toBe('Cult')
  type(field('Activity', 'From'), '16:40')
  expect(field('Activity', 'To').value).toBe('18:10') // only the start was wrong
  expect(sheet('Activity').getByText('1 h 30 min')).toBeTruthy()
  fireEvent.click(sheet('Activity').getByRole('button', { name: 'Log activity' }))

  expect(await button('23 December, 1 activity, 2 tasks')).toBeTruthy()
  const row = (await button('Open Gym')).textContent
  expect(row).toBe('16:4018:10GymTrained. 1 h 30 min. Cult')
  await waitFor(() => expect(wrote).toHaveLength(1))
  expect(wrote[0]).toMatchObject({
    path: '/activities',
    body: { kind: 'trained', title: 'Gym', day: WEDNESDAY, starts_at: '16:40', ends_at: '18:10', place: 'Cult', habit_id: 'habit-gym' },
  })
  expect(street.habits[0]?.days).toEqual([WEDNESDAY]) // the habit of the same name
})

test('an activity of the day before: past midnight, or only the day', async () => {
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button('22 December'))
  fireEvent.click(await button(/^New event/))
  type(field('Event', 'What is it?'), 'Dune')
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Activity' }))
  expect([field('Activity', 'What did you watch?').value, field('Activity', 'Day').value]).toEqual(['Dune', '2026-12-22'])
  type(field('Activity', 'From'), '23:00')
  type(field('Activity', 'To'), '01:30')
  expect(sheet('Activity').getByText('2 h 30 min, until Wednesday 23 December')).toBeTruthy()
  fireEvent.click(sheet('Activity').getByRole('button', { name: 'Only the day' }))
  fireEvent.click(sheet('Activity').getByRole('button', { name: 'Log activity' }))
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ title: 'Dune', day: '2026-12-22', starts_at: null, ends_at: null }))

  fireEvent.click(await button('Open Dune'))
  type(field('Activity', 'What did you watch?'), 'Dune 2')
  fireEvent.click(sheet('Activity').getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[1]).toMatchObject({ method: 'PATCH', body: { title: 'Dune 2' } }))
  fireEvent.click(await button('Open Dune 2'))
  fireEvent.click(sheet('Activity').getByRole('button', { name: 'Delete' }))
  expect(await screen.findByText('Deleted Dune 2.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Open Dune 2' })).toBeNull()
})

test('what is still to come cannot be logged', async () => {
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button('26 December, 1 task'))
  fireEvent.click(await button(/^New event/))
  type(field('Event', 'What is it?'), 'Dune')
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Activity' }))
  expect(field('Activity', 'Day').value).toBe(WEDNESDAY)
  const log = sheet('Activity').getByRole<HTMLButtonElement>('button', { name: 'Log activity' })
  expect(log.disabled).toBe(false)
  type(field('Activity', 'From'), '20:00')
  expect(log.disabled).toBe(true)
  expect(sheet('Activity').getByText('That is still to come. What is planned is an event.')).toBeTruthy()
  type(field('Activity', 'Day'), '2026-12-22')
  expect(log.disabled).toBe(false)
})

test('captured as an activity: a known name is of its own kind', async () => {
  street = { ...street, activities: [GYM] }
  await start()
  fireEvent.click(await button(/^Capture\./))
  type(sheet('Capture').getByLabelText('What is it?'), 'gym')
  fireEvent.click(sheet('Capture').getByRole('button', { name: 'Activity' }))
  expect(field('Activity', 'What did you train?').value).toBe('gym')
  fireEvent.click(sheet('Activity').getByRole('button', { name: 'Log activity' }))
  fireEvent.click(await button('Open'))
  expect(await button('23 December, 1 activity, 2 tasks')).toBeTruthy()
})

test('on a PC an activity has its name in the month, a filled block on its day, and can be left out', async () => {
  wide = true
  street = { ...street, activities: [GYM, { ...GYM, id: 'activity-walk', kind: 'other', title: 'Walk', starts_at: null, ends_at: null }] }
  history.replaceState(null, '', '/calendar')
  await start()
  expect(await button('Gym')).toBeTruthy()
  fireEvent.click(await button('Open 21 December, 2 activities'))
  const block = await button('Gym, 18:00 to 19:10')
  expect(block.className).toBe('block worked')
  expect(screen.getAllByRole('button', { name: /Walk/ })).toHaveLength(2) // above the hours and in the lists
  fireEvent.click(screen.getByRole('checkbox', { name: 'Activities' }))
  expect(screen.queryByRole('button', { name: /Gym|Walk/ })).toBeNull()
})

test('which habit an activity counts for goes by its name, until one is chosen', async () => {
  street = { ...street, activities: [{ ...GYM, id: 'activity-run', title: 'Run', habit_id: 'habit-read' }] }
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button(/^New event/))
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Activity' }))
  const chosen = () => within(sheet('Activity').getByRole('group', { name: 'Counts for a habit' })).getByRole('button', { pressed: true }).textContent
  expect(chosen()).toBe('None')
  type(field('Activity', 'What did you watch?'), 'gym')
  expect(chosen()).toBe('Gym')
  type(field('Activity', 'What did you watch?'), 'Run')
  expect(chosen()).toBe('Reading')
  fireEvent.click(sheet('Activity').getByRole('button', { name: 'None' }))
  type(field('Activity', 'What did you watch?'), 'Gym')
  expect(chosen()).toBe('None')
  fireEvent.click(sheet('Activity').getByRole('button', { name: 'Log activity' }))
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ title: 'Gym', habit_id: null }))
  expect(street.habits[0]?.days).toEqual([])
})

test('after midnight, with only the day, it was still the evening before', async () => {
  history.replaceState(null, '', '/calendar')
  await start(new Date(2026, 11, 24, 1, 30))
  fireEvent.click(await button(/^New event/))
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Activity' }))
  expect(field('Activity', 'Day').value).toBe('2026-12-24') // from 00:30
  fireEvent.click(sheet('Activity').getByRole('button', { name: 'Only the day' }))
  expect(field('Activity', 'Day').value).toBe(WEDNESDAY)
})

const byTheClock = (day: string) => within(screen.getByRole('group', { name: `${day}, by the clock` }))
const lecture = () => event('event-dsa', { title: 'DSA lecture', day: '2026-12-21', last_day: '2026-12-21', repeat_days: '02', starts_at: '10:00', ends_at: '11:00' })

test('three days on the phone, turned by three, and one of them opened', async () => {
  street = { ...street, events: [lecture(), event('event-trip', { title: 'Trip', day: '2026-12-24', last_day: '2026-12-25' })] }
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await screen.findByRole('tab', { name: '3 days' }))
  expect(screen.getAllByRole('button', { name: /^Open \w+, \d+ December$/ }).map(({ textContent }) => textContent)).toEqual(['Wed23', 'Thu24', 'Fri25'])
  expect(byTheClock('Wednesday, 23 December').getByRole('button', { name: 'DSA lecture, 10:00 to 11:00' })).toBeTruthy()
  expect(byTheClock('Thursday, 24 December').queryByRole('button')).toBeNull()
  expect(screen.getAllByText('Trip')).toHaveLength(2)
  expect(screen.getByText('Buy eggs')).toBeTruthy()
  expect(screen.queryByText('Read 30 pages')).toBeNull() // it would be on every day
  fireEvent.click(await button('The next three days'))
  expect(byTheClock('Monday, 28 December').getByRole('button', { name: /^DSA/ })).toBeTruthy()
  fireEvent.click(await button('The three days before'))
  fireEvent.click(screen.getAllByText('Trip')[1] as HTMLElement) // too small to hit, so all of it opens the day
  expect(screen.getByRole('tab', { name: 'Day' }).getAttribute('aria-selected')).toBe('true')
  expect(screen.getByText('Friday 25 December')).toBeTruthy()
})

test('a week on a PC: Monday to Sunday, turned by week, with a new event on the day and hour that was clicked', async () => {
  wide = true
  street = { ...street, events: [lecture(), event('event-trip', { title: 'Trip', day: '2026-12-24', last_day: '2026-12-25' })], activities: [GYM] }
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await screen.findByRole('tab', { name: 'Week' }))
  expect(screen.getByRole('heading', { name: '21 to 27 December' })).toBeTruthy()
  expect(byTheClock('Monday, 21 December').getAllByRole('button').map((one) => one.getAttribute('aria-label'))).toEqual([
    'DSA lecture, 10:00 to 11:00',
    'Gym, 18:00 to 19:10',
  ])
  const friday = screen.getByRole('group', { name: 'Friday, 25 December, by the clock' })
  friday.getBoundingClientRect = () => ({ top: 0, height: 1400 }) as DOMRect // 08:00 to 22:00
  fireEvent.click(friday, { clientY: 660 })
  expect([field('Event', 'Day').value, field('Event', 'From').value]).toEqual(['2026-12-25', '14:30'])
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Close' }))
  fireEvent.click(screen.getAllByRole('button', { name: 'Trip' })[1] as HTMLElement)
  expect(field('Event', 'What is it?').value).toBe('Trip')
  expect(screen.getByRole('tab', { name: 'Week', hidden: true }).getAttribute('aria-selected')).toBe('true') // and not its day
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Save' }))
  fireEvent.click(await button('The next week'))
  expect(screen.getByRole('heading', { name: '28 December to 3 January' })).toBeTruthy()
  fireEvent.click(await button('Go to 9 December'))
  expect(screen.getByRole('heading', { name: '7 to 13 December' })).toBeTruthy()
  fireEvent.click(await button('Open Tuesday, 8 December'))
  expect(screen.getByRole('heading', { name: 'Tuesday, 8 December' })).toBeTruthy()
})

test('three days that go on beyond the weeks of their month are asked for whole', async () => {
  const asked: string[] = []
  const real = fetch
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    asked.push(url)
    return real(url, init)
  })
  history.replaceState(null, '', '/calendar')
  await start(new Date(2027, 2, 31, 18, 10)) // February 2027 ends on a Sunday
  fireEvent.click(await button('The month before'))
  fireEvent.click(await button(/^28 February/))
  fireEvent.click(await screen.findByRole('tab', { name: '3 days' }))
  await waitFor(() => expect(asked.filter((url) => url.includes('/past')).at(-1)).toMatch(/first=2027-02-28&last=2027-03-02/))
})

const SET = { id: 'task-set', subject: 'Problem set', due: WEDNESDAY, repeat_days: null, starts_at: '19:00', ends_at: '20:30', actor: 'human' }

test('a task is planned for an hour, and says so', async () => {
  await start()
  fireEvent.click(await button('Open Buy eggs'))
  fireEvent.click(await button('Edit'))
  const about = sheet('Task')
  expect(about.queryByLabelText('From')).toBeNull()
  fireEvent.click(about.getByRole('button', { name: 'Today' }))
  fireEvent.click(about.getByRole('button', { name: 'From and to' }))
  type(about.getByLabelText('From'), '19:30')
  expect(about.getByLabelText<HTMLInputElement>('To').value).toBe('20:30') // as long as before
  type(about.getByLabelText('To'), '19:30')
  expect(about.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(true)
  type(about.getByLabelText('To'), '20:15')
  fireEvent.click(about.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[0]?.body).toEqual({ due: WEDNESDAY, starts_at: '19:30', ends_at: '20:15' }))
  expect(await screen.findByText(/19:30 to 20:15/)).toBeTruthy()
  fireEvent.click(await button('Edit'))
  fireEvent.click(sheet('Task').getByRole('button', { name: 'Any time' }))
  fireEvent.click(sheet('Task').getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote[1]?.body).toEqual({ starts_at: null, ends_at: null }))
})

test('a clicked hour goes along when a new event turns out to be a task; after midnight it is late the day before', async () => {
  wide = true
  street = { ...street, tasks: [SET, { ...SET, id: 'task-late', subject: 'Read on', starts_at: '00:30', ends_at: '01:00' }] }
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await screen.findByRole('tab', { name: 'Week' }))
  expect(byTheClock('Wednesday, 23 December').getAllByRole('button').map((one) => one.getAttribute('aria-label'))).toEqual([
    'Problem set, 19:00 to 20:30',
    'Read on, 00:30 to 01:00',
  ])
  const friday = screen.getByRole('group', { name: 'Friday, 25 December, by the clock' })
  friday.getBoundingClientRect = () => ({ top: 0, height: 1700 }) as DOMRect // 08:00 to 01:00
  fireEvent.click(friday, { clientY: 1650 })
  expect([field('Event', 'Day').value, field('Event', 'From').value]).toEqual(['2026-12-26', '00:30'])
  type(field('Event', 'What is it?'), 'Tidy up')
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Task' }))
  expect([field('Task', 'Date').value, field('Task', 'From').value, field('Task', 'To').value]).toEqual(['2026-12-25', '00:30', '01:30'])
  fireEvent.click(sheet('Task').getByRole('button', { name: 'Event' }))
  expect(field('Event', 'Day').value).toBe('2026-12-26')
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Task' }))
  fireEvent.click(sheet('Task').getByRole('button', { name: 'Add task' }))
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ subject: 'Tidy up', due: '2026-12-25', starts_at: '00:30', ends_at: '01:30' }))
})

/** The week on a PC, where every column is 100 wide, and an hour 100 high from 08:00 on. */
async function weekToDragIn() {
  wide = true
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await screen.findByRole('tab', { name: 'Week' }))
  screen.getAllByRole('group', { name: /by the clock$/ }).forEach((column, n) => {
    column.getBoundingClientRect = () => {
      const height = (Number(column.dataset.last) - Number(column.dataset.first)) * 100
      return { left: n * 100, right: n * 100 + 100, top: 0, bottom: height, height } as DOMRect
    }
  })
}
/** Pressed at its top edge, moved, and let go there. */
function drag(block: HTMLElement, x: number, y: number, pointerType = 'mouse') {
  fireEvent.pointerDown(block, { pointerType, button: 0, clientX: 0, clientY: 0 })
  fireEvent.pointerMove(window, { clientX: x, clientY: y })
  return () => {
    fireEvent.pointerUp(window, { clientX: x, clientY: y })
    fireEvent.click(block)
  }
}

test('with a mouse an event is dragged to another day and hour, of a series only that one, and it can be undone', async () => {
  street = { ...street, events: [lecture()] }
  await weekToDragIn()
  const monday = byTheClock('Monday, 21 December')
  const drop = drag(monday.getByRole('button', { name: /^DSA/ }), 350, 608)
  const thursday = byTheClock('Thursday, 24 December')
  expect(thursday.getByText('14:00 to 15:00')).toBeTruthy()
  const column = screen.getByRole('group', { name: 'Thursday, 24 December, by the clock' })
  const { left, right, height } = column.getBoundingClientRect()
  column.getBoundingClientRect = () => ({ left, right, top: -200, bottom: height - 200, height }) as DOMRect
  fireEvent.scroll(window) // two hours further
  expect(thursday.getByText('16:00 to 17:00')).toBeTruthy()
  drop()
  expect(screen.queryByRole('heading', { name: 'Edit event' })).toBeNull() // letting go is not a click
  expect(byTheClock('Thursday, 24 December').getByRole('button', { name: 'DSA lecture, 16:00 to 17:00' })).toBeTruthy()
  expect(monday.queryByRole('button', { name: /^DSA/ })).toBeNull()
  expect(await screen.findByText('Moved to 24 December, 16:00: DSA lecture.')).toBeTruthy()
  fireEvent.click(await button('Undo'))
  expect(await monday.findByRole('button', { name: 'DSA lecture, 10:00 to 11:00' })).toBeTruthy()
  expect(byTheClock('Wednesday, 23 December').getByRole('button', { name: /^DSA/ })).toBeTruthy()
  expect(wrote).toEqual([])
})

test('a task of the day is dropped onto an hour; a finger, Esc and a day that is over leave it where it is', async () => {
  await weekToDragIn()
  const eggs = () => screen.getByText('Buy eggs')
  drag(eggs(), 450, 100, 'touch')
  expect(screen.queryByText('09:00 to 10:00')).toBeNull()
  const drop = drag(eggs(), 450, 100)
  fireEvent.keyDown(window, { key: 'Escape' })
  drop()
  drag(eggs(), 50, 100)()
  expect(screen.queryByText(/^Moved to/)).toBeNull()
  drag(eggs(), 450, 100)()
  expect(byTheClock('Friday, 25 December').getByRole('button', { name: 'Buy eggs, 09:00 to 10:00' })).toBeTruthy()
  expect(await screen.findByText('Moved to 25 December, 09:00: Buy eggs.')).toBeTruthy()
})

const RAJMA: PlannedMeal = { id: 'plan-rajma', day: WEDNESDAY, at: '20:00', text: 'Rajma rice', actor: 'human' }

test('a meal is planned on Food, and is in the calendar on its day', async () => {
  await start()
  fireEvent.click(await button(/kcal today\. Open Food$/))
  fireEvent.click(await button('Plan a meal'))
  const about = sheet('Planned meal')
  const add = about.getByRole<HTMLButtonElement>('button', { name: 'Plan meal' })
  expect(add.disabled).toBe(true)
  type(about.getByLabelText('What will you eat?'), ' Dosa ')
  fireEvent.click(about.getByRole('button', { name: 'Tomorrow' }))
  fireEvent.click(about.getByRole('button', { name: 'At an hour' }))
  type(about.getByLabelText('Around'), '20:30')
  fireEvent.click(add)
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'POST', path: '/planned-meals', body: { text: 'Dosa', day: '2026-12-24', at: '20:30' } }]))
  expect((await button('Open Dosa')).textContent).toBe('DosaTomorrow, 20:30')
  expect(screen.queryByRole('button', { name: 'Dosa: eaten' })).toBeNull() // not before its day
  cleanup()

  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button(/^24 December/))
  expect(await screen.findByText('1 planned')).toBeTruthy()
  fireEvent.click(await button('Open Dosa'))
  const again = sheet('Planned meal')
  expect(again.queryByRole('button', { name: 'I have eaten it' })).toBeNull()
  fireEvent.click(again.getByRole('button', { name: 'Any time' }))
  fireEvent.click(again.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(wrote.at(-1)).toMatchObject({ method: 'PATCH', body: { at: null } }))
})

test('eaten: one tap on Today makes it a meal, and that can be taken back', async () => {
  street = { ...LIVED_IN, planned_meals: [RAJMA] }
  await start()
  fireEvent.click(await button('Rajma rice: eaten'))
  await waitFor(() => expect(wrote).toMatchObject([{ method: 'PUT', path: '/planned-meals/plan-rajma/eaten', body: { day: WEDNESDAY } }]))
  expect(screen.queryByRole('button', { name: 'Rajma rice: eaten' })).toBeNull()
  expect(await button(/^Rajma rice1 estimating/)).toBeTruthy()
  fireEvent.click(await button('Undo'))
  expect(await button('Rajma rice: eaten')).toBeTruthy()
  await waitFor(() => expect(street).toMatchObject({ meals: [], planned_meals: [{ day: WEDNESDAY, at: '20:00', text: 'Rajma rice' }] }))
})

test('eaten, but something else: the words are changed first', async () => {
  street = { ...LIVED_IN, planned_meals: [RAJMA] }
  history.replaceState(null, '', '/food')
  await start()
  fireEvent.click(await button('Open Rajma rice'))
  type(sheet('Planned meal').getByLabelText('What will you eat?'), 'Rajma, 2 rotis')
  fireEvent.click(sheet('Planned meal').getByRole('button', { name: 'I have eaten it' }))
  await waitFor(() => expect(wrote.map(({ method }) => method)).toEqual(['PATCH', 'PUT']))
  expect(street).toMatchObject({ planned_meals: [], meals: [{ text: 'Rajma, 2 rotis', day: WEDNESDAY }] })
})

test('in the calendar an empty hour may become a meal', async () => {
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await button('29 December, 1 task'))
  fireEvent.click(await button(/^New event/))
  type(sheet('Event').getByLabelText('What is it?'), 'Poha')
  fireEvent.click(sheet('Event').getByRole('button', { name: 'Meal' }))
  expect(sheet('Planned meal').getByLabelText<HTMLTextAreaElement>('What will you eat?').value).toBe('Poha')
  fireEvent.click(sheet('Planned meal').getByRole('button', { name: 'Plan meal' }))
  await waitFor(() => expect(wrote).toMatchObject([{ path: '/planned-meals', body: { text: 'Poha', day: '2026-12-29', at: null } }]))
  expect(await button('Open Poha')).toBeTruthy()
})

test('planned meals in the week: at their hour or above the hours, and gone with the box for meals', async () => {
  wide = true
  street = { ...LIVED_IN, planned_meals: [RAJMA, { ...RAJMA, id: 'plan-curd', day: '2026-12-25', at: null, text: 'Curd' }] }
  history.replaceState(null, '', '/calendar')
  await start()
  fireEvent.click(await screen.findByRole('tab', { name: 'Week' }))
  const today = within(screen.getByRole('group', { name: 'Wednesday, 23 December, by the clock' }))
  expect(today.getByRole('button', { name: 'Open Rajma rice, planned for 20:00' }).textContent).toBe('Rajma rice')
  const curd = screen.getByRole('button', { name: 'Curd' })
  expect(curd.closest('.whole-days')).toBeTruthy()
  fireEvent.click(curd)
  fireEvent.click(sheet('Planned meal').getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Curd' })).toBeNull())
  fireEvent.click(screen.getByRole('checkbox', { name: 'Meals' }))
  expect(today.queryByRole('button', { name: /^Open Rajma rice/ })).toBeNull()
})

test('a planned meal is dragged by its middle, which is where its hour is', async () => {
  street = { ...LIVED_IN, planned_meals: [{ ...RAJMA, at: '13:00' }] }
  await weekToDragIn()
  const meal = () => screen.getByRole('button', { name: /^Open Rajma rice, planned/ })
  meal().getBoundingClientRect = () => ({ top: -11, height: 22 }) as DOMRect // taken at 0, its middle
  drag(meal(), 350, 1190)() // held by its top edge it would be 19:45
  expect(byTheClock('Thursday, 24 December').getByRole('button', { name: 'Open Rajma rice, planned for 20:00' })).toBeTruthy()
  expect(await screen.findByText('Moved to 24 December, 20:00: Rajma rice.')).toBeTruthy()
})
