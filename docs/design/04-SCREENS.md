# 04 — Screens (single role: Yashas)

Conditions driving every rule below: used **at a desk in daylight** (college work), **on a gym
floor at 6am** (one thumb, smudged screen, between sets), and **in bed 23:00–01:30** (night owl,
low battery, planning tomorrow). Theme is **dark-only**, on pure black; daylight readability is
carried by 18:1 text and large figures, and bed use by most of the screen being off.
Visual reference: `mockups/almanac-black.html`, every phone screen and Today on a PC.
**The round button** (bottom center): tap = that screen's action, hold = switch screens (03 §Round button).

---

### 1. Login
**Purpose:** one-time unlock; session persists.
**Worst moment:** session expired mid-day, re-login needed on the gym floor between sets,
cold hands, one thumb → two fields (52px), one button (56px, "Come in"), nothing else; error as
a sentence under the button; return-key submits.
**Structure:** Oikos → the four icons in their colours → the band in all four → name, password, Come in.
**Not on this screen:** signup, multi-user, password-reset UI (self-hosted: reset is a CLI/
agent task), theme toggle, the round button.

### 2. Today (home)
**Purpose:** the day on one page — tasks, habits, food and notes at a glance.
**Worst moment:** 23:30 in bed, 12% battery, planning tomorrow with half attention → first task
readable without scroll, round button within thumb reach, nothing moving except the timer digits.
**Structure:** header with the date and the band in all four colours → the quote of the day → tally → Tasks, carried ones
last → Habits, three weeks each, ticked right here → Food (totals and any pending meal) → Notes (the
newest) → tomorrow (its weekday as the heading, "Add for tomorrow") → Later. Food and Notes come
with their phases; until then they are absent, not empty.
**Tomorrow** can be added to but not ticked, so its boxes are faint outlines.
**Later** lists tasks due on neither day with when they come up ("Friday", "1 January", "Every
Sunday"). Without it they could not be found or changed. Hidden when empty.
**A new version** of the app is offered in a card above the tally: "A new version is ready: v0.2"
with Update, then Downloading, then Android's own question. If it fails: Try again.
**First day:** one line for tasks, and "Add your first habit" in a dashed box.
**Not on this screen:** settings (their own page), months or stats (Habits has them), notes list.

### 3. Task page
**Purpose:** run a task: its timer, its notes, and everything done on it before.
**Worst moment:** next class in 1 minute, must stop with a half-typed note → "Stop and save" is a
full-width 60px bar pinned at the bottom; the note has been saving itself all along, no dialog.
**Structure:** back, title and Edit → the tick and how it repeats → two tabs:
- **Timer:** the digits → while running, Note for this session → Previous sessions, newest first
  (day, from and to, how long, note), 30 and then "Show all 124" → round button, "Start", or the Stop bar.
- **Notes:** "Write a note" → every note, newest first: those written here and those of sessions.
  Going back with a note half typed keeps it.
**Still to come:** Parts (subtasks) on the Timer tab, and adding a session that was not timed.
**Not on this screen:** agent chat, charts of time spent.

### 4. Notes
**Purpose:** shared human+agent notebook; quick capture lands here.
**Worst moment:** walking to class, one hand, an idea arriving → input pinned under the title,
newest first; no navigation needed to capture.
**Structure:** header → "Write a note" → one card, newest first: text, then who and when.
**Not on this screen:** folders/tags in v1, edit-history, note→task conversion UI (v1.1 via
long-press), search (v1.1).

### 5. Food
**Purpose:** log meals as text or photo; see today's totals; see Hygeia's estimates land.
**Worst moment:** dining-hall light, tray in one hand, one thumb → the round button opens Log a meal
with the keyboard up; three words are enough; a photo is one more tap. Pending meals are unmistakable
(a dashed "Estimating"), totals never count them.
**When Hygeia does not answer:** after 2 hours the entry says so and offers "Ask again" and "Type
it in" (kcal and protein). If the photo test in Phase 4 passes, the round button opens the camera.
**Structure:** header → kcal, protein, how many are estimating → meals, newest first (time, kcal,
protein, or "Estimating") → round button.
**Not on this screen:** recipe features, history beyond today (v1.1 scroll-back), manual
macro editing of an estimate that did arrive (correction = tell an agent, v1.1), weight logging.

### 6. Habits
**Purpose:** tick habits; watch the squares fill.
**Worst moment:** post-set, sweaty thumb, 20 seconds before the next exercise → the round button
already names the next open habit; every card has its own 44px Tick; no confirm dialogs; offline
ticks queue.
**Structure:** header with `1 of 3 today` → a card for each habit, 26 weeks → "New habit" → round button.
**Streak line:** against the weekly target (01 §Formats). Missing a rest day costs nothing.
**Not on this screen:** reminders/scheduling UI (agents handle nudges later), stats beyond
the streak line.

### 7. Settings
**Purpose:** the quotes for Today, and signing out.
**Worst moment:** a quote heard somewhere, to be kept before it is forgotten → the round button opens
the sheet with the keyboard up; Add quote saves and closes it.
**Structure:** header → Quotes, newest first, "Add a quote" → Sign out, which warns only when
something unsaved would be lost.
**Not on this screen:** theme, notifications, account.

---

## Desktop
From 1024px the same six screens, the same parts and the same words, laid out wide. No new content,
no features the phone lacks. Between 600 and 1023px: the phone layout in a centered column.

| Screen | Wide layout |
|---|---|
| Login | the phone's, centered |
| Today | three columns: tasks and tomorrow · habits, 26 weeks each · food, notes and capture. No tally: everything is in view |
| Task page | timer and Stop on the left; parts, note and past sessions on the right |
| Notes | writing box and newest note on the left; older notes on the right |
| Food | totals and Log a meal on the left (type or drop a photo); meals on the right |
| Habits | two cards per row, a full year each |

- **Places** are at the top right with icon and colour, then a quiet Settings; the current one is
  underlined. This is the one difference in navigation from the phone, because holding a mouse
  button is awkward.
- **The round button** is there on Today and Habits and always means Capture. Notes and Food
  have their box on the page already; Task page has the Stop bar.
- **Keys:** `N` capture · `1`–`4` places · `Space` start or stop on Task page · `Esc` close ·
  `Ctrl+Enter` save. Never while a text field has focus, except `Esc` and `Ctrl+Enter`.
- Every target keeps its 44px; hover only brightens a frame, it never reveals anything.

---

## Questions
| # | Question | Status |
|---|---|---|
| DQ-1 | Tap action per screen | as drawn: Today = Capture · Notes = New note · Food = Log meal · Habits = Tick next · Task page = Start |
| DQ-2 | Switcher form when held | as drawn: a capture field, then four places with one line of status each |
| DQ-3 | Sign-out placement (Login has no round button) | on Settings, since 2026-12-23 |
| DQ-4 | Where tasks are added, edited and deleted | **decided 2026-12-23:** added through Capture → Task, edited and deleted from Task page. No Tasks list screen |
| DQ-5 | Does a habit follow its task? | **decided 2026-12-23:** yes, one tick for both |
