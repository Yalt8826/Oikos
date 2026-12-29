import { useCallback, useEffect, useState } from 'react'
import { onPhone, store } from '../app'
import { endOf, fateOf, turnsUntil } from '../street/pomodoro'
import type { Store, View } from '../street/store'
import { Lock, type Held, type LockPlugin, type LockState } from './plugin'

const A_DAY = 24 * 3600_000

/**
 * The sessions of the last day and all rounds to come. Those that are over are in it too: from their end the phone sees
 * whether one ran as long as it was meant to, or was stopped.
 */
export function heldOf(view: Pick<View, 'street' | 'queue' | 'pomodoro'>, now: number): Held[] {
  const { street, pomodoro } = view
  const nameOf = (id: string) => street.tasks.find((task) => task.id === id)?.subject ?? ''
  const held = new Map<string, Held>()
  for (const { id, task_id, started_at, ended_at } of street.sessions) {
    const to = ended_at === null ? null : Date.parse(ended_at)
    if (to === null || to > now - A_DAY) held.set(id, { id, from: Date.parse(started_at), to, task: nameOf(task_id), round: 0, rounds: 0 })
  }
  if (!pomodoro || fateOf(pomodoro, view) !== 'goes on') return [...held.values()]
  const { ids, rounds, task_id } = pomodoro
  for (const turn of [pomodoro, ...turnsUntil(pomodoro, Infinity)]) {
    const id = ids[turn.round - 1]
    if (turn.resting || !id) continue
    held.set(id, { id, from: Date.parse(turn.since), to: endOf(turn), task: nameOf(task_id), round: turn.round, rounds })
  }
  return [...held.values()]
}

/** Tells the phone after every change. From then on it goes by the clock, also while the app is closed. */
export function keepLock(of: Store, lock: Pick<LockPlugin, 'hold'>) {
  let last = ''
  const look = () => {
    if (of.view.phase === 'opening') return
    const held = heldOf(of.view, Date.now())
    const text = JSON.stringify(held)
    if (text === last) return
    last = text
    void lock.hold({ held })
  }
  const stop = of.subscribe(look)
  look()
  return stop
}

export function useLock() {
  useEffect(() => (onPhone ? keepLock(store, Lock) : undefined), [])
}

/** How the lock stands, and a way to look again. Null on a PC, and until the phone has answered. */
export function useLockState(): [LockState | null, () => void] {
  const [state, setState] = useState<LockState | null>(null)
  const look = useCallback(() => {
    if (onPhone) void Lock.state().then(setState)
  }, [])
  useEffect(() => {
    // Back from Android's Settings, or a session was started or stopped.
    const stop = store.subscribe(look)
    document.addEventListener('visibilitychange', look)
    look()
    return () => {
      stop()
      document.removeEventListener('visibilitychange', look)
    }
  }, [look])
  const ends = state?.now?.ends
  useEffect(() => {
    if (!ends) return
    const timer = setTimeout(look, Math.max(0, ends - Date.now()) + 50)
    return () => clearTimeout(timer)
  }, [ends, look])
  return [state, look]
}
