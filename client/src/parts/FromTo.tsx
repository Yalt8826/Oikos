import { clockAfter, hoursOf } from '../street/calendar'
import { Field } from './Form'

type Props = { from: string; to: string; onChange: (from: string, to: string) => void }

/** Moved to another hour, it stays as long as it was. */
export function FromTo({ from, to, onChange }: Props) {
  const hours = from && to ? hoursOf({ starts_at: from, ends_at: to }) : null
  return (
    <>
      <div className="two-fields">
        <Field
          label="From"
          type="time"
          value={from}
          onChange={(next) => onChange(next, hours && next ? clockAfter(next, hours.to - hours.from) : to)}
          required
        />
        <Field label="To" type="time" value={to} onChange={(next) => onChange(from, next)} required />
      </div>
      {from !== '' && from === to && <p className="hint">It cannot end when it starts.</p>}
    </>
  )
}
