# 01 — Foundations (tokens)

All values verified for WCAG contrast (computed 2026-12-23; ratios inline).
No raw hex outside this file — enforced by grep in CI.

## Colour (light — Hearth × Ledger, verified 2026-12-23; dark variant explored and rejected)
| Token | Hex | Use | Contrast |
|---|---|---|---|
| `ground` | `#F4EEDF` | app ground (warm bone paper) | — |
| `sheet` | `#FCF9F0` | content sheets | ink on it 13.63 |
| `ink` | `#1F2A40` | body text, strong rules | 12.40 on ground |
| `ink-soft` | `#57607A` | secondary text, notes, dim titles | 5.40 on ground |
| `mut` | `#6B644D` | mono labels, meta, col heads | 5.10 on ground |
| `walnut` | `#6A4E39` | serif section heads, icon strokes, capture dashes | 6.57 on ground |
| `olive` | `#5E6547` | done-tick fill (sheet checkmark on it 5.82), heatmap L3 | 5.29 as label text |
| `olive-deep` | `#454B31` | streak text, seal ring, active markers | 7.87 on ground |
| `stamp` | `#A6362B` | LIVE timer, PENDING stubs, today-ring, hold-arc | 5.70 on ground, 6.27 on sheet |
| `rule` | `#D9D2BE` | sheet borders, meander band, column rules | decorative |
| `rule-soft` | `#E8E2D0` | entry separators | decorative |
| habit ramp | `#B9C4A4` / `#88935F` / `olive` | heatmap levels 1–3 | decorative; today ring = stamp |
| `wax` | `#3D4430` | Seal body | paper monogram on it 8.77, sheet 9.65 |

**Floors:** body/secondary/meta text ≥4.5 on ground (all met — see ratios); strong structural
rules (masthead under, totals overline, double rule) render in `ink`, not `rule` — the book's
skeleton must read at arm's length. Red and olive are never adjacent accents in one component.

## Icons — Greek vernacular (Yashas, 2026-12-23)
Two families, both 1.6px-stroke SVG line-work, round caps, 18px grid:
- **Identity icons (Greek)**: meander key (Today — also the masthead band, the only place it
  appears) · Doric column (Tasks) · wax tablet (Notes) · kylix (Food) · olive branch (Habits) ·
  klepsydra (sessions/timers) · laurel (streaks) · torch (capture). Stroke `walnut` on
  ground/sheet; in switcher rows each carries its Greek name in mono (`ΕΡΓΑ`, `ΣΙΤΙΑ`, `ΕΘΗ`…).
- **Functional icons (geometric)**: camera, mic, check, plus, exit. Sheet (checkmarks inside
  filled ticks) or `mut`/`walnut` per placement.

No emoji anywhere — grep-enforced in CI alongside raw-hex lint.

## Type
| Role | Face | Weight/size | Notes |
|---|---|---|---|
| Display (masthead, section heads, habit names) | Fraunces 650/500 | 27/16/15px, ls −0.02em | the warm voice |
| Body & entry titles | Source Sans 3 400/600 | 15.5/16px titles, 12.5–14.5 meta | the working voice |
| Numerals, timers, labels, stamps | IBM Plex Mono 400/600 | 17/11/9.5px, labels ls +0.1em | tabular by default |

Line length: titles one line, ellipsize; notes wrap at ~60ch max.

## Spacing & targets
- 8px baseline grid; screen gutter 18px; sheet padding 12px; entry padding 11px vertical
- Touch targets: **minimum 44×44px; habit tick and session stop 52×52px** (worst moments in 04)
- Thumb zone: primary action of every screen lives in the bottom 25% (capture ⊕, camera, TICK)

## Radii & lines
- Sheets 10px · ticks 6px · chips/stamps: chips 999px rounded, **stamps sharp 2px** (stamp look)
- Rules: 1px `rule`/`rule-soft`; column-head underline and totals overline 1px `ink`;
  masthead under and totals under **2px solid `ink`**; food totals close with **3px double rule**
- Elevation: none inside the app (flat paper); the OS owns shadows

## Formats
- Dates: `TUESDAY · DECEMBER 23 · 2026` (masthead), `13:04` elsewhere; durations `42:17`; 
  counts `3/5`; minutes `55 m`; kcal `1,650` (comma thousands)
- Stamps: `TICKED TODAY` · `PENDING` · `QUEUED` — mono 9.5–10px, ls +0.05em, sharp border,
  −2° rotation on celebratory stamps only (today-stamp), never on PENDING/QUEUED
