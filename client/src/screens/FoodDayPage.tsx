import { useEffect, useState } from 'react'
import { store } from '../app'
import { Header } from '../parts/Header'
import { dateName, weekdayName, type Day } from '../street/days'
import { waiting } from '../street/marks'
import { mealsOf, totals } from '../street/meals'
import type { Meal, Street } from '../street/ops'
import type { View } from '../street/store'
import { Meals, Tally } from './Food'
import { dayTitle, lostLine } from './words'
import './Food.css'

type Props = { view: View; day: Day; today: Day; onBack: () => void; onMeal: (meal: Meal) => void }

/** A day that is over, meal by meal. */
export function FoodDayPage({ view, day, today, onBack, onMeal }: Props) {
  const { street, lostSince, queue, loaded } = view
  const state = useMealsOf(day, street)
  const meals = mealsOf(street, day)
  const sums = (state !== 'here' && street.food_days.find((one) => one.day === day)) || totals(meals)
  const title = dayTitle(day, today)
  return (
    <main className="screen food-page food-day of-food">
      <Header
        of="food"
        title={title}
        note={title === dateName(day) ? weekdayName(day) : dateName(day)}
        onBack={onBack}
        backTo="Food"
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />
      {loaded && (
        <>
          {(state !== 'here' || meals.length > 0) && <Tally {...sums} />}
          {state === 'here' && meals.length > 0 && <Meals meals={meals} today={day} onMeal={onMeal} />}
          {state === 'here' && meals.length === 0 && <p className="card nothing">Nothing was logged on this day.</p>}
          {state === 'lost' && (
            <p className="card nothing">What you ate more than two weeks ago is fetched when there is a connection.</p>
          )}
        </>
      )}
    </main>
  )
}

/** The app has the last two weeks itself. Older days are fetched, and again whenever something changed. */
export function useMealsOf(day: Day, { food_days }: Street): 'here' | 'coming' | 'lost' {
  const isOlder = food_days.some((one) => one.day === day)
  const [got, setGot] = useState<{ day: Day; state: 'here' | 'lost' }>()
  useEffect(() => {
    if (!isOlder) return
    let wanted = true
    store.openDay(day).then(
      () => wanted && setGot({ day, state: 'here' }),
      () => wanted && setGot((was) => (was?.day === day && was.state === 'here' ? was : { day, state: 'lost' })),
    )
    return () => {
      wanted = false
    }
  }, [day, isOlder, food_days])
  if (!isOlder) return 'here'
  return got?.day === day ? got.state : 'coming'
}
