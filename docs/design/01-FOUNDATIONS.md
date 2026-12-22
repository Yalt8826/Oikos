# 01 — Foundations (tokens)

All values verified for WCAG contrast (computed 2026-12-23; ratios inline).
No raw hex outside this file — enforced by grep in CI.

## Colour
| Token | Hex | Use | Contrast |
|---|---|---|---|
| `paper` | `#F4EEDF` | app ground | — |
| `sheet` | `#FCF9F0` | content sheets | ink on it 13.63 |
| `ink` | `#1F2A40` | body text, strong rules | 12.40 on paper |
| `ink-soft` | `#57607A` | secondary text, notes | 5.40 on paper |
| `mut` | `#6B644D` | mono labels, meta | 5.10 on paper |
| `walnut` | `#6A4E39` | serif section heads, capture border | 6.57 on paper |
| `olive` | `#5E6547` | done ticks, habit fills (mid) | 5.29 on paper |
| `olive-deep` | `#454B31` | active tab, streak text, filled chips | 7.87 on paper |
| `stamp` | `#A6362B` | LIVE timer, PENDING stubs, today-stamp | 5.70 on paper |
| `rule` | `#D9D2BE` | sheet borders, column rules | decorative (3:1 not required; never sole signal) |
| `rule-soft` | `#E8E2D0` | entry separators | decorative |
| habit ramp | `#B9C4A4` / `#88935F` / `olive` | heatmap levels 1–3 | level 3 = olive |

**Floors:** body/secondary text ≥4.5 (met); any text <18px must use `ink`, `ink-soft`,
`mut`, `olive-deep`, or `walnut` — never `olive` or `rule` tones. Red and olive are never
adjacent accents in one component.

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
