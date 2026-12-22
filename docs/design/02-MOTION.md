# 02 — Motion

Motion answers actions or marks system events. It never decorates idle surfaces.
Respect `prefers-reduced-motion`: every motion below degrades to a 120ms opacity fade.

## Durations & easing
| Token | Value | Use |
|---|---|---|
| `instant` | 80ms ease-out | tap feedback, checkbox fill |
| `settle` | 160ms ease-out | entry insert, sheet expand |
| `press` | 180ms spring (1.06→1.0, light damping) | the stamp (finger-driven) |
| `solidify` | 240ms ease-in-out | queued→synced border transition |
| `hold` | 350ms linear | Seal hold-to-switch progress arc |

Springs only where a finger caused it; system decisions use curves (a fake bounce on a
background sync is a lie about who acted).

## Motion's three jobs here
1. Confirm (tick, stamp, send) · 2. Orient (screen enter: 8px rise + fade, one level only) ·
3. Sync-narrate (offline→online). Nothing else animates.

## Signature moments (5, budgeted)
1. **The stamp lands** — habit tick: stamp scales 1.06→1.0 with −2° settle, 180ms spring,
   single haptic (light). The one indulgence in the app.
2. **Timer goes live** — session start: timer chip text turns `stamp` red, one 120ms pulse
   of the chip border; then it just counts. Counting seconds do not animate (1Hz text swap).
3. **The stub pays itself** — queued entry syncs: dashed `rule` border solidifies to solid
   `olive` border over 240ms, dashed→solid, then border fades to `rule-soft`. The ticket got paid.
4. **Entry settles** — new entry/capture inserts: 8px rise + fade, 160ms; list below shifts once.
5. **The seal lifts** — hold on the Seal: a 1.5px `stamp` arc draws around the rim, 350ms
   linear; release early = arc fades, nothing opens; complete = the switcher rises 12px + fade
   160ms while the seal dims to 60%. Reduced-motion: hold still lasts 350ms, arc omitted,
   switcher opens at completion.

## Budget & gate
- Max 2 concurrent animated elements; no continuous animation except timer text swaps and the
  Seal's held arc (user-driven)
- Cold Today render ≤400ms to interactive (tested in B3 exit: `adb shell` dumpsys framestats
  on habit scroll ≥55fps; offline-queue drain animation must not run per-item — one grouped settle)
- Gate: B3 phase exit test includes a reduced-motion pass and the framestats check.
