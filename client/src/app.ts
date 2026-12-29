import { App as Phone } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { dayOf, dayToEnd, isDay, type Day } from './street/days'
import type { Change } from './street/ops'
import { askServer, askServerFile } from './street/server'
import { deviceStorage } from './street/storage'
import { Store } from './street/store'

/** In the phone app the screens come with the app, so the server's address has to be spelled out. */
export const onPhone = Capacitor.isNativePlatform()
/** The app on a PC, client/pc. Its window hands requests on to the server, so they stay on this address. */
const inWindow = location.protocol === 'app:'
export const SERVER = onPhone ? (import.meta.env.VITE_SERVER ?? 'https://oikos.yalt8826.com') : ''

export const store = new Store({
  storage: deviceStorage(),
  ask: askServer(SERVER),
  askFile: askServerFile(SERVER),
  askNews: askServer(SERVER, 30_000),
  keep: onPhone || inWindow ? 'token' : 'cookie',
})

export function useView() {
  return useSyncExternalStore(store.subscribe, store.getView)
}

/** From this width on a page is laid out in columns. The stylesheets have the same number. */
const WIDE = '(min-width: 1024px)'
const watchWidth = (onChange: () => void) => {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
export const useWide = () => useSyncExternalStore(watchWidth, () => window.matchMedia(WIDE).matches)

const watchSight = (onChange: () => void) => {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}
/** Whether the app is on the screen, not behind another one or in a pocket. */
const useInSight = () => useSyncExternalStore(watchSight, () => document.visibilityState === 'visible')

/** Catches up when the app is opened again or the connection returns, and follows along while it is open. */
export function useKeepingUp() {
  useEffect(() => {
    void navigator.storage.persist() // asks the device not to clear our copy when space is short
    void store.open()
    const sync = () => {
      if (document.visibilityState === 'visible' && store.view.phase === 'ready') void store.sync()
    }
    if (!onPhone) window.addEventListener('focus', sync)
    window.addEventListener('online', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.removeEventListener('focus', sync)
      window.removeEventListener('online', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  // In its own window on a PC it hears of new events also while that is minimised, to ring for them.
  const inSight = useInSight() || inWindow
  const ready = useView().phase === 'ready'
  useEffect(() => {
    if (!ready || !inSight) return
    const closed = new AbortController()
    void store.follow(closed.signal)
    return () => closed.abort()
  }, [ready, inSight])
}

const watchDay = (onChange: () => void) => {
  const timer = window.setInterval(onChange, 30_000)
  document.addEventListener('visibilitychange', onChange)
  const stop = store.subscribe(onChange)
  return () => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onChange)
    stop()
  }
}
const ends = () => store.view.street.day_ends
/** The current day, moving on at 04:00 or when it is ended by hand, even while the app is open. */
export const useToday = (): Day => useSyncExternalStore(watchDay, () => dayOf(new Date(), ends()))
/** After midnight: the day that can be ended by hand. */
export const useDayToEnd = (): Day | null => useSyncExternalStore(watchDay, () => dayToEnd(new Date(), ends()))

/** The time, good to half a minute. */
export function useMinutes(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

export const PLACES = ['today', 'calendar', 'tasks', 'habits', 'food', 'notes', 'settings'] as const
export type Place = (typeof PLACES)[number]
export const NAMES: Record<Place, string> = {
  today: 'Today',
  calendar: 'Calendar',
  tasks: 'Tasks',
  habits: 'Habits',
  food: 'Food',
  notes: 'Notes',
  settings: 'Settings',
}
/** The lists of a task, the page of the session that runs now, and what there is to see meanwhile. */
const PARTS = ['subtasks', 'sessions', 'notes', 'now', 'voyage'] as const
export type Part = (typeof PARTS)[number]
/** Where the app is: one of the places, or a page opened from one of them. */
export type Spot =
  | { place: Place }
  | { place: 'agents' }
  /** The apps that are closed during a session. Only on the phone. */
  | { place: 'lock' }
  /** What was eaten on a day that is over. */
  | { place: 'day'; day: Day }
  | { place: 'task'; id: string; part: Part; subtask?: string | undefined }

const pathOf = (spot: Spot) =>
  spot.place === 'today'
    ? '/'
    : spot.place === 'task'
      ? ['/task', spot.id, spot.part, ...(spot.subtask ? [spot.subtask] : [])].join('/')
      : spot.place === 'day'
        ? `/food/${spot.day}`
        : `/${spot.place}`

function spotNow(): Spot {
  const [, first, id, last, subtask] = location.pathname.split('/')
  if (first === 'task' && id) {
    return { place: 'task', id, part: PARTS.find((part) => part === last) ?? 'sessions', subtask }
  }
  if (first === 'agents') return { place: 'agents' }
  if (first === 'lock' && onPhone) return { place: 'lock' }
  if (first === 'food' && id && isDay(id)) return { place: 'day', day: id }
  return { place: PLACES.find((place) => place === first) ?? 'today' }
}

const isPlace = (spot: Spot): spot is { place: Place } => PLACES.some((place) => place === spot.place)

/** Where the app is, a way to go elsewhere, and the place this page was opened from. */
export function usePlace(): [Spot, (spot: Spot) => void, Place] {
  const [spot, setSpot] = useState(spotNow)
  const [from, setFrom] = useState<Place>('today')
  /** How far down that place was, so coming back lands on the same row. */
  const leftAt = useRef(0)
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const look = () => setSpot(spotNow())
    window.addEventListener('popstate', look)
    return () => window.removeEventListener('popstate', look)
  }, [])
  useLayoutEffect(() => {
    window.scrollTo(0, spot.place === from ? leftAt.current : 0)
    if (isPlace(spot)) leftAt.current = 0
  }, [spot, from])
  const go = (next: Spot) => {
    if (pathOf(next) === pathOf(spot)) return
    if (isPlace(spot) && !isPlace(next)) {
      leftAt.current = window.scrollY
      setFrom(spot.place)
    }
    // Looking at another list of a task, or at one of its steps, is not a step to come back to.
    const sameTask = spot.place === 'task' && next.place === 'task'
    history[sameTask ? 'replaceState' : 'pushState'](null, '', pathOf(next))
    setSpot(next)
  }
  return [spot, go, from]
}

/** Closes what is open above a sheet: a photo over the whole screen, or the list of a field. */
function closeAbove(): boolean {
  const photo = document.querySelector<HTMLDialogElement>('dialog[open]')
  if (photo) {
    photo.close()
    return true
  }
  const field = document.activeElement?.closest('option')?.closest('select')
  if (!field) return false
  // There is no call to close a list, but only one popover can be open.
  const other = document.createElement('div')
  other.popover = 'auto'
  document.body.append(other)
  other.showPopover()
  other.remove()
  field.focus({ preventScroll: true })
  return true
}

/** The phone's back button or gesture. Return true when it did something; otherwise the app closes. */
export function useBack(onBack: () => boolean) {
  useEffect(() => {
    if (!onPhone) return
    const listening = Phone.addListener('backButton', () => {
      if (!closeAbove() && !onBack()) void Phone.minimizeApp()
    })
    return () => void listening.then((listener) => listener.remove())
  }, [onBack])
}

const SEEN = 'agents-seen'

/** What agents did since the list of it was last open on this device. */
export function newFromAgents(changes: readonly Change[]) {
  const seen = localStorage.getItem(SEEN) ?? ''
  return changes.filter(({ at, undone_by, routine }) => at > seen && !undone_by && !routine)
}
export function seeAgents([newest]: readonly Change[]) {
  if (newest) localStorage.setItem(SEEN, newest.at)
}

export function buzz(strength: 'light' | 'medium' = 'light') {
  if (onPhone) void Haptics.impact({ style: strength === 'light' ? ImpactStyle.Light : ImpactStyle.Medium })
}
