import type { Weeks } from '../lit/kit'

/** Made-up history for the trial screen. The same seed always gives the same windows. */
export function sampleWeeks(seed: number, rate: number, weeks = 26, todayIndex = 2): Weeks {
  let state = seed * 7919 + 1
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) =>
      week === weeks - 1 && day > todayIndex ? null : random() < rate * (0.5 + week / weeks),
    ),
  )
}

export const MONTHS = [
  { week: 2, label: 'Jul' },
  { week: 6, label: 'Aug' },
  { week: 11, label: 'Sep' },
  { week: 15, label: 'Oct' },
  { week: 19, label: 'Nov' },
  { week: 24, label: 'Dec' },
]

export const HABITS = [
  { id: 'gym', name: 'Gym', status: '2 of 4, 9 weeks running', rate: 0.55 },
  { id: 'reading', name: 'Reading', status: '5 days running', rate: 0.7 },
  { id: 'water', name: 'Water', status: '12 days running', rate: 0.85 },
  { id: 'stretch', name: 'Stretching', status: '1 of 3 this week', rate: 0.4 },
  { id: 'journal', name: 'Journal', status: '3 of 5 this week', rate: 0.6 },
  { id: 'walk', name: 'Evening walk', status: '2 of 5 this week', rate: 0.5 },
  { id: 'guitar', name: 'Guitar', status: '4 weeks running', rate: 0.45 },
  { id: 'sleep', name: 'Bed by 01:00', status: '2 days running', rate: 0.35 },
].map((habit, position) => ({ ...habit, position, weeks: sampleWeeks(position + 3, habit.rate) }))
