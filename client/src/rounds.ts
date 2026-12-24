import { registerPlugin } from '@capacitor/core'
import { useEffect } from 'react'
import { store } from './app'
import { timeOf } from './screens/words'
import { dayOf } from './street/days'
import { cut, endOf, fateOf, goOn, isHome, turnsUntil, type Pomodoro } from './street/pomodoro'
import type { Store, View } from './street/store'

/** Later than this, the app was asleep when a round or break was over. */
const ASLEEP_MS = 3000
const nameOf = ({ street }: View, id: string) => street.tasks.find((task) => task.id === id)?.subject ?? 'the session'

/**
 * Moves the rounds on when their time is over, and ends them when something else has: a timer started on
 * the PC, or an agent that stopped this one. After a sleep it asks the server first, so that what happened
 * meanwhile counts.
 */
export function keepRounds(of: Store) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let asking = false

  const look = () => {
    clearTimeout(timer)
    const { phase, pomodoro, street } = of.view
    if (phase !== 'ready' || !pomodoro || asking) return
    const about = nameOf(of.view, pomodoro.task_id)
    const fate = fateOf(pomodoro, of.view)
    if (fate === 'away') return
    if (fate === 'lost') return void of.turn(null, [], about)
    if (fate !== 'goes on') return void of.turn(null, cut(pomodoro, street, fate.over), about)

    const end = endOf(pomodoro)
    if (end === null) {
      const day = (at: Date) => dayOf(at, street.day_ends)
      if (day(new Date()) !== day(new Date(pomodoro.since))) void of.turn(null, [], about)
      return
    }
    const late = Date.now() - end
    if (late < 0) timer = setTimeout(look, -late)
    else if (late < ASLEEP_MS) move(pomodoro)
    else {
      asking = true
      void of.sync().finally(() => {
        asking = false
        const { pomodoro } = of.view
        if (pomodoro && fateOf(pomodoro, of.view) === 'goes on') move(pomodoro)
        else look()
      })
    }
  }
  const move = (pomodoro: Pomodoro) => {
    const next = goOn(pomodoro, of.view.street, Date.now())
    void of.turn(next.pomodoro, next.ops, nameOf(of.view, pomodoro.task_id))
  }

  const stop = of.subscribe(look)
  document.addEventListener('visibilitychange', look)
  look()
  return () => {
    stop()
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', look)
  }
}

/** Rings when a round or a break is over. */
export type Bell = { at: number; title: string; text: string }
type Allowed = { allowed: 'granted' | 'denied' | 'prompt' }

/** android/app/src/main/java/com/yalt8826/oikos/FocusPlugin.java, and below for a PC. */
export type FocusPlugin = {
  /** Whether the voyage is on the screen. The phone turns to landscape for it and stays lit. */
  stage(is: { on: boolean }): Promise<void>
  /** Whether it may notify, without asking. */
  check(): Promise<Allowed>
  ask(): Promise<Allowed>
  /** Those still to ring, instead of all from before. */
  bells(all: { bells: Bell[] }): Promise<void>
}

export function bellsOf(pomodoro: Pomodoro, task: string, now: number): Bell[] {
  return turnsUntil(pomodoro, Infinity)
    .map((turn) => ({ at: Date.parse(turn.since), ...wordsOf(turn, task) }))
    .filter(({ at }) => at > now)
}

function wordsOf(turn: Pomodoro, task: string) {
  const { round, rounds, resting, rest } = turn
  if (isHome(turn)) return { title: `Home. ${rounds === 1 ? 'The round is' : rounds === 2 ? 'Both rounds are' : `All ${rounds} rounds are`} done`, text: task }
  const until = timeOf(new Date(endOf(turn) ?? 0))
  return resting
    ? { title: `Round ${round} is done`, text: `Break for ${rest} min, until ${until}` }
    : { title: `The break is over. Round ${round} of ${rounds}`, text: `${task}, until ${until}` }
}

/**
 * Plans every bell to come at once: while the phone is locked the app sleeps, and only Android is awake.
 */
export function keepBells(of: Store, focus: Pick<FocusPlugin, 'bells'>) {
  let last: Bell[] | undefined
  const look = () => {
    const { phase, pomodoro } = of.view
    if (phase === 'opening') return
    const now = Date.now()
    const goesOn = phase === 'ready' && pomodoro && fateOf(pomodoro, of.view) === 'goes on'
    const bells = goesOn ? bellsOf(pomodoro, nameOf(of.view, pomodoro.task_id), now) : []
    // One that rang is gone from both, and the others are planned already.
    const same = last && JSON.stringify(last.filter(({ at }) => at > now)) === JSON.stringify(bells)
    last = bells
    if (!same) void focus.bells({ bells })
  }
  const stop = of.subscribe(look)
  look()
  return stop
}

/** On a PC the app is awake, so it rings by itself. Not while the voyage is being looked at: that shows it. */
class OnPC implements FocusPlugin {
  private watched = false
  private timers: ReturnType<typeof setTimeout>[] = []

  stage = ({ on }: { on: boolean }) => Promise.resolve(void (this.watched = on))
  check = () => Promise.resolve(allowed('Notification' in window ? Notification.permission : 'denied'))
  ask = async () => allowed('Notification' in window ? await Notification.requestPermission() : 'denied')
  // Each with its own timer: one that starts the next is slowed down in a window nobody sees.
  bells = ({ bells }: { bells: Bell[] }) => {
    this.timers.forEach(clearTimeout)
    this.timers = bells.map((bell) => setTimeout(() => this.ring(bell), bell.at - Date.now()))
    return Promise.resolve()
  }

  private ring({ at, title, text }: Bell) {
    if (this.watched && document.hasFocus()) return
    if (Date.now() - at > 2 * 60_000) return // the PC was asleep as well
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const shown = new Notification(title, { body: text, icon: '/icons/icon-512.png', tag: 'round' })
    shown.onclick = () => {
      if (location.protocol === 'app:') void fetch('/window/forward') // client/pc/main.js: Electron leaves focus() undone
      else window.focus()
    }
  }
}
const allowed = (is: NotificationPermission): Allowed => ({ allowed: is === 'default' ? 'prompt' : is })

export const Focus = registerPlugin<FocusPlugin>('Focus', { web: new OnPC() })

export function useRounds() {
  useEffect(() => keepRounds(store), [])
  useEffect(() => keepBells(store, Focus), [])
}
