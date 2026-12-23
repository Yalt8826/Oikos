# OIKOS Design — doc set (direction: ALMANAC)

Chosen 2026-12-23 by Yashas: **Hearth × Ledger fusion** ("Almanac" — the household register).

## Hard constraints (Phase 0 — nothing below overrides these)
1. PWA inside an Android TWA — no browser chrome, system back gesture, status-bar theming, webview camera input
2. Exactly 6 screens in v1 (Login, Today, Task detail, Notes, Food, Habits)
3. Offline is a first-class state — queued/pending visually distinct everywhere
4. Two authors — human + agents; agent-written items always attributed
5. Live timers on Task detail
6. Data-dense visuals are load-bearing (habit heatmaps, food totals), not decoration
7. Single user, first-party login
8. Old Eudaimonia aesthetic is archived, not inherited
9. Theme: **light-only** — bone paper, ink-ruled (2026-12-23, 2nd revision: the dark "lamplight"
   version was built as a prototype and rejected by Yashas — "this only works in light mode")
10. **No emojis anywhere** — icons are drawn 1.6px-stroke SVG line-work (see 01 §Icons)
11. **No tab bar** — navigation is the Seal: one bottom-center control; tap = per-screen action, hold = screen switcher (see 03 §Seal)

## Resolved tension
"Small-and-ships vs distinctive design" → distinctiveness is spent in **one signature element**
(the rubber stamp) with a disciplined token file; structure borrows the ledger's rules, warmth
borrows the hearth's materiality. No other decoration.

## Doc map
| Doc | Contents |
|---|---|
| `00-PHILOSOPHY.md` | central claim, references, principles, non-adoption list |
| `01-FOUNDATIONS.md` | verified tokens (contrast-checked), type ramp, spacing, radii |
| `02-MOTION.md` | durations, easings, 4 signature moments, perf budget + gate |
| `03-COMPONENTS.md` | state matrices incl. domain states (queued, pending, carried) |
| `04-SCREENS.md` | all 6 screens, each with Worst moment + Not on this screen |
| `../adr/001-stack.md` | stack decision (FastAPI + SQLite + React PWA + TWA) |

Mockups (historical exploration): `mockups/` — hearth, iron, ledger, and `almanac.html` (the fused, chosen direction).
