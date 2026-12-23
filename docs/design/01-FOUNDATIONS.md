# 01 — Foundations (tokens)

All values verified for WCAG contrast (computed 2026-12-23; ratios inline).
No raw hex outside this file — enforced by grep in CI.

## Colour (dark / lamplight — verified on dark, 2026-12-23)
| Token | Hex | Use | Contrast |
|---|---|---|---|
| `ground` | `#221C15` | app ground (warm dark, lamplight) | — |
| `sheet` | `#2B241C` | content sheets (raised warm panel) | bone on it 12.35 |
| `bone` | `#EFE6D4` | body text, strong rules, numerals | 13.61 on ground |
| `ink-soft` | `#B3A78F` | secondary text, notes, dim titles | 7.10 on ground |
| `mut` | `#978D79` | mono labels, meta, col heads | 5.14 on ground |
| `tan` | `#C6A472` | serif section heads, capture dashes, icons | 7.19 on ground |
| `olive` | `#5E6547` | done-tick fill (bone checkmark on it 4.94) | — |
| `olive-text` | `#A9BD80` | streak text, seal ring, "settled" labels | 8.26 on ground |
| `stamp` | `#E2705B` | LIVE timer, PENDING stubs, today-ring, hold-arc | 5.38 on ground |
| `rule` | `#3B332A` | sheet borders, column rules | decorative |
| `rule-soft` | `#322B23` | entry separators | decorative |
| habit ramp | `#3A4527` / `#5C6D36` / `#93AA62` | heatmap levels 1–3 | decorative; today ring = stamp |
| `wax` | `#3D4430` | Seal body | bone monogram on it 8.19 |

**Floors:** body/secondary/meta text ≥4.5 on ground (all met — see ratios); strong structural
rules (masthead under, totals overline, double rule) render in `bone`, not `rule` — the book's
skeleton must read in the dark. Red and olive are never adjacent accents in one component.

## Icons — Greek vernacular (Yashas, 2026-12-23)
Two families, both 1.6px-stroke SVG line-work, round caps, 18px grid:
- **Identity icons (Greek)**: meander key (Today — also the masthead band, the only place it
  appears) · Doric column (Tasks) · wax tablet (Notes) · kylix (Food) · olive branch (Habits) ·
  klepsydra (sessions/timers) · laurel (streaks) · torch (capture). Stroke `tan` on
  ground/sheet; in switcher rows each carries its Greek name in mono (`ΕΡΓΑ`, `ΣΙΤΙΑ`, `ΕΘΗ`…).
- **Functional icons (geometric)**: camera, mic, check, plus, exit. Bone (in filled ticks) or
  `mut`/`tan` per placement.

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
