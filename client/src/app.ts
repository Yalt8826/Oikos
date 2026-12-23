import { App as Phone } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { dayOf, type Day } from './street/days'
import { askServer } from './street/server'
import { deviceStorage } from './street/storage'
import { Store } from './street/store'

/** In the phone app the screens come with the app, so the server's address has to be spelled out. */
export const onPhone = Capacitor.isNativePlatform()
export const SERVER = onPhone ? (import.meta.env.VITE_SERVER ?? 'https://oikos.yalt8826.com') : ''

export const store = new Store({
  storage: deviceStorage(),
  ask: askServer(SERVER),
  keep: onPhone ? 'token' : 'cookie',
})

export function useView() {
  return useSyncExternalStore(store.subscribe, store.getView)
}

/** Catches up whenever the app is opened again or the connection returns. */
export function useKeepingUp() {
  useEffect(() => {
    void navigator.storage.persist() // asks the device not to clear our copy when space is short
    void store.open()
    const sync = () => {
      if (document.visibilityState === 'visible' && store.view.phase === 'ready') void store.sync()
    }
    window.addEventListener('online', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.removeEventListener('online', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
}

/** The current day, moving on at 04:00 even while the app is open. */
export function useToday(): Day {
  const [today, setToday] = useState(() => dayOf(new Date()))
  useEffect(() => {
    const look = () => setToday(dayOf(new Date()))
    const timer = window.setInterval(look, 30_000)
    document.addEventListener('visibilitychange', look)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [])
  return today
}

export const PLACES = ['today', 'habits', 'settings'] as const
export type Place = (typeof PLACES)[number]
/** Where the app is: one of the places, or the page of one task. */
export type Spot = { place: Place } | { place: 'task'; id: string }

const pathOf = (spot: Spot) =>
  spot.place === 'today' ? '/' : spot.place === 'task' ? `/task/${spot.id}` : `/${spot.place}`

function spotNow(): Spot {
  const [, first, id] = location.pathname.split('/')
  if (first === 'task' && id) return { place: 'task', id }
  return { place: PLACES.find((place) => place === first) ?? 'today' }
}

export function usePlace(): [Spot, (spot: Spot) => void] {
  const [spot, setSpot] = useState(spotNow)
  /** Where Today was left for a task, so coming back lands on the same row. */
  const leftAt = useRef(0)
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const look = () => setSpot(spotNow())
    window.addEventListener('popstate', look)
    return () => window.removeEventListener('popstate', look)
  }, [])
  useLayoutEffect(() => {
    window.scrollTo(0, spot.place === 'today' ? leftAt.current : 0)
    if (spot.place !== 'task') leftAt.current = 0
  }, [spot])
  const go = (next: Spot) => {
    if (pathOf(next) === pathOf(spot)) return
    if (next.place === 'task') leftAt.current = window.scrollY
    history.pushState(null, '', pathOf(next))
    setSpot(next)
  }
  return [spot, go]
}

/** The phone's back button or gesture. Return true when it did something; otherwise the app closes. */
export function useBack(onBack: () => boolean) {
  useEffect(() => {
    if (!onPhone) return
    const listening = Phone.addListener('backButton', () => {
      if (!onBack()) void Phone.minimizeApp()
    })
    return () => void listening.then((listener) => listener.remove())
  }, [onBack])
}

export function buzz(strength: 'light' | 'medium' = 'light') {
  if (onPhone) void Haptics.impact({ style: strength === 'light' ? ImpactStyle.Light : ImpactStyle.Medium })
}
