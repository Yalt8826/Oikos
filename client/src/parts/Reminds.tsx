import { useEffect, useState } from 'react'
import { useMinutes } from '../app'
import { Focus } from '../rounds'
import { timeOf } from '../screens/words'
import { dateOf } from '../street/days'
import type { CalendarEvent } from '../street/ops'
import { nextReminder } from '../street/reminders'
import { dayFrom } from '../street/views'
import { Choices } from './Form'

const HOUR = 60
const DAY = 24 * HOUR
const NONE = { value: null, label: 'No' }
const BEFORE_HOURS = [10, HOUR, DAY].map((value) => ({ value, label: spelled(value) }))
const BEFORE_DAYS = [
  { value: 0, label: 'That morning' },
  { value: DAY, label: 'The day before' },
]

type Props = {
  /** As it would be saved now. */
  event: CalendarEvent
  onChange: (minutes: number | null) => void
}

/** Whether to ring before an event, and when that will be. */
export function Reminds({ event, onChange }: Props) {
  const whole = event.starts_at === null
  const minutes = event.remind ?? null
  const usual = whole ? BEFORE_DAYS : BEFORE_HOURS
  // An agent can choose any other, which is then one more to choose from.
  const other = minutes === null || usual.some(({ value }) => value === minutes) ? [] : [{ value: minutes, label: spelled(minutes) }]
  return (
    <>
      <Choices
        label={whole ? 'Remind me' : 'Remind me before'}
        options={[NONE, ...[...usual, ...other].sort((a, b) => a.value - b.value)]}
        chosen={(value) => value === minutes}
        onChoose={onChange}
      />
      {minutes !== null && <When event={event} />}
    </>
  )
}

/** 'Rings Saturday at 11:20.', or why it will not. */
export function When({ event }: Pick<Props, 'event'>) {
  const now = useMinutes()
  const [silent, setSilent] = useState(false)
  useEffect(() => {
    void Focus.check().then(({ allowed }) => setSilent(allowed === 'denied'))
  }, [])
  if (event.day === '' || event.starts_at === '') return null // still being typed
  const at = nextReminder(event, now)
  if (at === null) return <p className="hint">That time has passed, so it will not ring.</p>
  if (silent) {
    return (
      <p className="hint">
        Notifications are off for OIKOS, so this device will not ring. They can be turned on in its settings.
      </p>
    )
  }
  // By the calendar, also at 01:30: 'tomorrow' would be wrong for what rings in two minutes.
  const [day, today] = [dateOf(new Date(at)), dateOf(new Date(now))]
  const when = `${day === today ? 'today' : dayFrom(day, today)} at ${timeOf(new Date(at))}`
  return <p className="hint">{event.repeat_days === null ? `Rings ${when}.` : `Rings each time, next ${when}.`}</p>
}

/** '10 min', '1 hour', '2 days' */
function spelled(minutes: number): string {
  if (minutes === 0) return 'At its start'
  const [size, one] = minutes % DAY === 0 ? [DAY, 'day'] : minutes % HOUR === 0 ? [HOUR, 'hour'] : [1, 'min']
  const count = minutes / size
  return `${count} ${one}${count === 1 || size === 1 ? '' : 's'}`
}
