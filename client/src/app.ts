import { App as Phone } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { useEffect, useState, useSyncExternalStore } from 'react'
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

export const PLACES = ['today', 'habits'] as const
export type Place = (typeof PLACES)[number]

const placeNow = (): Place => PLACES.find((place) => location.pathname === `/${place}`) ?? 'today'

export function usePlace(): [Place, (place: Place) => void] {
  const [place, setPlace] = useState(placeNow)
  useEffect(() => {
    const look = () => setPlace(placeNow())
    window.addEventListener('popstate', look)
    return () => window.removeEventListener('popstate', look)
  }, [])
  const go = (next: Place) => {
    if (next === place) return
    history.pushState(null, '', next === 'today' ? '/' : `/${next}`)
    setPlace(next)
    window.scrollTo(0, 0)
  }
  return [place, go]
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
