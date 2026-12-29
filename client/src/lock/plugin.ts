import { registerPlugin } from '@capacitor/core'

/** A session or a round, in milliseconds. */
export type Held = {
  id: string
  from: number
  /** Null for a session that runs until it is stopped. */
  to: number | null
  task: string
  /** From 1 on; 0 for a session without rounds. */
  round: number
  rounds: number
}

/** What holds at the moment: android/app/src/main/java/com/yalt8826/oikos/lock/Plan.java */
export type Now = {
  why: 'round' | 'session' | 'stopped' | 'break'
  since: number
  until: number | null
  /** When all of it is over, the last round too. Until then Android's Settings and the list are closed. */
  ends: number | null
  /** Not after it was stopped. */
  task?: string
  round?: number
  rounds?: number
}

export type ClosedApp = { id: string; name: string }
/** With its picture, as an address for an <img>. */
export type AnApp = ClosedApp & { icon: string }
export type LockState = {
  /** Whether Android tells OIKOS which app is open. */
  allowed: boolean
  apps: ClosedApp[]
  /** Null: nothing is closed, and the list can be changed. */
  now: Now | null
}

/** Only on the phone: android/app/src/main/java/com/yalt8826/oikos/lock/LockPlugin.java */
export type LockPlugin = {
  hold(all: { held: Held[] }): Promise<void>
  state(): Promise<LockState>
  /** All that can be chosen. */
  apps(): Promise<{ apps: AnApp[] }>
  /** Rejected while work goes on. */
  choose(chosen: { apps: ClosedApp[] }): Promise<void>
  /** Opens the page of Android where OIKOS is allowed to see which app is open. */
  allow(): Promise<void>
  /** Opens what Android knows about OIKOS. */
  info(): Promise<void>
  /** For the page in front of a closed app: its name, or null for Android's Settings. */
  closed(): Promise<{ app: string | null; now: Now | null }>
  leave(way: { to: 'work' | 'home' | 'app' }): Promise<void>
}
export const Lock = registerPlugin<LockPlugin>('Lock')
