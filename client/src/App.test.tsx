import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { apply, EMPTY, type Op, type Street } from './street/ops'

const WEDNESDAY = '2026-12-23'
const READ = { id: 'task-read', subject: 'Read 30 pages', due: '2026-12-01', repeat_days: '0123456', actor: 'human' }
const LIVED_IN: Street = {
  tasks: [READ, { id: 'task-eggs', subject: 'Buy eggs', due: '2026-12-22', repeat_days: null, actor: 'human' }],
  done: [],
  habits: [
    { id: 'habit-gym', name: 'Gym', per_week: 4, task_id: null, position: 0, actor: 'human', days: [] },
    { id: 'habit-read', name: 'Reading', per_week: 7, task_id: 'task-read', position: 1, actor: 'human', days: [] },
  ],
  next_position: 2,
}

let street: Street
let refuse = false
let wrote: { method: string; path: string; body: unknown }[]

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** The browser's way in: a cookie that is already there. */
function answer(url: string, { method = 'GET', body }: RequestInit = {}) {
  const path = url.replace('/api', '')
  if (path === '/state') return json(street)
  wrote.push({ method, path, body: typeof body === 'string' ? JSON.parse(body) : undefined })
  if (refuse) return json({ detail: 'This task was deleted.' }, 404)
  const [, kind, id = '', , day = ''] = path.split('/')
  if (path.includes('/done/')) street = apply(street, { do: 'tick-task', id, day, on: method === 'PUT' })
  else if (path.includes('/ticks/')) street = apply(street, { do: 'tick-habit', id, day, on: method === 'PUT' })
  else if (method === 'POST') {
    const made: unknown = JSON.parse(String(body))
    street = apply(street, (kind === 'tasks' ? { do: 'add-task', task: made } : { do: 'add-habit', habit: made }) as Op)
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
const button = (name: string | RegExp) => screen.findByRole('button', { name })

beforeEach(async () => {
  street = LIVED_IN
  refuse = false
  wrote = []
  history.replaceState(null, '', '/')
  const { IDBFactory } = await import('fake-indexeddb')
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => Promise.resolve(answer(url, init)))
  vi.stubGlobal('scrollTo', () => undefined)
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
  Object.defineProperty(navigator, 'storage', { configurable: true, value: { persist: () => Promise.resolve(true) } })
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

test('a new task is on the list at once, and the sheet is empty the next time', async () => {
  await start()
  fireEvent.click(await button(/^Add task\. Hold/))
  const sheet = screen.getByRole('dialog', { name: 'Task' })
  const save = within(sheet).getByRole<HTMLButtonElement>('button', { name: 'Add task' })
  expect(save.disabled).toBe(true)
  fireEvent.change(within(sheet).getByLabelText('What needs doing?'), { target: { value: '  Call the bank ' } })
  fireEvent.click(save)
  expect(await button('Mark Call the bank done')).toBeTruthy()
  await waitFor(() => expect(wrote[0]?.body).toMatchObject({ subject: 'Call the bank', due: WEDNESDAY, repeat_days: null }))
  fireEvent.click(await button(/^Add task\. Hold/))
  expect(within(sheet).getByLabelText<HTMLInputElement>('What needs doing?').value).toBe('')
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
  fireEvent.click(await button('Change Buy eggs'))
  fireEvent.click(await button('Delete'))
  expect(await screen.findByText('Deleted Buy eggs.')).toBeTruthy()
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

test('Habits: the round button ticks the next habit until none are left', async () => {
  await start()
  fireEvent.click(await button(/^Gym.*Open Habits$/))
  expect(location.pathname).toBe('/habits')
  fireEvent.click(await button('Tick Gym. Hold to switch screens'))
  fireEvent.click(await button('Tick Reading. Hold to switch screens'))
  expect(await screen.findByText('2 of 2 today', { selector: '.note' })).toBeTruthy()
  await waitFor(() => expect(street.done).toEqual([{ task_id: 'task-read', day: WEDNESDAY }]))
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
