# 01 — Foundations (tokens)

Contrast ratios computed 2026-12-23 (WCAG), all on `ground`. No raw colour outside
`client/src/tokens.css` — a test enforces it, and that the two agree. The one exception is the picture of the
voyage and of the lock, which needs a sky and a sea: its colours are in `client/src/voyage/colours.ts`, those of the ships and
people close to the five below.

## Colour
| Token | Hex | Use | Contrast |
|---|---|---|---|
| `ground` | `#000000` | everything stands on it, sheets too | — |
| `text` | `#F4EFE0` | names, titles, the line under the title; also home's own colour | 18.27 |
| `text-quiet` | `#B3AD9F` | secondary text, a task that is done | 9.39 |
| `frame` | `#8F8A7D` | what can be pressed or typed in: tick boxes, fields, quiet buttons | 6.10 |
| `edge` | `#4A463D` | the outline of a card, an empty day | 2.23, never the only sign of anything |
| `rule` | `#2E2B25` | the line between two rows | decorative |
| `ink` | `#000000` | text and icons on a page's colour | 8.6 or more |
| `calendar` | `#C6A8F7` | lilac: events, their page | 10.35 |
| `tasks` | `#F0C24E` | gold: tasks, their page, the timer | 12.53 |
| `habits` | `#A3C262` | olive | 10.45 |
| `food` | `#F58A4E` | clay | 8.63 |
| `notes` | `#74BBF5` | blue | 10.17 |
| `problem` | `#FF7384` | something did not save | 8.04 |

A part of the page says whose it is with `.of-tasks`, `.of-habits` and so on, which sets `--own`;
every component draws with `--own` and never picks a page's colour itself. A new page needs one
token, one class and one icon.

`tasks` and `habits` are the closest pair, `food` and `problem` the next. They never sit side by
side without a word: a section has its heading, and a problem is always a sentence.

## Drawing
Icons are lines on a 24-unit square, 1.8 wide with round caps, 2.2 on the action button. Beside words
they are hidden from screen readers. The set is in `client/src/parts/Icon.tsx`.

| Icon | Means |
|---|---|
| Key | today, and the days after it |
| Sundial | the calendar, an event |
| Temple | tasks |
| Olive leaf | habits; a laurel sprig beside each one |
| Cup | food |
| Tablet | notes |
| Hourglass | a normal session |
| Tomato | a pomodoro |

**The band.** One line of Greek key under every title and on top of every sheet, 11px high, in the
page's colour. On home, the sheet for switching screens and Login it is all five, a fifth each,
changing between two keys and never inside one.

**The app's icon.** A temple in ivory on black, with four columns: gold, olive, clay and blue. The calendar came
later and has none.

## Habit squares
Ticked or empty only: `habit_tick` is one row per day, so there are no levels to show. Ticked is
filled, empty is an `edge` outline. Days still to come are not drawn, but for the set days of this week: an olive outline.
Today has an ivory ring.

| Where | Weeks | Laid out | Square | Labels |
|---|---|---|---|---|
| Habits | 26 | a column per week, Monday at the top | 9.4 | months |
| Today | 3 | one line, a gap between weeks | 12.4 | `7 Dec`, `14 Dec`, `This week` |
| PC, Habits | 52 | a column per week | 9.4 | months |
| PC, Today | 26 | a column per week | 9.4 | months |

## Type
| Role | Face | Size |
|---|---|---|
| Titles, section headings, names of habits and places | Fraunces 500–650 | 31 screen title · 24 sheet title · 18–21 the rest · 56 Login |
| Everything you read | Source Sans 3, 400 and 600 | 17 row title · 15–16 inputs, choices · 14 sub-line · 13 labels |
| Dates, times, totals, the stamp, the line under a task | IBM Plex Mono, 400 and 600 | 19 totals · 13 the rest · 76 session timer |

Nothing below 13px. All three are part of the app, so they work offline.

## Spacing, targets, shape
- Gutter 16px; cards 13px inside, corners 10px; rows 62px or higher
- Touch targets **minimum 44px**; the main button of a sheet 54px, the action button 60px
- The action button and its icon are the only circles. The stamp has 3px corners and stands at -2°
- The primary action lives in the bottom quarter of every screen except Login

## Formats
- Date: `Wednesday` as the title, `23 December` at its right; times `13:04`; timer `42:17`
- Counts: `1/4` in the tally, `1 of 4 done` in words; totals `1,650 kcal`, `96 g protein`
- Durations: `55 min in 2 sessions`, `2 h 10 min`
- Streaks: 7 a week `5 days running`; under 7 a week `2 of 4, 9 weeks running`
- The date shown is the 04:00-to-04:00 day: at 01:30 on Thursday the title still says `Wednesday`,
  unless Thursday was started by hand (ADR-006)

## Breakpoints
- Under 600px: phone layout, full width
- 600–1023px: phone layout in a centered 480px column
- From 1024px: wide layouts (04 §Desktop), gutter 40px or more, titles 46px, content up to 1312px with
  the band from edge to edge. Between columns 36px
