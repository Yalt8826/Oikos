import { useState, type ReactNode } from 'react'
import { store } from '../app'
import { Field, SheetActions, Writing } from '../parts/Form'
import { PhotoField, SavedPhoto } from '../parts/Photo'
import { OF_A_MEAL, useNewPhoto } from '../photos'
import { agentName } from '../screens/words'
import type { Day } from '../street/days'
import type { Meal } from '../street/ops'
import { stamp } from '../street/sessions'
import type { Queued } from '../street/storage'
import { firstWords, logMeal } from '../writing'

type NewProps = { today: Day; onClose: () => void }

export function NewMealSheet({ today, onClose }: NewProps) {
  return (
    <>
      <h2>Log a meal</h2>
      <MealForm
        today={today}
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
  /** In a sheet: the way to close it, which also puts the cursor in the field. */
  quiet?: ReactNode
  onLogged: () => void
}

/** What you ate, with a photo if words are not enough. */
export function MealForm({ today, quiet, onLogged }: FormProps) {
  const [text, setText] = useState('')
  const picture = useNewPhoto(OF_A_MEAL)
  const said = text.trim()
  const ready = said !== '' && picture.state !== 'reading'
  return (
    <form
      {...picture.takes}
      onSubmit={(event) => {
        event.preventDefault()
        if (!ready) return
        logMeal(said, today, picture.photo)
        onLogged()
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
      <PhotoField {...picture} />
      {picture.photo && !said && <p className="hint">A few words as well, so it can be counted.</p>}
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
      {meal.photo && <SavedPhoto of="meals" id={meal.id} queue={queue} alt="The photo of this meal" />}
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
