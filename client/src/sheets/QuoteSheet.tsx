import { useRef, useState } from 'react'
import { store } from '../app'
import { Field, SheetActions, Writing } from '../parts/Form'
import type { Day } from '../street/days'
import type { Quote } from '../street/ops'

type Props = {
  today: Day
  /** Nothing: a new quote. */
  quote?: Quote | undefined
  onClose: () => void
  onDelete: (quote: Quote) => void
}

/** Stays open after adding one, since quotes tend to come several at a time. */
export function QuoteSheet({ today, quote, onClose, onDelete }: Props) {
  const [text, setText] = useState(quote?.text ?? '')
  const [author, setAuthor] = useState(quote?.author ?? '')
  const [added, setAdded] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const ready = text.trim() !== ''

  const save = () => {
    const values = { text: text.trim(), author: author.trim() }
    const about = values.author || 'A quote'
    if (quote) {
      if (values.text !== quote.text || values.author !== quote.author) {
        void store.change({ do: 'edit-quote', id: quote.id, change: values }, about)
      }
      return onClose()
    }
    void store.change({ do: 'add-quote', quote: { id: crypto.randomUUID(), ...values, day: today } }, about)
    setText('')
    setAuthor('')
    setAdded(added + 1)
    form.current?.querySelector('textarea')?.focus()
  }

  return (
    <form
      ref={form}
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) save()
      }}
    >
      <h2>{quote ? 'Edit quote' : 'New quote'}</h2>
      <Writing
        label="Quote"
        value={text}
        onChange={setText}
        maxLength={1000}
        data-autofocus={quote ? undefined : true}
      />
      <Field
        label="Who said it"
        value={author}
        onChange={setAuthor}
        placeholder="Can stay empty"
        maxLength={100}
        autoComplete="off"
        enterKeyHint="done"
      />
      <p className="hint" role="status">
        {added > 0 && `${added === 1 ? 'Added' : `${added} added`}. Write another, or close.`}
      </p>
      <SheetActions
        quiet={
          quote ? (
            <button type="button" onClick={() => onDelete(quote)}>
              Delete
            </button>
          ) : (
            <button type="button" onClick={onClose}>
              Close
            </button>
          )
        }
        main={
          <button type="submit" disabled={!ready}>
            {quote ? 'Save' : 'Add quote'}
          </button>
        }
      />
    </form>
  )
}
