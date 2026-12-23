# 02 — Motion

Motion answers actions or marks system events. It never decorates idle surfaces. With
`prefers-reduced-motion`, everything below becomes an instant change.

## Durations & easing
| Token | Value | Use |
|---|---|---|
| — | 80ms ease-out | the action button giving way under a finger |
| `mark` | 140ms ease-out | a tick, a stamp, today's square |
| `settle` | 160ms ease-out | screen enter, the thin title bar, a list opening from its field |
| `sheet-moves` | 200ms ease-out | a sheet opening or closing; on a PC it rises 16px and fades in |
| `saved` | 240ms ease-in-out | queued → synced |
| — | 200ms linear | the ring while the action button is held |

## Signature moments
1. **The stamp comes down** — tick a habit: "Ticked today" lands from 1.35 times its size, slightly
   crooked, as the square for today fills. One light haptic.
2. **The box fills** — tick a task: 140ms. The habit that counts it is stamped at the same moment.
3. **The ring closes** — hold the action button: a line runs round it in 200ms and the sheet rises.
   Let go early and it is gone, nothing opens.
4. **Saved** — a queued tick syncs: its dashes become solid. No sound, no message.
5. **The estimate arrives** — a dashed "Estimating" becomes numbers, the totals change once. No
   count-up.

Trouble is never animated for attention. Only the timer's digits change while a session runs.

## Budget & gate
- Animate `opacity` and `transform` only. The ring's line is the one exception, on 74px for 130ms
- A habit's squares are **two SVG paths** (ticked, empty), not one node per day; today's square is
  its own element so a tick never redraws the rest
- Queue drain is one grouped change, never one animation per item
- Cold Today render ≤400ms to interactive; habit scroll ≥55fps (`adb shell` dumpsys framestats)
