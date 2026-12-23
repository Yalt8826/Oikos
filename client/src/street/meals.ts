import type { Day } from './days'
import type { FoodDay, Meal, Street } from './ops'

/** An agent that has not answered by then is taken to be down. */
const LATE_MS = 2 * 3600_000

/** The meals of a day, the newest first. */
export const mealsOf = (street: Street, day: Day) =>
  street.meals.filter((meal) => meal.day === day).sort((a, b) => b.eaten_at.localeCompare(a.eaten_at))

/** What is known so far. Meals that still wait are counted, never guessed. */
export function totals(meals: readonly Meal[]) {
  const sum = (of: 'kcal' | 'protein' | 'carbs') => {
    const known = meals.flatMap((meal) => meal[of] ?? [])
    return known.length > 0 ? known.reduce((all, n) => all + n, 0) : null
  }
  const waiting = meals.filter((meal) => meal.kcal === null).length
  return { kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), waiting }
}

/** Every day before today on which something was logged, the newest first. */
export function pastDays(street: Street, today: Day): FoodDay[] {
  const older = new Set(street.food_days.map(({ day }) => day))
  const recent = new Set(street.meals.map(({ day }) => day).filter((day) => day < today && !older.has(day)))
  const added = [...recent].map((day) => {
    const meals = mealsOf(street, day)
    return { day, meals: meals.length, ...totals(meals) }
  })
  return [...added, ...street.food_days].sort((a, b) => b.day.localeCompare(a.day))
}

/** Meals of earlier days that never got their numbers, the newest first. */
export const leftOver = (street: Street, today: Day) =>
  street.meals.filter((meal) => meal.day < today && meal.kcal === null).sort((a, b) => b.eaten_at.localeCompare(a.eaten_at))

export function stateOf(meal: Meal, now: number): 'counted' | 'waiting' | 'late' {
  if (meal.kcal !== null) return 'counted'
  return now - Date.parse(meal.asked_at) > LATE_MS ? 'late' : 'waiting'
}

/** An answer is on its way: worth looking for it often. */
export const justAsked = (meal: Meal, now: number) => now - Date.parse(meal.asked_at) < 10 * 60_000

const grouped = new Intl.NumberFormat('en-US')
/** '1,650' */
export const figure = (n: number | null) => grouped.format(n ?? 0)

/** '1,650 kcal, 96 g protein', 'Nothing logged today' */
export function mealsLine(meals: readonly Meal[]): string {
  if (meals.length === 0) return 'Nothing logged today'
  const { kcal, protein, waiting } = totals(meals)
  const known = waiting < meals.length ? `${figure(kcal)} kcal, ${figure(protein)} g protein` : ''
  return [known, waiting > 0 && `${waiting} estimating`].filter(Boolean).join(', ')
}
