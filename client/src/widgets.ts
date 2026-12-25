import { App as Phone } from '@capacitor/app'
import { registerPlugin } from '@capacitor/core'
import { useEffect, useEffectEvent } from 'react'
import { onPhone, SERVER, store } from './app'
import { dayOf, type Day } from './street/days'
import { markOf, tickInQueue } from './street/marks'
import type { Op, Street } from './street/ops'
import { cut } from './street/pomodoro'
import { runningSession } from './street/sessions'
import type { Store, View } from './street/store'

/** A tick made on a widget. One that is saved is here only because the app has not seen it yet. */
export type WidgetTick = {
  kind: 'tasks' | 'habits'
  id: string
  day: Day
  on: boolean
  /** When it was made. */
  at: string
  name: string
  state: 'waiting' | 'saved' | 'refused'
}

type Handed = {
  server: string
  token: string | null
  /** The events are not for the widgets, but for the reminders. */
  street: Pick<Street, 'tasks' | 'done' | 'habits' | 'subtasks' | 'day_ends' | 'events'>
  /** The ticks of this day that wait in the app, by the id of their task or habit. */
  marks: Record<string, 'queued' | 'stuck'>
  day: Day
  /** Whether the app has changes to send. The server's data is without them, so a widget doesn't fetch it. */
  waits: boolean
  /** The events that were written in the app since the last time. A reminder of theirs that is past stays silent. */
  written: readonly string[]
}

/** android/app/src/main/java/com/yalt8826/oikos/widgets/WidgetsPlugin.java */
export type WidgetsPlugin = {
  show(handed: Handed): Promise<void>
  forget(): Promise<void>
  ticks(): Promise<{ ticks: WidgetTick[] }>
  took(taken: { ticks: WidgetTick[] }): Promise<void>
  keyboard(): Promise<void>
}
const Widgets = registerPlugin<WidgetsPlugin>('Widgets')

/** Several changes at once, like a tick and its answer, are one drawing. */
export const SETTLE_MS = 300

function handed(view: View, token: string | null, day: Day): Omit<Handed, 'written'> {
  const { queue, street } = view
  const { tasks, done, habits, subtasks, day_ends, events } = street
  const marks: Handed['marks'] = {}
  const mark = (id: string, isDone: boolean, unsent: ReturnType<typeof tickInQueue>) => {
    const is = markOf(isDone, unsent, view)
    if (is === 'queued' || is === 'stuck') marks[id] = is
  }
  const doneToday = new Set(done.filter((one) => one.day === day).map(({ task_id }) => task_id))
  if (queue.length > 0) {
    tasks.forEach(({ id }) => mark(id, doneToday.has(id), tickInQueue(queue, { task: id }, day)))
    habits.forEach(({ id, task_id, days }) =>
      mark(id, days.includes(day), tickInQueue(queue, { task: task_id, habit: id }, day)),
    )
  }
  return { server: SERVER, token, street: { tasks, done, habits, subtasks, day_ends, events }, marks, day, waits: queue.length > 0 }
}

const opOf = ({ kind, id, day, on }: WidgetTick): Op => ({ do: kind === 'tasks' ? 'tick-task' : 'tick-habit', id, day, on })

/**
 * Hands the widgets a copy after every change, and takes over what was ticked on them. While the app
 * is closed they fetch for themselves, so older data never replaces theirs.
 */
export function keepWidgets(of: Store, widgets: WidgetsPlugin) {
  let last = ''
  let hadQueue = false
  let taken = false
  let taking = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const written = new Set<string>()

  const hand = () => {
    const { phase, loaded, fresh, queue } = of.view
    if (phase === 'opening' || taking) return
    if (phase === 'signed-out' && !loaded) {
      if (last !== 'nothing') void widgets.forget()
      last = 'nothing'
      return
    }
    if (phase === 'ready' && !fresh && queue.length === 0 && !hadQueue) return
    hadQueue = queue.length > 0
    const now = handed(of.view, phase === 'ready' ? of.token : null, dayOf(new Date(), of.view.street.day_ends))
    const text = JSON.stringify(now)
    if (text === last) return
    last = text
    void widgets.show({ ...now, written: [...written] })
    written.clear()
  }
  const plan = () => {
    clearTimeout(timer)
    timer = setTimeout(hand, SETTLE_MS)
  }

  /** A finished task needs no timer: as in timer.ts, but it was finished when it was ticked. */
  const stopTimerOf = async ({ kind, id, on, at, name }: WidgetTick) => {
    const { street, pomodoro } = of.view
    const task = kind === 'tasks' ? id : street.habits.find((habit) => habit.id === id)?.task_id
    const begun = street.sessions.find((session) => session.id === pomodoro?.ids[0])?.started_at
    if (on && pomodoro && pomodoro.task_id === task && begun && at >= begun) {
      return of.turn(null, cut(pomodoro, street, at), name)
    }
    const running = runningSession(street)
    if (!on || !running || running.task_id !== task || at < running.started_at) return
    await of.change({ do: 'edit-session', id: running.id, change: { ended_at: at } }, name)
  }

  const takeOver = async () => {
    if (taking || of.view.phase !== 'ready') return
    taken = taking = true
    try {
      const { ticks } = await widgets.ticks()
      for (const tick of ticks) {
        await stopTimerOf(tick)
        if (tick.state === 'saved') await of.learn(opOf(tick))
        else await of.change(opOf(tick), tick.name)
      }
      if (ticks.length > 0) await widgets.took({ ticks })
    } finally {
      taking = false
      last = '' // the widgets went on by themselves meanwhile
      plan()
    }
  }

  const look = () => {
    if (of.view.phase === 'signed-out') taken = false
    if (!taken) void takeOver()
    for (const { op } of of.view.queue) {
      if (op.do === 'add-event') written.add(op.event.id)
      if (op.do === 'edit-event') written.add(op.id)
    }
    plan()
  }
  const seen = () => {
    if (document.visibilityState === 'visible') void takeOver()
  }
  const stop = of.subscribe(look)
  document.addEventListener('visibilitychange', seen)
  look()
  return () => {
    stop()
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', seen)
  }
}

export function useWidgets() {
  useEffect(() => (onPhone ? keepWidgets(store, Widgets) : undefined), [])
}

/** Widgets.java opens the app with such an address, and so do the notifications. */
const OPEN = 'oikos://open/'
let tapped: string | null = null
let tell: (() => void) | null = null
const hear = (url: string | undefined) => {
  if (!url?.startsWith(OPEN)) return
  tapped = url.slice(OPEN.length)
  tell?.()
}
/** For a notification on a PC. */
export const openAt = (path: string) => hear(OPEN + path)
if (onPhone) {
  void Phone.addListener('appUrlOpen', ({ url }) => hear(url))
  void Phone.getLaunchUrl().then((launch) => hear(launch?.url))
}

/** What was tapped on a widget or a notification, like 'new/task', as soon as there is a screen to show it on. */
export function useTapped(onTap: (path: string) => void) {
  const tap = useEffectEvent(onTap)
  useEffect(() => {
    tell = () => {
      const path = tapped
      tapped = null
      if (path !== null) tap(path)
    }
    tell()
    return () => {
      tell = null
    }
  }, [])
}

/** For a sheet opened by a widget: Android shows the keyboard by itself only after a tap in the app. */
export const askForKeyboard = () => void setTimeout(() => void Widgets.keyboard(), 100)
