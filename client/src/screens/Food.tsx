import { useEffect, useState } from 'react'
import { store } from '../app'
import { By } from '../parts/By'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { dateName, type Day } from '../street/days'
import { waiting } from '../street/marks'
import { figure, mealsOf, stateOf, totals } from '../street/meals'
import type { Meal } from '../street/ops'
import { stamp } from '../street/sessions'
import type { View } from '../street/store'
import { firstWords } from '../writing'
import { agentName, joinLines, lostLine, timeOf } from './words'
import './Food.css'

type Props = { view: View; today: Day; onNew: () => void; onMeal: (meal: Meal) => void }

export function Food({ view, today, onNew, onMeal }: Props) {
  const { street, lostSince, queue, loaded } = view
  const meals = mealsOf(street, today)
  const { kcal, protein, waiting: open } = totals(meals)
  const now = useMinutes()
  return (
    <main className="screen food-page of-food">
      <Header
        of="food"
        title="Food"
        note={dateName(today)}
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />
      {loaded && (
        <div className="tally">
          <p>
            <strong>{figure(kcal)}</strong> kcal
          </p>
          <p>
            <strong>{figure(protein)} g</strong> protein
          </p>
          {open > 0 && (
            <p>
              <strong>{open}</strong> estimating
            </p>
          )}
        </div>
      )}
      <Section of="food" icon="food" title="Meals" note={meals.length > 1 ? 'Newest first' : ''}>
        {meals.length > 0 ? (
          <ul className="card">
            {meals.map((meal) => (
              <MealRow key={meal.id} meal={meal} now={now} onOpen={() => onMeal(meal)} />
            ))}
          </ul>
        ) : (
          <button type="button" className="dashed" onClick={onNew}>
            Log the first meal of today
          </button>
        )}
      </Section>
    </main>
  )
}

function MealRow({ meal, now, onOpen }: { meal: Meal; now: number; onOpen: () => void }) {
  const state = stateOf(meal, now)
  const ask = () => void store.change({ do: 'ask-meal', id: meal.id, at: stamp(new Date()) }, firstWords(meal.text))
  return (
    <li className="meal" data-state={state}>
      <button type="button" className="words" onClick={onOpen} aria-label={`Open ${firstWords(meal.text)}`}>
        <span className="text">{meal.text}</span>
        <span className="meta">
          <By name={agentName(meal.actor)} after={joinLines(meal.photo ? `Photo, ${timeOf(meal.eaten_at)}` : timeOf(meal.eaten_at))} />
        </span>
      </button>
      {state === 'counted' ? (
        <span className="count">
          <strong>{figure(meal.kcal ?? 0)} kcal</strong>
          {meal.protein !== null && <small>{meal.protein} g protein</small>}
        </span>
      ) : (
        <span className="estimating">{state === 'late' ? 'No answer' : 'Estimating'}</span>
      )}
      {state === 'late' && (
        <span className="late">
          <span>No estimate for over 2 hours.</span>
          <button type="button" className="outlined" onClick={ask}>
            Ask again
          </button>
          <button type="button" className="outlined" onClick={onOpen}>
            Type it in
          </button>
        </span>
      )}
    </li>
  )
}

/** The time, looked at often enough to notice two hours passing. */
function useMinutes(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}
