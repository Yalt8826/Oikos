# OIKOS Design — doc set (direction: ALMANAC ON BLACK)

Chosen 2026-12-23 by Yashas after using Lit windows (v0.1) for real: Almanac's layout, icons and
stamps, on pure black, with one colour for each page.

## Hard constraints (Phase 0 — nothing below overrides these)
1. A real Android app with the screens inside it (ADR-003) — system back gesture, drawn behind the status and
   navigation bars. The same screens open in a PC browser
2. Exactly 11 screens (Login, Today, Calendar, Tasks, Task page, Notes, Food, Habits, Settings, Agents, Closed apps); everything else
   is a sheet over one of them (capture, log a meal, new/edit task or event, log a session, new habit, switcher)
3. Offline is a first-class state — queued/pending visually distinct everywhere
4. Two authors — human + agents; agent-written items always attributed
5. Live timers on the task page
6. Data-dense visuals are load-bearing (habit heatmaps, food totals), not decoration
7. Single user, first-party login
8. Old Eudaimonia aesthetic is archived, not inherited
9. Theme: **dark-only**, on pure black (2026-12-23, 4th revision)
10. **No emojis anywhere** — icons are drawn SVG (see 01 §Drawing)
11. **No tab bar** — navigation is the action button: one bottom-center control; tap = per-screen action,
    hold = switch screens (see 03 §Action button). On PC, where holding a mouse button is
    awkward, the places are written at the top right instead (04 §Desktop)
12. **Failure is a first-class state too** — a write that did not save and an agent that did not
    answer are both visible, with a way forward (03 §Domain states)

## Resolved tension
"Professional vs with a character of its own" → the layout is a plain, ruled page; the character is
in three small things that cost nothing to keep: the Greek key, the stamp, and the page colours.

## Doc map
| Doc | Contents |
|---|---|
| `00-PHILOSOPHY.md` | central claim, references, principles, non-adoption list |
| `01-FOUNDATIONS.md` | tokens (contrast-checked), icons, habit squares, type, spacing |
| `02-MOTION.md` | durations, easings, signature moments, perf budget + gate |
| `03-COMPONENTS.md` | state matrices incl. domain states (queued, pending, carried) |
| `04-SCREENS.md` | every screen, each with Worst moment + Not on this screen; sheets; desktop; questions |
| `../PLAN.md` | what the app does, the data model, the build order |
| `../adr/001-stack.md` | stack decision (FastAPI + SQLite + React) |
| `../adr/003-phone-app.md` | why the phone app is built with Capacitor, and the smoothness test |
| `../adr/005-widgets.md` | how the widgets get their data and send ticks, and what Android does not allow |
| `../adr/002-agents-and-hosting.md` | how agents reach the data, undo, deploys, backups |
| `../HOSTING.md` | what is installed on olympus, and how to undo it |

**Mockup to build from:** `mockups/almanac-black.html` (every phone screen, two sheets, Today on a
PC). It is static, and its tasks, meals, notes and histories are sample data.
**Phone widgets:** `mockups/widgets.html`, two or three versions of each and their states. Built from it: Today A,
Habits B and Add task A, chosen 2026-12-24 (03 §Phone widgets).
**Calendar:** `mockups/calendar.html`, a working drawing for the PC and the phone, chosen 2026-12-24. All of
it is built (PLAN §Phase 8).
**The lock:** `mockups/lock.html`, a working drawing, chosen 2026-12-28. Built so far: closed during a session (PLAN §Phase 9).
Historical, do not take values from them: lit-windows, lit-windows-pc (v0.1), hearth, iron, ledger,
almanac, almanac-prototype.
