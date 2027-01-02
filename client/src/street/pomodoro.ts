import { dayOf } from './days'
import { apply, type Op, type Session, type Street } from './ops'
import { runningSession, stamp, wholeOf, type Whole } from './sessions'
import type { View } from './store'

/** What was chosen: minutes, and how many rounds. */
export type Plan = { focus: number; rest: number; rounds: number }

/**
 * Rounds of work with breaks between them, which are one session: docs/adr/016. A break is only the time between two
 * rounds. This is kept on the device it was started on: docs/adr/007-pomodoro.md
 */
export type Pomodoro = Plan & {
  task_id: string
  /** One for each round, the first being that of the session. Chosen at the start, so that saving one twice saves it once. */
  ids: readonly string[]
  /** The first is 1. */
  round: number
  /** This round is over, and its break goes on. After the last round the break has no end: home. */
  resting: boolean
  /** When this round or break began. */
  since: string
}

export const isHome = ({ resting, round, rounds }: Pomodoro) => resting && round >= rounds

export const lengthOf = ({ resting, rest, focus }: Pomodoro) => (resting ? rest : focus) * 60

/** When this round or break is over; null at home. */
export const endOf = (pomodoro: Pomodoro): number | null =>
  isHome(pomodoro) ? null : Date.parse(pomodoro.since) + lengthOf(pomodoro) * 1000

/** This round, or the one before this break. */
export const roundOf = ({ sessions }: Street, { ids, round }: Pomodoro): Session | undefined =>
  sessions.find(({ id }) => id === ids[round - 1])

const after = (pomodoro: Pomodoro, since: string): Pomodoro =>
  pomodoro.resting
    ? { ...pomodoro, resting: false, round: pomodoro.round + 1, since }
    : { ...pomodoro, resting: true, since }

/** Every round and break that begins until then, if nobody interferes. */
export function turnsUntil(pomodoro: Pomodoro, until: number): Pomodoro[] {
  const end = endOf(pomodoro)
  if (end === null || end > until) return []
  const next = after(pomodoro, stamp(new Date(end)))
  return [next, ...turnsUntil(next, until)]
}

/** Where it stands, worked out from the clock alone. */
export const standsAt = (pomodoro: Pomodoro, now: number): Pomodoro => turnsUntil(pomodoro, now).at(-1) ?? pomodoro

type Going = { pomodoro: Pomodoro; street: Street; ops: Op[] }

function turn({ street, ops }: Pick<Going, 'street' | 'ops'>, to: Pomodoro): Going {
  const op = opOf(to, street)
  return { pomodoro: to, street: apply(street, op), ops: [...ops, op] }
}

/** A round ends where its break begins. The next one goes on with the same session, and so with its step. */
function opOf(to: Pomodoro, street: Street): Op {
  const id = to.ids[to.round - 1] ?? ''
  if (to.resting) return { do: 'edit-session', id, change: { ended_at: to.since } }
  const before = roundOf(street, { ...to, round: to.round - 1 })
  const day = dayOf(new Date(to.since), street.day_ends)
  const first_id = to.ids[0] ?? null
  const session = { id, task_id: to.task_id, subtask_id: before?.subtask_id ?? null, first_id, day, started_at: to.since }
  return { do: 'start-session', session: { ...session, kind: 'pomodoro' } }
}

/** Catches up with the clock: the app may have slept through several rounds. */
export const goOn = (pomodoro: Pomodoro, street: Street, now: number): Going =>
  turnsUntil(pomodoro, now).reduce<Going>(turn, { pomodoro, street, ops: [] })

/** Now, or when this began, if the clock was set back since. */
export const nowOr = (since: string, now: number) => {
  const at = stamp(new Date(now))
  return at > since ? at : since
}

/** Takes the break early, or cuts it short. */
export function turnNow(pomodoro: Pomodoro, street: Street, now: number): Going {
  const going = goOn(pomodoro, street, now)
  return turn(going, after(going.pomodoro, nowOr(going.pomodoro.since, now)))
}

/** What is saved when it stops at that time. Rounds already worked out beyond it never were. */
export function cut(pomodoro: Pomodoro, street: Street, at: string): Op[] {
  const going = goOn(pomodoro, street, Date.parse(at) - 1)
  const rounds = going.street.sessions.filter(({ id }) => pomodoro.ids.includes(id))
  const cuts = rounds.flatMap(({ id, started_at, ended_at }): Op[] => {
    if (started_at > at) return [{ do: 'delete-session', id }]
    return ended_at === null || ended_at > at ? [{ do: 'edit-session', id, change: { ended_at: at } }] : []
  })
  return [...going.ops, ...cuts]
}

/**
 * What became of it, as far as this device knows. Over: it was stopped or replaced on another device or by
 * an agent, at that time. Away: its task or session was deleted a moment ago, which can still be undone.
 */
export type Fate = 'goes on' | 'away' | 'lost' | { over: string }

export function fateOf(pomodoro: Pomodoro, { street, queue }: Pick<View, 'street' | 'queue'>): Fate {
  const round = roundOf(street, pomodoro)
  if (!round || !street.tasks.some(({ id }) => id === pomodoro.task_id)) {
    const undoable = queue.some(
      ({ op }) =>
        (op.do === 'delete-session' && pomodoro.ids.includes(op.id)) ||
        (op.do === 'delete-task' && op.id === pomodoro.task_id),
    )
    return undoable ? 'away' : 'lost'
  }
  const other = runningSession(street)
  if (other && !pomodoro.ids.includes(other.id)) return { over: other.started_at }
  return !pomodoro.resting && round.ended_at !== null ? { over: round.ended_at } : 'goes on'
}

/** What is worked on now, or rested from. */
export type Work = {
  task_id: string
  /** With all its rounds so far. In a break none of them runs. */
  session: Whole
  /** Null for a session without rounds. */
  pomodoro: Pomodoro | null
}

export function workOf(view: Pick<View, 'street' | 'queue' | 'pomodoro'>): Work | null {
  const { street, pomodoro } = view
  if (pomodoro && !isHome(pomodoro) && fateOf(pomodoro, view) === 'goes on') {
    const round = roundOf(street, pomodoro)
    const session = round && wholeOf(street, round)
    if (session) return { task_id: pomodoro.task_id, session, pomodoro }
  }
  const running = runningSession(street)
  const session = running && wholeOf(street, running)
  return session ? { task_id: session.task_id, session, pomodoro: null } : null
}
