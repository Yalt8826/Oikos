import { useState } from 'react'
import { Writing } from '../parts/Form'
import { Icon, type IconName } from '../parts/Icon'
import type { Owner } from '../parts/GreekKey'
import './CaptureSheet.css'

type Props = {
  onNote: (text: string) => void
  /** A task still needs its day, so it goes on to its own sheet. */
  onTask: (text: string) => void
  onMeal: (text: string) => void
  /** A photo is of a meal, so this goes on to the meal's own sheet. */
  onPhoto: (text: string) => void
  onClose: () => void
}

/** Write first, decide what it is afterwards. */
export function CaptureSheet({ onNote, onTask, onMeal, onPhoto, onClose }: Props) {
  const [text, setText] = useState('')
  const said = text.trim()
  type Kind = { of: Owner; icon: IconName; label: string; longest: number; onChoose?: (text: string) => void }
  const kinds: Kind[] = [
    { of: 'tasks', icon: 'tasks', label: 'Task', longest: 200, onChoose: onTask },
    { of: 'food', icon: 'food', label: 'Meal', longest: 1000, onChoose: onMeal },
    { of: 'notes', icon: 'notes', label: 'Note', longest: 10_000 }, // the form's own: Ctrl+Enter
  ]
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (said) onNote(said)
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
      <div className="keep-as" role="group" aria-label="Keep it as">
        {kinds.map(({ of, icon, label, longest, onChoose }) => (
          <button
            key={label}
            type={onChoose ? 'button' : 'submit'}
            className={`of-${of}`}
            disabled={!said || said.length > longest}
            onClick={onChoose && (() => onChoose(said))}
          >
            <Icon name={icon} size={22} />
            {label}
          </button>
        ))}
      </div>
      <div className="bottom apart">
        <button type="button" onClick={() => onPhoto(said)}>
          <Icon name="camera" size={22} />
          Add a photo
        </button>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </form>
  )
}
