import { useState, type ReactNode } from 'react'
import { store, useWide } from '../app'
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

export function NewMealSheet({ today, text, onClose }: NewProps) {
  return (
    <>
      <h2>Log a meal</h2>
      <MealForm
        today={today}
        text={text}
        quiet={
          <button type="button" onClick={onClose}>
            Close
          </button>
        }
        onLogged={onClose}
      />
    </>
  )
}

type FormProps = {
  today: Day
  text?: string | undefined
  /** In a sheet: the way to close it, which also puts the cursor in the field. */
  quiet?: ReactNode
  onLogged: () => void
}

/** What you ate, with a photo if words are not enough. */
export function MealForm({ today, text: written = '', quiet, onLogged }: FormProps) {
  const [text, setText] = useState(written)
  const [photo, setPhoto] = useState<string | null>(null)
  const [trouble, setTrouble] = useState('')
  const [over, setOver] = useState(false)
  const wide = useWide()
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
        onLogged()
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        void pick(event.dataTransfer.files)
      }}
    >
      <Writing
        label="What did you eat?"
        value={text}
        onChange={setText}
        placeholder="2 rotis, dal, a bowl of curd"
        maxLength={1000}
        data-autofocus={quiet ? true : undefined}
      />
      {photo && <img className="meal-photo" src={asSource(photo)} alt="The photo of this meal" />}
      {photo && !ready && <p className="hint">A few words as well, so it can be counted.</p>}
      {trouble && <p className="hint">{trouble}</p>}
      <div className="photo-buttons" data-over={over}>
        {wide ? (
          <label>
            <Icon name="camera" />
            {photo ? 'Another one' : 'Choose a photo, or drop one here'}
            <input type="file" accept="image/*" onChange={(e) => void pick(e.target.files)} />
          </label>
        ) : (
          <label>
            <Icon name="camera" />
            {photo ? 'Another one' : 'Take a photo'}
            <input type="file" accept="image/*" capture="environment" onChange={(e) => void pick(e.target.files)} />
          </label>
        )}
        {photo ? (
          <button type="button" className="outlined" onClick={() => setPhoto(null)}>
            Remove
          </button>
        ) : (
          !wide && (
            <label>
              Choose one
              <input type="file" accept="image/*" onChange={(e) => void pick(e.target.files)} />
            </label>
          )
        )}
      </div>
      <SheetActions
        quiet={quiet}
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
  const was = {
    kcal: meal.kcal?.toString() ?? '',
    protein: meal.protein?.toString() ?? '',
    carbs: meal.carbs?.toString() ?? '',
  }
  const [text, setText] = useState(meal.text)
  const [kcal, setKcal] = useState(was.kcal)
  const [protein, setProtein] = useState(was.protein)
  const [carbs, setCarbs] = useState(was.carbs)
  const typed = kcal !== was.kcal || protein !== was.protein || carbs !== was.carbs
  const ready = text.trim() !== '' && (kcal !== '' || !typed)
  const recount = text.trim() !== meal.text && !typed && meal.counted_by !== 'human'
  const by = meal.counted_by ? agentName(meal.counted_by) : ''

  const save = () => {
    const about = firstWords(text)
    if (text.trim() !== meal.text) {
      void store.change({ do: 'edit-meal', id: meal.id, text: text.trim(), at: stamp(new Date()) }, about)
    }
    if (typed) {
      const count = { kcal: Number(kcal), protein: gramsOf(protein), carbs: gramsOf(carbs), fat: meal.fat }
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
        <Field label="kcal" value={kcal} onChange={(v) => setKcal(digitsOf(v, 5))} inputMode="numeric" autoComplete="off" />
        <Field label="Protein, g" value={protein} onChange={(v) => setProtein(digitsOf(v, 4))} inputMode="numeric" autoComplete="off" />
        <Field label="Carbs, g" value={carbs} onChange={(v) => setCarbs(digitsOf(v, 4))} inputMode="numeric" autoComplete="off" />
      </div>
      {by && !typed && !recount && (
        <p className="hint">
          Estimated by {by}
          {meal.fat !== null && `, with ${meal.fat} g fat`}.{meal.basis && ` ${meal.basis}`}
        </p>
      )}
      {meal.kcal === null && !typed && <p className="hint">Waits for an estimate. Numbers you type in end that.</p>}
      {recount && meal.kcal !== null && <p className="hint">With other words it is estimated anew.</p>}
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

const gramsOf = (value: string) => (value === '' ? null : Number(value))
const digitsOf = (value: string, most: number) => value.replace(/\D/g, '').slice(0, most)

function Photo({ id, queue }: { id: string; queue: readonly Queued[] }) {
  const source = usePhoto(id, queue)
  return source && <img className="meal-photo" src={source} alt="The photo of this meal" />
}
