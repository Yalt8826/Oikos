import { useState } from 'react'
import { addDays, dateName, type Day } from '../street/days'
import { Choices, Field } from './Form'

type Props = { day: Day; today: Day; /** The first one to pick. */ min?: Day | undefined; onChange: (day: Day) => void }

/** Today, tomorrow, or any other date. */
export function WhichDay({ day, today, min, onChange }: Props) {
  const tomorrow = addDays(today, 1)
  const [picking, setPicking] = useState(day !== today && day !== tomorrow)
  return (
    <>
      <Choices
        label="When"
        options={[
          { value: 'today', label: 'Today' },
          { value: 'tomorrow', label: 'Tomorrow' },
          { value: 'pick', label: picking && day ? dateName(day) : 'Pick a date' },
        ]}
        chosen={(value) => (picking ? value === 'pick' : value === (day === today ? 'today' : 'tomorrow'))}
        onChoose={(value) => {
          setPicking(value === 'pick')
          if (value !== 'pick') onChange(value === 'today' ? today : tomorrow)
        }}
      />
      {picking && <Field label="Date" type="date" value={day} onChange={onChange} min={min} required />}
    </>
  )
}
