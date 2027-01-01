import { useState } from 'react'
import { Writing } from '../parts/Form'
import type { Owner } from '../parts/GreekKey'
import { Icon, type IconName } from '../parts/Icon'
import { PhotoField } from '../parts/Photo'
import { TO_READ, useNewPhoto } from '../photos'
import './CaptureSheet.css'

type Props = {
  /** Without words it is only a photo. */
  onNote: (text: string, photo: string | null) => void
  /** A task still needs its day, so it goes on to its own sheet. */
  onTask: (text: string) => void
  /** The same for an event, a reminder and an activity. */
  onEvent: (text: string) => void
  onReminder: (text: string) => void
  onActivity: (text: string) => void
  onMeal: (text: string, photo: string | null) => void
  onClose: () => void
}

/** Write first, or take a photo, and decide what it is afterwards. */
export function CaptureSheet({ onNote, onTask, onEvent, onReminder, onActivity, onMeal, onClose }: Props) {
  const [text, setText] = useState('')
  const { photo, ...picture } = useNewPhoto(TO_READ)
  const said = text.trim()
  const fits = (longest: number) => said !== '' && said.length <= longest && picture.state !== 'reading'
  type Kind = { of: Owner; icon: IconName; label: string; can: boolean; onChoose?: () => void }
  const kinds: Kind[] = [
    { of: 'tasks', icon: 'tasks', label: 'Task', can: fits(200) && !photo, onChoose: () => onTask(said) },
    { of: 'calendar', icon: 'calendar', label: 'Event', can: fits(200) && !photo, onChoose: () => onEvent(said) },
    { of: 'calendar', icon: 'reminder', label: 'Reminder', can: fits(200) && !photo, onChoose: () => onReminder(said) },
    { of: 'calendar', icon: 'played', label: 'Activity', can: fits(200) && !photo, onChoose: () => onActivity(said) },
    { of: 'food', icon: 'food', label: 'Meal', can: fits(1000), onChoose: () => onMeal(said, photo) },
    { of: 'notes', icon: 'notes', label: 'Note', can: fits(10_000) || photo !== null }, // the form's own: Ctrl+Enter
  ]
  return (
    <form
      {...picture.takes}
      onSubmit={(event) => {
        event.preventDefault()
        if (kinds.at(-1)?.can) onNote(said, photo)
      }}
    >
      <h2>Capture</h2>
      <Writing
        label="What is it?"
        hideLabel
        placeholder="Write first, choose below what it is"
        value={text}
        onChange={setText}
        maxLength={10_000}
        data-autofocus
      />
      <PhotoField photo={photo} {...picture} />
      {photo && !said && <p className="hint">As a meal it needs a few words, so it can be counted.</p>}
      <div className="keep-as" role="group" aria-label="Keep it as">
        {kinds.map(({ of, icon, label, can, onChoose }) => (
          <button
            key={label}
            type={onChoose ? 'button' : 'submit'}
            className={`of-${of}`}
            disabled={!can}
            onClick={onChoose}
          >
            <Icon name={icon} size={22} />
            {label}
          </button>
        ))}
      </div>
      <div className="bottom">
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </form>
  )
}
