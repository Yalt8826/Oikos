import { useEffect } from 'react'
import { onPhone, store, useView } from './app'
import { notify } from './notify'
import { Focus } from './rounds'
import { remindersDue, type Due } from './street/reminders'
import type { Store } from './street/store'
import { openAt } from './widgets'

export const LOOK_MS = 10_000

/**
 * Rings on a PC, where the app is awake. It looks again and again instead of setting a timer, which would stand
 * still while the PC sleeps. On the phone Reminders.java does this, also while the app is closed.
 */
export function keepReminders(of: Store, ring: (due: Due) => void) {
  /** What rang, or was past already when it was written here. Nothing: the events are not known yet. */
  let known: ReadonlySet<string> | undefined
  let seen: ReadonlySet<string> = new Set()

  const look = () => {
    const { loaded, street, queue } = of.view
    if (!loaded) {
      known = undefined
      return
    }
    const written = queue.flatMap(({ key, op }) =>
      seen.has(key) ? [] : op.do === 'add-event' ? [op.event.id] : op.do === 'edit-event' ? [op.id] : [],
    )
    seen = new Set(queue.map(({ key }) => key))
    const due = remindersDue(street.events, Date.now())
    const before = known
    // Those from before stay: a delete that is undone brings the same one back.
    known = new Set([...(before ?? []), ...due.map(({ key }) => key)])
    if (before) due.filter(({ key, id }) => !before.has(key) && !written.includes(id)).forEach(ring)
  }

  const stop = of.subscribe(look)
  const timer = setInterval(look, LOOK_MS)
  look()
  return () => {
    stop()
    clearInterval(timer)
  }
}

const onPC = ({ id, day, title, text }: Due) =>
  notify({ title, text, tag: `event-${id}` }, () => openAt(`calendar/${day}`))

export function useReminders() {
  useEffect(() => (onPhone ? undefined : keepReminders(store, onPC)), [])
  // An agent may have added the first one, so it is asked here and not in the sheet. Android asks only once.
  const has = useView().street.events.some(({ remind }) => remind != null)
  useEffect(() => {
    if (has) void Focus.ask()
  }, [has])
}
