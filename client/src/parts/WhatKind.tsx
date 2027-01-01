import { Choices } from './Form'

export type NewKind = 'event' | 'reminder' | 'birthday' | 'task' | 'activity' | 'meal'
const KINDS: { value: NewKind; label: string }[] = [
  { value: 'event', label: 'Event' },
  { value: 'reminder', label: 'Reminder' },
  { value: 'birthday', label: 'Birthday' },
  { value: 'task', label: 'Task' },
  { value: 'activity', label: 'Activity' },
  { value: 'meal', label: 'Meal' },
]
/** What was written so far moves along. From: the hour that was tapped. */
export type AsKind = (kind: NewKind, title: string, day: string, from?: string) => void

/** At the top of a new one from the calendar, which may turn out to be another kind. */
export function WhatKind({ chosen, onChoose }: { chosen: NewKind; onChoose: (kind: NewKind) => void }) {
  return (
    <div className="what-kind">
      <Choices
        label="What kind"
        hideLabel
        options={KINDS}
        chosen={(value) => value === chosen}
        onChoose={(value) => value !== chosen && onChoose(value)}
      />
    </div>
  )
}
