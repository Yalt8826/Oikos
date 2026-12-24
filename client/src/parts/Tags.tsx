import { useId } from 'react'
import { LONGEST_TAG, MOST_TAGS, withTag } from '../street/tags'
import './Tags.css'

type FieldProps = {
  known: readonly string[]
  tags: readonly string[]
  onTags: (tags: readonly string[]) => void
  /** What stands in the field for a new one. Saving takes it along, so Enter is not needed. */
  typed: string
  onTyped: (typed: string) => void
  /** What they are called, here and one of them. */
  title?: string
  one?: string
}

/** A field for a tag that is not there yet, and those there are, to switch on and off. */
export function TagField({ known, tags, onTags, typed, onTyped, title = 'Tags', one = 'tag' }: FieldProps) {
  const id = useId()
  const listed = [...tags.filter((tag) => !known.includes(tag)), ...known] // new ones right beside the field
  return (
    <div className="tags" role="group" aria-labelledby={id}>
      <span id={id} className="label">
        {title}
      </span>
      <div className="tag-buttons">
        <input
          aria-label={`New ${one}`}
          placeholder={`New ${one}`}
          value={typed}
          maxLength={LONGEST_TAG}
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="done"
          onChange={(event) => onTyped(event.target.value)}
          onKeyDown={(event) => {
            if ((event.key !== 'Enter' && event.key !== ',') || event.ctrlKey || event.metaKey || !typed.trim()) return
            event.preventDefault()
            onTags(withTag(tags, typed, known))
            onTyped('')
          }}
        />
        {listed.map((tag) => {
          const on = tags.includes(tag)
          return (
            <button
              key={tag}
              type="button"
              aria-pressed={on}
              disabled={!on && tags.length >= MOST_TAGS}
              onClick={() => onTags(on ? tags.filter((other) => other !== tag) : [...tags, tag])}
            >
              {tag}
            </button>
          )
        })}
      </div>
    </div>
  )
}

type BarProps = {
  tags: readonly { tag: string; notes: number }[]
  all: number
  chosen: string | null
  onChoose: (tag: string | null) => void
}

/** Shows one tag's notes, like opening a folder. */
export function TagBar({ tags, all, chosen, onChoose }: BarProps) {
  return (
    <div className="tag-buttons tag-bar" role="group" aria-label="Show">
      <button type="button" aria-pressed={chosen === null} onClick={() => onChoose(null)}>
        All<small>{all}</small>
      </button>
      {tags.map(({ tag, notes }) => (
        <button key={tag} type="button" aria-pressed={tag === chosen} onClick={() => onChoose(tag === chosen ? null : tag)}>
          {tag}
          <small>{notes}</small>
        </button>
      ))}
    </div>
  )
}
