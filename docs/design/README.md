# OIKOS Design — doc set (direction: LIT WINDOWS)

Chosen 2026-12-23 by Yashas, over Red-figure and Rooms, after Almanac was rejected in dark.

## Hard constraints (Phase 0 — nothing below overrides these)
1. A real Android app with the screens inside it (ADR-003) — system back gesture, drawn behind the status and
   navigation bars. The same screens open in a PC browser
2. Exactly 6 screens in v1 (Login, Today, Task detail, Notes, Food, Habits); everything else is a
   sheet over one of them (capture, log a meal, new/edit task, log a session, new habit, switcher)
3. Offline is a first-class state — queued/pending visually distinct everywhere
4. Two authors — human + agents; agent-written items always attributed
5. Live timers on Task detail
6. Data-dense visuals are load-bearing (habit heatmaps, food totals), not decoration
7. Single user, first-party login
8. Old Eudaimonia aesthetic is archived, not inherited
9. Theme: **dark-only** — a street at night (2026-12-23, 3rd revision; replaces the light-only rule)
10. **No emojis anywhere** — icons and scenes are drawn SVG (see 01 §Drawing)
11. **No tab bar** — navigation is the Kiosk: one bottom-center control; tap = per-screen action,
    hold = capture field + screen switcher (see 03 §Kiosk). On PC, where holding a mouse button is
    awkward, the four places are written at the top right instead (04 §Desktop)
12. **Failure is a first-class state too** — a write that did not save and an agent that did not
    answer are both visible, with a way forward (03 §Domain states)

## Resolved tension
"Small-and-ships vs distinctive design" → the picture on each screen is drawn **from the data**
(windows, diner panes, the running lamp), so there is no illustration to maintain separately.
New habits come from a building kit, never from new artwork.

## Doc map
| Doc | Contents |
|---|---|
| `00-PHILOSOPHY.md` | central claim, references, principles, non-adoption list |
| `01-FOUNDATIONS.md` | tokens (contrast-checked), building kit, type, spacing |
| `02-MOTION.md` | durations, easings, signature moments, perf budget + gate |
| `03-COMPONENTS.md` | state matrices incl. domain states (queued, pending, carried) |
| `04-SCREENS.md` | all 6 screens, each with Worst moment + Not on this screen; sheets; desktop; questions |
| `../PLAN.md` | what the app does, the data model, the build order |
| `../adr/001-stack.md` | stack decision (FastAPI + SQLite + React) |
| `../adr/003-phone-app.md` | why the phone app is built with Capacitor, and the smoothness test |
| `../adr/002-agents-and-hosting.md` | how agents reach the data, undo, deploys, backups |
| `../HOSTING.md` | what is installed on olympus, and how to undo it |

**Mockups to build from:** `mockups/lit-windows.html` (phone: 19 screens and states, building kit) and
`mockups/lit-windows-pc.html` (PC: 7 screens at 1440×900). They are static, and their tasks, meals, notes and histories are sample data.
Historical: hearth, iron, ledger, almanac, almanac-prototype (rejected; do not take values from them).
