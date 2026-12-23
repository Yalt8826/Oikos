/** docs/design/01-FOUNDATIONS.md, Building kit. Colours live in tokens.css as --wall-1 and so on. */
export const ROOFS = ['tank', 'pediment', 'steps', 'saw'] as const
export type Roof = (typeof ROOFS)[number]
export type Look = { roof: Roof; wall: 1 | 2 | 3 | 4 }

/** Habit n takes roof n and wall n. After four, the pairing shifts by one so no two match. */
export function lookOf(position: number): Look {
  const round = Math.floor(position / 4)
  return {
    roof: ROOFS[position % 4] ?? 'tank',
    wall: (((position + round) % 4) + 1) as Look['wall'],
  }
}

/** One column per week, oldest first; seven days, Monday first; null for days still to come. */
export type Weeks = readonly (readonly (boolean | null)[])[]

/** Window sizes on the phone: 26 weeks on Habits, 14 on Today. */
export const GRIDS = {
  habits: { weeks: 26, width: 8.4, height: 11, pitchX: 13.35, pitchY: 17 },
  today: { weeks: 14, width: 7.4, height: 11, pitchX: 12, pitchY: 17.5 },
}
export type Grid = (typeof GRIDS)[keyof typeof GRIDS]

/**
 * All past windows as two shapes, however many days there are. Today is left out: it is drawn on
 * its own, so a tick never redraws the rest.
 */
export function windowPaths(grid: Grid, weeks: Weeks, today: { week: number; day: number }) {
  let lit = ''
  let unlit = ''
  weeks.forEach((days, week) => {
    days.forEach((done, day) => {
      if (done === null || (week === today.week && day === today.day)) return
      const { x, y } = windowAt(grid, week, day)
      const shape = `M${x} ${y}h${grid.width}v${grid.height}h-${grid.width}z`
      if (done) lit += shape
      else unlit += shape
    })
  })
  return { lit, unlit }
}

export function windowAt(grid: Grid, week: number, day: number) {
  return { x: Number((week * grid.pitchX).toFixed(2)), y: day * grid.pitchY }
}
