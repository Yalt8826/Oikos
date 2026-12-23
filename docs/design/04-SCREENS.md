# 04 — Screens (single role: Yashas)

Conditions driving every rule below: used **at a desk in daylight** (college work), **on a gym
floor at 6am** (one thumb, smudged screen, between sets), and **in bed 23:00–01:30** (night owl,
low battery, planning tomorrow). Theme is **light-only** — bone paper (`ground`), ink rules,
chosen after the dark prototype was rejected; daylight desk + morning gym are the primary
contexts, and readability carries by 12.4:1 ink-on-paper contrast and 44px+ targets.
**The Seal** (bottom center, every screen except Login): tap = that screen's action (per 03 §Seal,
proposals pending DQ-1), hold = screen switcher.

---

### 1. Login
**Purpose:** one-time unlock; session persists.
**Worst moment:** session expired mid-day, re-login needed on the gym floor between sets,
cold hands, one thumb → masthead, two fields (44px), one button (52px), nothing else; error
as an inline mono line; autofocus username; return-key submits.
**Not on this screen:** signup, multi-user, password-reset UI (self-hosted: reset is a CLI/
agent task), theme toggle, any branding beyond the masthead.

### 2. Today (default)
**Purpose:** the kept book for today — tasks, food, habits in one glance.
**Worst moment:** 23:30 in bed, 12% battery, planning tomorrow with half attention → masthead
date legible from arm's length (27px Fraunces), first task entry readable without scroll,
capture bar always within thumb reach, totals strip static (no motion at low battery).
**Structure:** masthead → totals strip → capture bar → Today sheet (col-heads + entries,
carried last) → Food sheet (today's stubs + double-ruled total) → Habits sheet (week-grids).
**Not on this screen:** settings, week grids beyond 3 columns (scroll instead), task editing,
notes list, any chart larger than the habit rows.

### 3. Task detail
**Purpose:** run a task: sessions, subtasks, per-session notes.
**Worst moment:** next class in 1 minute, must stop the session and save a half-typed note →
stop button is a 52px olive bar pinned bottom, note draft auto-saves on stop (no dialog),
subtask tick stays 44px.
**Structure:** title (Fraunces) → session sheet (live chip `stamp` when running; past sessions
ruled, each with its mono duration + note) → subtasks sheet → notes sheet.
**Not on this screen:** recurrence editing (Today/Tasks owns it), deleting tasks (swipe-long
on Tasks list only), agent chat.

### 4. Notes
**Purpose:** shared human+agent notebook; quick capture lands here.
**Worst moment:** walking to class, one hand, an idea arriving → capture input pinned at top
under the masthead, 44px rows, newest first, author bylines small; no navigation needed to
capture.
**Structure:** capture bar → ruled sheet of notes; each note: body, mono timestamp, byline
(`YOU` / `NOESIS ·`).
**Not on this screen:** folders/tags in v1, edit-history, note→task conversion UI (v1.1 via
long-press), search (v1.1).

### 5. Food
**Purpose:** log meals as text or photo; see today's totals; see Hygeia's estimates land.
**Worst moment:** dining-hall light, tray in one hand, photographing a plate one-thumbed →
camera button is the bottom-right 52px thumb-zone action; text capture secondary; pending
stubs unmistakable (dashed red chip), totals never count pending entries.
**Structure:** totals strip (same component) → capture row (plus-glyph text capture · camera icon) → ruled
entries (kind glyph, time, estimate values or PENDING stub).
**Not on this screen:** recipe features, history beyond today (v1.1 scroll-back), manual
macro editing (correction = tell an agent, or long-press v1.1), weight logging.

### 6. Habits
**Purpose:** tick habits; watch the grids fill.
**Worst moment:** post-set, sweaty thumb, 20 seconds before the next exercise → each habit
card's tick target is the whole card head (52px+), stamp confirms without precision, no
confirm dialogs, offline ticks queue.
**Structure:** one HabitCard per habit (name, stamp state, 3 week-columns, scrollable);
add-habit is a kraft-dashed last row (44px).
**Not on this screen:** reminders/scheduling UI (agents handle nudges later), stats beyond
streak count, habit editing inline (add row → minimal sheet: name + done).

---

## Open questions (DQ)
| # | Question | Proposal |
|---|---|---|
| DQ-1 | Seal tap action per screen (03 §Seal lists proposals) | confirm or reassign: Today=capture · Tasks=new task · Task detail=start/stop · Notes=new note · Food=camera · Habits=tick next |
| DQ-2 | Switcher form when the Seal is held | vertical ruled list rising from the seal (proposed); alternatives: arc fan, grid |
| DQ-3 | Sign-out placement (Login has no Seal) | footer item inside the switcher sheet |
