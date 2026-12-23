import { useState } from 'react'
import { store } from '../app'
import { Field, SheetActions, Writing } from '../parts/Form'
import { Icon } from '../parts/Icon'
import { asSource, shrink, usePhoto } from '../photos'
import { agentName } from '../screens/words'
import type { Day } from '../street/days'
import type { Meal } from '../street/ops'
import { stamp } from '../street/sessions'
import type { Queued } from '../street/storage'
import { firstWords, logMeal } from '../writing'

type NewProps = {
  today: Day
  /** What was already written in Capture. */
  text?: string | undefined
  onClose: () => void
}

/** What you ate, with a photo if words are not enough. */
export function NewMealSheet({ today, text: written = '', onClose }: NewProps) {
  const [text, setText] = useState(written)
  const [photo, setPhoto] = useState<string | null>(null)
  const [trouble, setTrouble] = useState('')
  const ready = text.trim() !== ''

  const pick = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    setTrouble('')
    try {
      setPhoto(await shrink(file))
    } catch {
      setTrouble('This picture could not be read. Try another one.')
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!ready) return
        logMeal(text.trim(), today, photo)
        onClose()
      }}
    >
      <h2>Log a meal</h2>
      <Writing
        label="What did you eat?"
        value={text}
        onChange={setText}
        placeholder="2 rotis, dal, a bowl of curd"
        maxLength={1000}
        data-autofocus
      />
      {photo && <img className="meal-photo" src={asSource(photo)} alt="The photo of this meal" />}
      {photo && !ready && <p className="hint">A few words as well, so it can be counted.</p>}
      {trouble && <p className="hint">{trouble}</p>}
      <div className="photo-buttons">
        <label>
          <Icon name="camera" />
          {photo ? 'Another one' : 'Take a photo'}
          <input type="file" accept="image/*" capture="environment" onChange={(e) => void pick(e.target.files)} />
        </label>
        {photo ? (
          <button type="button" className="outlined" onClick={() => setPhoto(null)}>
            Remove
          </button>
        ) : (
          <label>
            Choose one
            <input type="file" accept="image/*" onChange={(e) => void pick(e.target.files)} />
          </label>
        )}
      </div>
      <SheetActions
        quiet={
          <button type="button" onClick={onClose}>
            Close
          </button>
        }
        main={
          <button type="submit" disabled={!ready}>
            Log meal
          </button>
        }
      />
    </form>
  )
}

type Props = { meal: Meal; queue: readonly Queued[]; onClose: () => void; onDelete: () => void }

/** The words and the numbers. Typing numbers in ends the waiting; other words start it again. */
export function MealSheet({ meal, queue, onClose, onDelete }: Props) {
  const was = { kcal: meal.kcal?.toString() ?? '', protein: meal.protein?.toString() ?? '' }
  const [text, setText] = useState(meal.text)
  const [kcal, setKcal] = useState(was.kcal)
  const [protein, setProtein] = useState(was.protein)
  const ready = text.trim() !== '' && (kcal !== '' || protein === '')
  const typed = kcal !== was.kcal || protein !== was.protein
  const recount = text.trim() !== meal.text && !typed && meal.counted_by !== 'human'
  const by = meal.counted_by ? agentName(meal.counted_by) : ''

  const save = () => {
    const about = firstWords(text)
    if (text.trim() !== meal.text) {
      void store.change({ do: 'edit-meal', id: meal.id, text: text.trim(), at: stamp(new Date()) }, about)
    }
    if (typed && kcal !== '') {
      const count = { kcal: Number(kcal), protein: protein === '' ? null : Number(protein), carbs: meal.carbs, fat: meal.fat }
      void store.change({ do: 'count-meal', id: meal.id, count }, about)
    }
    onClose()
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) save()
      }}
    >
      <h2>Edit meal</h2>
      <Writing label="What you ate" value={text} onChange={setText} maxLength={1000} />
      {meal.photo && <Photo id={meal.id} queue={queue} />}
      <div className="numbers">
        <Field label="kcal" value={kcal} onChange={(v) => setKcal(digitsOf(v, 5))} inputMode="numeric" placeholder="Estimating" autoComplete="off" />
        <Field label="Protein, g" value={protein} onChange={(v) => setProtein(digitsOf(v, 4))} inputMode="numeric" autoComplete="off" />
      </div>
      {by && !typed && !recount && (
        <p className="hint">
          Estimated by {by}
          {meal.carbs !== null && meal.fat !== null && `, with ${meal.carbs} g carbs and ${meal.fat} g fat`}.
          {meal.basis && ` ${meal.basis}`}
        </p>
      )}
      {recount && <p className="hint">With other words it is estimated anew.</p>}
      <SheetActions
        quiet={
          <button type="button" onClick={onDelete}>
            Delete
          </button>
        }
        main={
          <button type="submit" disabled={!ready}>
            Save
          </button>
        }
      />
    </form>
  )
}

const digitsOf = (value: string, most: number) => value.replace(/\D/g, '').slice(0, most)

function Photo({ id, queue }: { id: string; queue: readonly Queued[] }) {
  const source = usePhoto(id, queue)
  return source && <img className="meal-photo" src={source} alt="The photo of this meal" />
}
