import { useId, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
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

type StepperProps = {
  label: string
  value: number
  /** How far one tap goes, always to a multiple of it. */
  by?: number
  max: number
  onChange: (value: number) => void
}

/** A whole number from 1 on, with a button on either side. It can be typed in as well. */
export function Stepper({ label, value, by = 1, max, onChange }: StepperProps) {
  const id = useId()
  /** While it is typed in it may be empty for a moment. */
  const [typed, setTyped] = useState<string | null>(null)
  const to = (next: number) => {
    setTyped(null)
    onChange(Math.min(max, Math.max(1, next)))
  }
  const what = label.toLowerCase()
  return (
    <div className="stepper">
      <label htmlFor={id}>{label}</label>
      <button type="button" aria-label={`Less: ${what}`} disabled={value <= 1} onClick={() => to(Math.ceil(value / by - 1) * by)}>
        −
      </button>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={typed ?? value}
        onFocus={(event) => event.target.select()}
        onChange={({ target }) => {
          const text = target.value.replace(/\D/g, '').slice(0, String(max).length)
          setTyped(text)
          if (Number(text) >= 1 && Number(text) <= max) onChange(Number(text))
        }}
        onBlur={() => to(Number(typed ?? value) || value)}
      />
      <button type="button" aria-label={`More: ${what}`} disabled={value >= max} onClick={() => to(Math.floor(value / by + 1) * by)}>
        +
      </button>
    </div>
  )
}

type WritingProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'id'> & {
  label: string
  hideLabel?: boolean
  onChange: (value: string) => void
}

/** A field for more than a line. It grows with what is written. */
export function Writing({ label, hideLabel, onChange, ...area }: WritingProps) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : undefined}>
        {label}
      </label>
      <textarea id={id} {...area} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}

type Row = {
  value: string
  label: string
  /** A part of the first row. */
  under?: boolean
  quiet?: boolean
}
type SelectProps = {
  label: string
  value: string
  options: readonly Row[]
  onChange: (value: string) => void
}

/** One of a list that may be long. The list is styled in Form.css; keys and touch are the browser's own. */
export function Select({ label, value, options, onChange }: SelectProps) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(({ value, label, under, quiet }) => (
          <option key={value} value={value} data-under={under || undefined} data-quiet={quiet || undefined}>
            {label}
          </option>
        ))}
      </select>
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

/** The bottom of every sheet and form: a quiet button at the left, the main one filling the rest. */
export function SheetActions({ quiet, main }: { quiet?: ReactNode; main: ReactNode }) {
  return (
    <div className="sheet-actions">
      {quiet}
      {main}
    </div>
  )
}
