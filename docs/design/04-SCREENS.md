# 04 — Screens (single role: Yashas)

Conditions driving every rule below: used **at a desk in daylight** (college work), **on a gym
floor at 6am** (one thumb, smudged screen, between sets), and **in bed 23:00–01:30** (night owl,
low battery, planning tomorrow). Theme is **dark-only**; daylight readability is carried by 15.8:1
text and by large numerals, and bed use by keeping lit areas small (00 §Principles 2).
Visual reference: `mockups/lit-windows.html` (phone), `mockups/lit-windows-pc.html` (PC).
**The Kiosk** (bottom center): tap = that screen's action, hold = capture + switcher (03 §Kiosk).

---

### 1. Login
**Purpose:** one-time unlock; session persists.
**Picture:** your own front door, porch lights on. The two door panels are the two fields.
**Worst moment:** session expired mid-day, re-login needed on the gym floor between sets,
cold hands, one thumb → two fields (52px), one button (60px, "Come in"), nothing else; error as
a sentence under the password; autofocus name; return-key submits.
**Not on this screen:** signup, multi-user, password-reset UI (self-hosted: reset is a CLI/
agent task), theme toggle, the Kiosk.

### 2. Today (default)
**Purpose:** tonight's street — habits, tasks and food in one glance.
**Picture:** the first two habit buildings, 14 weeks each.
**Worst moment:** 23:30 in bed, 12% battery, planning tomorrow with half attention → weekday
legible from arm's length (44px), first task readable without scroll, Kiosk within thumb reach,
nothing moving except the timer digits.
**Structure:** sky with date and done count → buildings → session strip (if running) → task rows,
carried last → food totals and any pending meal → tomorrow (its weekday as the heading, what is
due, "Add for tomorrow") → Kiosk. Scrolled, the date shrinks to a 56px bar.
**Tomorrow** can be added to but not ticked, so its windows are plain dark frames.
**Later**, below tomorrow, lists tasks due on neither day with when they come up ("Friday", "1 January",
"Every Sunday"). Without it they could not be found or changed. Hidden when empty.
**A new version** of the app is offered in a strip above the tasks: "A new version is ready: v0.2"
with Update, then Downloading, then Android's own question. If it fails: Try again.
**First day:** two marked-out plots ("Build your first habit") and one plain line each for tasks,
meals and notes.
**No connection:** the line under the date says since when and how many things are waiting.
**Not on this screen:** settings, months or stats (Habits has them), task editing, notes list.

### 3. Task detail
**Purpose:** run a task: sessions, subtasks, per-session notes.
**Picture:** one lit window with someone reading at a desk; the timer is written on the glass. With no
session running the window is dark, shows the total time so far, and the Kiosk says "Start".
**Worst moment:** next class in 1 minute, must stop the session and save a half-typed note →
"Stop and save note" is a full-width 80px bar pinned at the bottom, one tap does both, no dialog;
subtask ticks stay 44px.
**Structure, running:** back → window (title, timer) → subtasks → note for this session → past
sessions (below the fold) → Stop bar.
**Structure, not running:** back and Edit → dark window (title, total) → subtasks, Add a subtask →
past sessions (when, note, duration) with "Log one" → Kiosk.
**Not on this screen:** agent chat, charts of time spent.

### 4. Notes
**Purpose:** shared human+agent notebook; quick capture lands here.
**Picture:** a street lamp; the newest note is in its light.
**Worst moment:** walking to class, one hand, an idea arriving → input pinned under the title, Save
beside it, newest first; no navigation needed to capture.
**Structure:** title and lamp → input → newest note in the light → older notes as rows.
**Not on this screen:** folders/tags in v1, edit-history, note→task conversion UI (v1.1 via
long-press), search (v1.1).

### 5. Food
**Purpose:** log meals as text or photo; see today's totals; see Hygeia's estimates land.
**Picture:** a diner. Kcal is the roof sign, each meal is a pane.
**Worst moment:** dining-hall light, tray in one hand, one thumb → the Kiosk opens Log a meal with
the keyboard up; three words are enough; a photo is one more tap. Pending meals are unmistakable
(mint dashes and the agent's name), totals never count them.
**When Hygeia does not answer:** after 2 hours the entry says so and offers "Ask again" and "Type
it in" (kcal and protein). If the photo test in Phase 4 passes, the Kiosk becomes "Photo" and opens the camera.
**Structure:** diner with totals → text entry → meals, newest first (time, kcal, protein, or who is
estimating) → Kiosk.
**Not on this screen:** recipe features, history beyond today (v1.1 scroll-back), manual
macro editing of an estimate that did arrive (correction = tell an agent, v1.1), weight logging.

### 6. Habits
**Purpose:** tick habits; watch the windows fill.
**Picture:** the whole screen: one building per habit, 26 weeks each.
**Worst moment:** post-set, sweaty thumb, 20 seconds before the next exercise → the Kiosk already
names the next open habit; each ground floor is a 62px button; no confirm dialogs; offline ticks queue.
**Structure:** title and one-line status → buildings, scrolling → "Build a new habit" as an empty
dashed lot → Kiosk.
**Streak line:** against the weekly target (01 §Formats). Missing a rest day costs nothing.
**Not on this screen:** reminders/scheduling UI (agents handle nudges later), stats beyond
the streak line.

---

## Desktop
From 1024px the same six screens, the same parts and the same words, laid out wide. No new content,
no features the phone lacks. Between 600 and 1023px: the phone layout in a centered column.

| Screen | Wide layout |
|---|---|
| Login | the whole house front, windows dark, your door in the middle |
| Today | the full street across the top: every habit (26 weeks), the Kiosk standing between them and the diner. Below: session and tasks · tomorrow and latest notes · today's meals |
| Task detail | the window on the left; subtasks, note, past sessions and Stop on the right |
| Notes | writing box and newest note under the lamp; older notes on the right |
| Food | four large panes, each meal's numbers directly under its own pane; type or drop a photo below |
| Habits | two buildings per street, a full year each; the next plots are marked out |

- **Places** are four words at the top right, then a quiet Sign out; the current place is `light`. This is the one difference
  in navigation from the phone, because holding a mouse button is awkward.
- **The Kiosk** stands on the street on Today and Habits and always says Capture. Notes and Food
  have their box on the page already; Task detail has the Stop bar.
- **Keys:** `N` capture · `1`–`4` places · `Space` start or stop on Task detail · `Esc` close ·
  `Ctrl+Enter` save. Never while a text field has focus, except `Esc` and `Ctrl+Enter`.
- More than two habits on Today: the street scrolls sideways; the Kiosk and diner stay put.
- Every target keeps its 44px; hover only brightens a frame, it never reveals anything.

---

## Questions
| # | Question | Status |
|---|---|---|
| DQ-1 | Kiosk tap action per screen | as drawn: Today = Capture · Notes = New note · Food = Log meal · Habits = Tick next · Task detail = Start |
| DQ-2 | Switcher form when held | as drawn: a capture field, then four places with one line of status each |
| DQ-3 | Sign-out placement (Login has no Kiosk) | as drawn: bottom of the switcher sheet; on PC, after the places at the top right |
| DQ-4 | Where tasks are added, edited and deleted | **decided 2026-12-23:** added through Capture → Task, edited and deleted from Task detail. No Tasks list screen |
| DQ-5 | Does a habit follow its task? | **decided 2026-12-23:** yes, one tick for both |
