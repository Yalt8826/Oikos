# 02 — Motion

Motion answers actions or marks system events. It never decorates idle surfaces: no twinkling
windows, no drifting sky. With `prefers-reduced-motion`, everything below becomes an instant change.

## Durations & easing
| Token | Value | Use |
|---|---|---|
| `instant` | 80ms ease-out | tap feedback, button press |
| `lights-on` | 140ms ease-out | a window lighting |
| `settle` | 160ms ease-out | row insert, screen enter |
| `awning` | 200ms ease-out | Kiosk sheet opening or closing |
| `blind` | 240ms ease-in-out | queued → synced |
| `hold` | 350ms linear | Kiosk hold progress |

## Signature moments (5, budgeted)
1. **The light comes on** — tick: the window fills with `light` over 140ms, one light haptic. On
   Habits, today's window on the building and the "Done today" sign light together.
2. **The lamp goes on** — session start: the diner strip fills left to right, 200ms, once. After that
   only the digits change; seconds never animate.
3. **The blind goes up** — a queued item syncs: the blind rises over 240ms and the window is fully lit.
4. **The estimate arrives** — mint dashes become a lit pane, the totals change once. No count-up.
5. **The kiosk opens** — hold: the counter fills with `awning` from the left over 350ms; let go early
   and it empties, nothing opens. On completion the awning widens to the full screen and the sheet rises.
   On PC there is no hold: a click or shortcut opens the sheet in place, 200ms fade.

A blind that comes loose (didn't save) and an estimate that turns late change instantly. Trouble is
never animated for attention.

## Budget & gate
- Max 2 animated elements at once; animate `opacity` and `transform` only
- A building's windows are **two SVG paths** (lit, unlit), not one node per day; today's window is
  its own element so a tick never redraws the rest
- Queue drain is one grouped change, never one animation per item
- Cold Today render ≤400ms to interactive; habit scroll ≥55fps (`adb shell` dumpsys framestats)
- Gate: the end of Phase 1 includes a reduced-motion pass and the framestats check
