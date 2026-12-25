import { hoursOf } from './calendar'
import type { Day } from './days'
import type { Activity, ActivityKind, Habit, Street } from './ops'
import { spell } from './sessions'

export const ACTIVITY_KINDS: readonly { kind: ActivityKind; word: string; ask: string }[] = [
  { kind: 'watched', word: 'Watched', ask: 'What did you watch?' },
  { kind: 'played', word: 'Played', ask: 'What did you play?' },
  { kind: 'trained', word: 'Trained', ask: 'What did you train?' },
  { kind: 'other', word: 'Other', ask: 'What did you do?' },
]

/** Those without an hour first, then by the clock. */
export const activitiesOn = ({ activities }: Pick<Street, 'activities'>, day: Day): Activity[] =>
  activities.filter((activity) => activity.day === day).sort(byClock)
const byClock = (a: Activity, b: Activity) => (a.starts_at ?? '').localeCompare(b.starts_at ?? '')

/** '2 h 30 min' for all of them, nothing when no hours are known. */
export function timeIn(activities: readonly Pick<Activity, 'starts_at' | 'ends_at'>[]): string {
  const minutes = activities.reduce((sum, activity) => {
    const hours = hoursOf(activity)
    return sum + (hours ? hours.to - hours.from : 0)
  }, 0)
  return minutes > 0 ? spell(minutes * 60) : ''
}

const FEW = 4
const same = (one: string, other: string) => one.toLowerCase() === other.toLowerCase()

/** The last few of a kind, each name once, to be logged again. */
export function lastOf(activities: readonly Activity[], kind: ActivityKind): Activity[] {
  const last: Activity[] = []
  for (const activity of activities.filter((one) => one.kind === kind).sort((a, b) => b.day.localeCompare(a.day) || byClock(b, a))) {
    if (last.length < FEW && !last.some(({ title }) => same(title, activity.title))) last.push(activity)
  }
  return last
}

/** What something of this name was before. */
export const kindOf = (activities: readonly Activity[], title: string): ActivityKind | undefined =>
  activities.findLast((activity) => same(activity.title, title.trim()))?.kind

/** The habit something of this name counts for: the same as last time, or its namesake. The agents' command does the same. */
export function habitFor(activities: readonly Activity[], habits: readonly Habit[], title: string): string | null {
  const last = activities.findLast((activity) => same(activity.title, title.trim()))?.habit_id
  return habits.find(({ id }) => id === last)?.id ?? habits.find(({ name }) => same(name, title.trim()))?.id ?? null
}
