import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import './Form.css'

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'id'> & {
  label: string
  onChange: (value: string) => void
}

export function Field({ label, onChange, ...input }: FieldProps) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} {...input} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}

type Option<T> = { value: T; label: string; say?: string }
type ChoicesProps<T> = {
  label: string
  options: readonly Option<T>[]
  chosen: (value: T) => boolean
  onChoose: (value: T) => void
  hideLabel?: boolean
}

/** A row of buttons to choose from. Whether one or several can be on is up to the caller. */
export function Choices<T extends string | number | null>(props: ChoicesProps<T>) {
  const id = useId()
  return (
    <div className="choices" role="group" aria-labelledby={id}>
      <span id={id} className={props.hideLabel ? 'visually-hidden' : 'label'}>
        {props.label}
      </span>
      <div className="options">
        {props.options.map(({ value, label, say }) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={props.chosen(value)}
            aria-label={say}
            onClick={() => props.onChoose(value)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** The bottom of every sheet: a quiet button at the left, the main one filling the rest. */
export function SheetActions({ quiet, main }: { quiet: ReactNode; main: ReactNode }) {
  return (
    <div className="sheet-actions">
      {quiet}
      {main}
    </div>
  )
}
