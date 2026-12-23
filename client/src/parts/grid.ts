/** One entry per week, oldest first; seven days, Monday first; null for days still to come. */
export type Weeks = readonly (readonly (boolean | null)[])[]

type Place = (week: number, day: number) => { x: number; y: number }
export type Grid = { weeks: number; size: number; round: number; width: number; height: number; at: Place }

const near = (n: number) => Number(n.toFixed(2))

/** Half a year on Habits, a column for each week. Three weeks on Today, all in one line. */
export const GRIDS: { habits: Grid; today: Grid } = {
  habits: {
    weeks: 26,
    size: 9.4,
    round: 2.5,
    width: 26 * 12.6 - 3.2,
    height: 7 * 12.6 - 3.2,
    at: (week, day) => ({ x: near(week * 12.6), y: near(day * 12.6) }),
  },
  today: {
    weeks: 3,
    size: 12.4,
    round: 3,
    width: 21 * 15.2 + 2 * 7.4 - 2.8,
    height: 12.4,
    at: (week, day) => ({ x: near(week * (7 * 15.2 + 7.4) + day * 15.2), y: 0 }),
  },
}

/** A square with round corners, as part of a path. */
export function square(x: number, y: number, size: number, round: number) {
  const side = near(size - 2 * round)
  const corner = (dx: number, dy: number) => `a${round} ${round} 0 0 1 ${dx} ${dy}`
  return (
    `M${near(x + round)} ${near(y)}h${side}${corner(round, round)}v${side}${corner(-round, round)}` +
    `h-${side}${corner(-round, -round)}v-${side}${corner(round, -round)}z`
  )
}

/**
 * All past days as two shapes, however many there are. Today is left out: it is drawn on its own,
 * so a tick never redraws the rest.
 */
export function pastDays(grid: Grid, weeks: Weeks, today: { week: number; day: number }) {
  let ticked = ''
  let empty = ''
  weeks.forEach((days, week) => {
    days.forEach((done, day) => {
      if (done === null || (week === today.week && day === today.day)) return
      const { x, y } = grid.at(week, day)
      // Half a unit in, so the outline ends where a filled square does.
      if (done) ticked += square(x, y, grid.size, grid.round)
      else empty += square(x + 0.5, y + 0.5, grid.size - 1, grid.round - 0.5)
    })
  })
  return { ticked, empty }
}
