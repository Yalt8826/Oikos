import { useEffect, useMemo, useState } from 'react'
import { store, useWide } from '../app'
import { By } from '../parts/By'
import { Columns } from '../parts/Columns'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { Tabs } from '../parts/Tabs'
import { MealForm } from '../sheets/MealSheet'
import { dateName, type Day } from '../street/days'
import { waiting } from '../street/marks'
import { figure, leftOver, mealsOf, pastDays, stateOf, totals } from '../street/meals'
import type { Meal, Street } from '../street/ops'
import { stamp } from '../street/sessions'
import type { View } from '../street/store'
import { firstWords } from '../writing'
import { agentName, dayTitle, lostLine, timeOf } from './words'
import './Food.css'

type Props = { view: View; today: Day; onNew: () => void; onMeal: (meal: Meal) => void }

const FIRST_SHOWN = 30

/** Today meal by meal; every day before it as one line. */
export function Food({ view, today, onNew, onMeal }: Props) {
  const { street, lostSince, queue, loaded } = view
  const [tab, setTab] = useState<'today' | 'past'>('today')
  const [logged, setLogged] = useState(0)
  const header = (
    <Header
      of="food"
      title="Food"
      note={dateName(today)}
      trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
    />
  )
  if (useWide()) {
    return (
      <main className="screen food-page of-food">
        {header}
        <Columns>
          <Section of="food" icon="write" title="Log a meal">
            <MealForm key={logged} today={today} onLogged={() => setLogged((n) => n + 1)} />
          </Section>
          <Section of="food" icon="food" title="Today">
            {loaded && <TodaysMeals meals={mealsOf(street, today)} today={today} onMeal={onMeal} />}
          </Section>
          {loaded && (
            <>
              <LeftOver street={street} today={today} onMeal={onMeal} />
              <Section of="food" icon="food" title="Previous days">
                <PreviousDays street={street} today={today} />
              </Section>
            </>
          )}
        </Columns>
      </main>
    )
  }
  return (
    <main className="screen food-page of-food">
      {header}
      <Tabs
        label="Today or previous days"
        tabs={[
          { name: 'today', title: 'Today' },
          { name: 'past', title: 'Previous days' },
        ]}
        chosen={tab}
        onChoose={setTab}
      >
        {loaded &&
          (tab === 'today' ? (
            <TodaysMeals meals={mealsOf(street, today)} today={today} onNew={onNew} onMeal={onMeal} />
          ) : (
            <>
              <LeftOver street={street} today={today} onMeal={onMeal} />
              <PreviousDays street={street} today={today} />
            </>
          ))}
      </Tabs>
    </main>
  )
}

type TodaysProps = Pick<Props, 'today' | 'onMeal'> & {
  meals: Meal[]
  /** Left out on a PC, where the box for a new meal is on the page. */
  onNew?: () => void
}

function TodaysMeals({ meals, today, onNew, onMeal }: TodaysProps) {
  const { kcal, protein, carbs, waiting: open } = totals(meals)
  return (
    <>
      <div className="tally">
        <p>
          <strong>{figure(kcal)}</strong> kcal
        </p>
        <p>
          <strong>{figure(protein)} g</strong> protein
        </p>
        <p>
          <strong>{figure(carbs)} g</strong> carbs
        </p>
        {open > 0 && (
          <p>
            <strong>{open}</strong> estimating
          </p>
        )}
      </div>
      {meals.length > 0 ? (
        <Meals meals={meals} today={today} onMeal={onMeal} />
      ) : (
        onNew && (
          <button type="button" className="dashed" onClick={onNew}>
            Log the first meal of today
          </button>
        )
      )}
    </>
  )
}

/** Meals of days that are over, with nothing to count yet. */
function LeftOver({ street, today, onMeal }: { street: Street } & Pick<Props, 'today' | 'onMeal'>) {
  const meals = leftOver(street, today)
  if (meals.length === 0) return null
  return (
    <Section of="food" icon="food" title="Still without numbers">
      <Meals meals={meals} today={today} onMeal={onMeal} />
    </Section>
  )
}

function PreviousDays({ street, today }: { street: Street; today: Day }) {
  const days = useMemo(() => pastDays(street, today), [street, today])
  const [all, setAll] = useState(false)
  const shown = all ? days : days.slice(0, FIRST_SHOWN)
  if (days.length === 0) return <p className="card nothing">From tomorrow on, each day is added up here.</p>
  return (
    <>
      <div className="card">
        <table className="food-days">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">kcal</th>
              <th scope="col">protein</th>
              <th scope="col">carbs</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ day, kcal, protein, carbs, waiting: missing }) => (
              <tr key={day}>
                <th scope="row">
                  {dayTitle(day, today)}
                  {missing > 0 && <small>{missing} not counted</small>}
                </th>
                <td>{kcal === null ? '–' : figure(kcal)}</td>
                <td>{protein === null ? '–' : `${figure(protein)} g`}</td>
                <td>{carbs === null ? '–' : `${figure(carbs)} g`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length < days.length && (
        <button type="button" className="dashed" onClick={() => setAll(true)}>
          Show all {days.length} days
        </button>
      )}
    </>
  )
}

function Meals({ meals, today, onMeal }: { meals: readonly Meal[] } & Pick<Props, 'today' | 'onMeal'>) {
  const now = useMinutes()
  return (
    <ul className="card">
      {meals.map((meal) => (
        <MealRow key={meal.id} meal={meal} today={today} now={now} onOpen={() => onMeal(meal)} />
      ))}
    </ul>
  )
}

function MealRow({ meal, today, now, onOpen }: { meal: Meal; today: Day; now: number; onOpen: () => void }) {
  const eaten = meal.day === today ? timeOf(meal.eaten_at) : `${dayTitle(meal.day, today)}, ${timeOf(meal.eaten_at)}`
  const state = stateOf(meal, now)
  const ask = () => void store.change({ do: 'ask-meal', id: meal.id, at: stamp(new Date()) }, firstWords(meal.text))
  return (
    <li className="meal" data-state={state}>
      <button type="button" className="words" onClick={onOpen} aria-label={`Open ${firstWords(meal.text)}`}>
        <span className="text">{meal.text}</span>
        <span className="meta">
          <By name={agentName(meal.actor)} after={meal.photo ? `${eaten}. Photo` : eaten} />
        </span>
      </button>
      {state === 'counted' ? (
        <span className="count">
          <strong>{figure(meal.kcal)} kcal</strong>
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
