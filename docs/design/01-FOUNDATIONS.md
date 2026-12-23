# 01 — Foundations (tokens)

Contrast ratios computed 2026-12-23 (WCAG). No raw hex outside this file — enforced by grep in CI.

## Colour
| Token | Hex | Use | Contrast |
|---|---|---|---|
| `ground` | `#091A1B` | street, app ground | — |
| `panel` | `#102F2F` | food strip, sheets, inputs | text on it 12.63 |
| `sky-top` / `sky-low` | `#0B2325` / `#1F504C` | sky gradient; `sky-low` is also the raised button | text 8.04 on `sky-low` |
| `far` | `#17403E` | distant skyline | decorative |
| `street` | `#2A5A55` | the line buildings stand on | decorative |
| `line` | `#17393A` | row separators | decorative |
| `text` | `#EDF3E6` | body, titles | 15.80 on ground |
| `text-quiet` | `#A3BDB4` | secondary text, placeholders | 8.93 on ground, 7.14 on panel |
| `light` | `#F7EBA6` | lit windows, running session, primary action | 14.80 on ground |
| `ink` | `#13201A` | text on `light` | 13.92 |
| `ink-quiet` | `#4C4A25` | secondary text on `light` | 7.52 |
| `agent` | `#A9E5CB` | agent names, agent work, pending estimates | 12.56 on ground, 10.04 on panel |
| `awning` / `awning-cream` | `#A8432F` / `#F3E3C4` | Kiosk stripes, diner, lamp | `#FFF3E2` on awning 5.46 |
| `frame` | `#6F948C` | open tick outline, dashed add row | 5.35 on ground |

`awning` is a building material, not an error colour. Errors are plain `text` in words, beside the
field or row they belong to.

## Building kit (habits)
Habit n takes roof n and wall n; after four, shift the pairing by one so no two match.
| # | Roof | Wall | Shade (ground floor) | Cornice | Unlit window | Quiet text |
|---|---|---|---|---|---|---|
| 1 | flat, with tank | `#54261F` brick | `#3E1A17` | `#6B3329` | `#33130F` | `#E8C9BC` |
| 2 | pediment | `#0C2B2B` bottle | `#0A2222` | `#1A4A47` | `#174440` | `#B4CCC3` |
| 3 | stepped gable | `#43233F` plum | `#321830` | `#5B3355` | `#2A1228` | `#E0C6DB` |
| 4 | sawtooth | `#4B3817` umber | `#372911` | `#644C22` | `#2A1F0B` | `#E6D5AC` |

Lit window on every wall ≥ 9.26:1; quiet text on every shade ≥ 9.73:1 and cornice ≥ 5.57:1.

**Scenery.** A few more colours belong to one drawing each and carry no meaning: the front door on
Login, window mullions, the skyline. They are named in `client/src/tokens.css` and used nowhere else.
Label on the door: `#FFE9DA`, 8.81:1 on its panels and 6.95:1 on the door itself.

**Windows.** One column per week, seven rows Monday to Sunday, newest week on the right. Lit or
unlit only: `habit_tick` is one row per day, so there are no levels to show. Days still to come have
no window. Today has a white outline whether lit or not.

| Where | Weeks | Window | Pitch | Months on cornice |
|---|---|---|---|---|
| Phone, Today | 14 | 7.4×11 | 12×17.5 | no |
| Phone, Habits | 26 | 8.4×11 | 13.35×17 | yes |
| PC, Today | 26 | 8.4×11 | 13.9×17 | yes |
| PC, Habits | 52 | 7.6×13 | 11.75×20 | yes |

Older weeks may run off the left edge; today must always be visible.

## Drawing
Flat shapes, one shade plane at most, no outlines around forms. Small glyphs (back, plus, camera,
stop) are 2.2–2.4px strokes with round caps. Every scene SVG has a one-sentence `aria-label`;
glyphs beside text are `aria-hidden`.

## Type
| Role | Face | Size |
|---|---|---|
| Titles, numerals, building names, primary actions | Sofia Sans Condensed 700–800 | 44 screen title · 104 session timer and kcal · 44 inline timer · 20–31 the rest |
| Everything you read | Sofia Sans 400–600 | 17 row title · 16 inputs · 15 sub-line · 14 meta · 13 months only |

Nothing below 13px. Timers use `font-variant-numeric: tabular-nums`. Self-host both fonts (offline).

## Spacing, targets, shape
- Screen gutter 20px; rows 55–66px high
- Touch targets **minimum 44px**; Stop, Come in, habit ground floors and the Kiosk ≥ 52px
- Corners are square. Exceptions: the diner's front corner, the round Stop button, awning scallops
- The primary action lives in the bottom quarter of every screen except Login

## Formats
- Date: `Wednesday` as the title, `23 December` under it; times `13:04`; timer `42:17`
- Totals `1,650 kcal`, `96 g protein`; durations `55 min in 2 sessions`, `2 h 10 min`
- Streaks: 7 a week `5 days running`; under 7 a week `2 of 4 this week, 9 weeks running`
- The date shown is the 04:00-to-04:00 day: at 01:30 on Thursday the title still says `Wednesday`

## Breakpoints
- Under 600px: phone layout, full width
- 600–1023px: phone layout in a centered 480px column on `ground`, the sky running full width behind it
- From 1024px: wide layouts (04 §Desktop), gutter 64px, titles 60px, content up to 1440px
