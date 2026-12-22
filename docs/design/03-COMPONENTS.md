# 03 — Components (state matrices first)

Domain states (generic kits don't have these — they're specified once here, globally):
**QUEUED** (written offline, awaiting sync — dashed kraft border, italic note, never red) and
**PENDING** (with Hygeia: awaiting an estimate — dashed stamp-red stub chip). **CARRIED** is a
data attribute, rendered as a mono meta tag, not a state.

## TaskEntry
| State | Anatomy deltas | Motion |
|---|---|---|
| default | tick hollow (olive border), title ink 600 | — |
| live | session chip text `stamp`, `▸` suffix | signature #2 (one pulse, then static count) |
| done | tick filled olive ✓, title stays ink (no strikethrough — a kept book doesn't redact) | instant fill |
| carried | title `ink-soft`, meta `carried from yesterday` | — |
| queued | tick hollow with dashed border, meta `tick queued — offline` italic, sheet edge dashed | signature #3 on sync |
| agent-updated | byline row `NOESIS ·` mono 10px stamp-red text, ink-soft body | settle 160ms on insert |

Never: red title, strikethrough, grey-out of done tasks (opacity only in `carried`).

## HabitCard
| State | Deltas |
|---|---|
| idle-today | today cell outlined (stamp ring), no stamp, TICK implicit via card tap (52px target) |
| ticked-today | `TICKED TODAY` stamp (rotated −2°) beside name, today cell filled to ramp level, signature #1 |
| queued | stamp shows `QUEUED` (sharp, upright, dashed, `mut` — not red) |

Heatmap cells: 3 olive levels + empty `sheet`; today cell gets 1.5px stamp ring. Max shown:
3 week-columns on phone (scrollable left for more, mono W-numbers).

## CaptureBar
idle (dashed walnut border, italic placeholder, 📷🎙️ glyphs) · composing (border solidifies
ink-soft) · queued (dashed `mut`, stub chip `QUEUED` count if >0 lives beside the totals strip).

## Totals strip
3–4 cells, mono numerals, 1px `rule-soft` separators, sheet ground; a pending cell shows
`+1 ⏳` in `ink-soft` — the stub chip itself lives on the Food screen, not here.

## Sheet (container)
loading: none (<300ms) · empty: one italic ink-soft line, no illustration · error: inline
mono line in `stamp`, retry text-link — never a modal.

## TabBar
5 tabs (Today/Tasks/Notes/Food/Habits), mono 9.5px + 20px glyph block; active: `olive-deep`
text + **3px stamp-red top rule** (the active tab is "where life is"); no badges in v1.
