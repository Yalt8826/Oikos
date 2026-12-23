import type { Day } from './days'
import type { Meal, Street } from './ops'

/** An agent that has not answered by then is taken to be down. */
const LATE_MS = 2 * 3600_000

/** The meals of a day, the newest first. */
export const mealsOf = (street: Street, day: Day) =>
  street.meals.filter((meal) => meal.day === day).sort((a, b) => b.eaten_at.localeCompare(a.eaten_at))

/** What is known so far. Meals that still wait are counted, never guessed. */
export function totals(meals: readonly Meal[]) {
  const sum = (of: 'kcal' | 'protein') => meals.reduce((all, meal) => all + (meal[of] ?? 0), 0)
  return { kcal: sum('kcal'), protein: sum('protein'), waiting: meals.filter((meal) => meal.kcal === null).length }
}

export function stateOf(meal: Meal, now: number): 'counted' | 'waiting' | 'late' {
  if (meal.kcal !== null) return 'counted'
  return now - Date.parse(meal.asked_at) > LATE_MS ? 'late' : 'waiting'
}

/** An answer is on its way: worth looking for it often. */
export const justAsked = (meal: Meal, now: number) => now - Date.parse(meal.asked_at) < 10 * 60_000

const grouped = new Intl.NumberFormat('en-US')
/** '1,650' */
export const figure = (n: number) => grouped.format(n)

/** '1,650 kcal, 96 g protein', 'Nothing logged today' */
export function mealsLine(meals: readonly Meal[]): string {
  if (meals.length === 0) return 'Nothing logged today'
  const { kcal, protein, waiting } = totals(meals)
  const known = waiting < meals.length ? `${figure(kcal)} kcal, ${figure(protein)} g protein` : ''
  return [known, waiting > 0 && `${waiting} estimating`].filter(Boolean).join(', ')
}
