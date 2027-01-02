# 04 — Screens (single role: Yashas)

Conditions driving every rule below: used **at a desk in daylight** (college work), **on a gym
floor at 6am** (one thumb, smudged screen, between sets), and **in bed 23:00–01:30** (night owl,
low battery, planning tomorrow). Theme is **dark-only**, on pure black; daylight readability is
carried by 18:1 text and large figures, and bed use by most of the screen being off.
Visual reference: `mockups/almanac-black.html`, every phone screen and Today on a PC.
**The action button** (bottom center): tap = that screen's action, hold = switch screens (03 §Action button).

---

### 1. Login
**Purpose:** one-time unlock; session persists.
**Worst moment:** session expired mid-day, re-login needed on the gym floor between sets,
cold hands, one thumb → two fields (52px), one button (56px, "Come in"), nothing else; error as
a sentence under the button; return-key submits.
**Structure:** Oikos → the five icons in their colours → the band in all five → name, password, Come in.
**Not on this screen:** signup, multi-user, password-reset UI (self-hosted: reset is a CLI/
agent task), theme toggle, the action button.

### 2. Today (home)
**Purpose:** the day on one page — tasks, habits, food and notes at a glance.
**Worst moment:** 23:30 in bed, 12% battery, planning tomorrow with half attention → first task
readable without scroll, action button within thumb reach, nothing moving except the timer digits.
**Structure:** header with the date and the band in all five colours → the quote of the day → tally → Events, when there are any → Tasks, carried ones
last → Habits, three weeks each, ticked right here → Food (what is planned for today with "Eaten", totals and any pending meal) → Notes (the
newest) → tomorrow (its weekday as the heading, "Add for tomorrow") → "2 more later. See all tasks".
**Tomorrow** can be added to but not ticked, so its boxes are faint outlines. Its events come first.
**What comes later** is on Tasks; the line at the end leads there, and is absent when nothing does.
**A new version** of the app is offered in a card above the tally: "A new version is ready: v0.2"
with Update, then Downloading, then Android's own question. If it fails: Try again.
**After midnight** a card in the same place says "It's past midnight, and still Wednesday." with Start Thursday. Its
sheet is the only one that asks before it acts, because this cannot be taken back: it says that the time is kept as
when work stopped, which timer stops, how many tasks move on, and what is not ticked. At 04:00 the card is gone.
**First day:** one line for tasks, and "Add your first habit" in a dashed box.
**Not on this screen:** settings (their own page), months or stats (Habits has them), notes list.

### 3. Task page and session page
**Purpose:** everything done on a task before, and one tap to work on it again.
**Worst moment:** next class in 1 minute, must stop with a half-typed note → "Stop and save" is a
full-width 60px bar pinned at the bottom; the note has been saving itself all along, no dialog.
**Structure, task:** back, title and Edit → the tick and how it repeats → three tabs, each a list and
nothing else:
- **Subtasks:** its steps in the order they were written, each with its tick, its time and its notes →
  action button, "New subtasks", one on each line. A task that has steps opens here, others on Sessions.
- **Sessions:** every previous session, newest first, 30 and then "Show all 124" → action button,
  "New session", which asks for normal or pomodoro, starts the timer and opens the voyage (03 §The voyage).
  Above the list "Log a past session", for work that was not timed. It is there while the timer runs too, for one
  that was started too late. A pomodoro is one of them, and an icon tells it from a normal one. Each has its number.
- **Notes:** every note, newest first, those written on their own and those of sessions, with the number and icon of the session. What
  Anagnosis added to a session is there too, with its links → action
  button, "New note".
A session or note that was for a step says so in the task's colour.
**Structure, subtask:** a tap on a step opens it as a small task: its tick, the name of its task, and its
own Sessions and Notes. What is started or written there is for that step. Back leads to the steps.
**Linking:** the running session and the sheets for a session and a note have the field "For": the whole
task, or one of its steps. It is absent when the task has none. A deleted step leaves its sessions and notes
with the task. A step's tick stays when the task repeats, and ticking all steps does not tick the task.
**Structure, session:** back and Discard → digits → For → Note for this session → Stop bar, which leads
back to the list with this session on top. Going back without stopping leaves it running; Today's
row then shows the digits and opens it again.
**The voyage** comes first when a session starts, and leads here with back: this page has what the picture has no room for,
which step it is for and Discard.
**Not on these screens:** agent chat, charts of time spent.

### 4. Notes
**Purpose:** shared human+agent notebook; quick capture lands here.
**Worst moment:** walking to class, one hand, an idea arriving → hold the action button on any
screen, "Capture anything", type, Note; no navigation needed.
**Structure:** header → tags, once there are any: All, then each with its count, the most used first, in one line
that slides sideways → "Write a note" → one card, newest first: text, tags, then who and when, with a small
photo at the right.
**A tag is chosen:** only its notes are shown, and a new note gets it too. Leaving Notes goes back to All.
**Not on this screen:** folders, renaming a tag, edit-history, note→task conversion UI (v1.1 via
long-press), search (v1.1).

### 5. Food
**Purpose:** log meals as text or photo; see today's totals; see Hygeia's estimates land.
**Worst moment:** dining-hall light, tray in one hand, one thumb → the action button opens Log a meal
with the keyboard up; three words are enough; a photo is one more tap. Pending meals are unmistakable
(a dashed "Estimating"), totals never count them.
**When Hygeia does not answer:** after 2 hours the entry says so and offers "Ask again" and "Type
it in" (kcal, protein, carbs). If the photo test in Phase 4 passes, the action button opens the camera.
**Structure:** header → Today | Previous days.
- **Today:** kcal, protein, carbs, how many are estimating → meals, newest first (time, kcal, protein, or
  "Estimating") → Planned: from today on, the next 6 and then "Show all 12", each with its day and hour, those of today with "Eaten" →
  "Plan a meal".
- **Previous days:** a table, newest first, with a day's kcal, protein and carbs in each line. A day whose
  numbers are not complete says so ("1 not counted"), and that meal is above the table with "Ask again" and
  "Type it in". A dash: nothing is known. The first 30, then "Show all". A tap on a line opens that day.
- **A previous day:** back, the day and its date → the same totals and meals as on Today, which can be
  corrected in the same way. No action button, because a new meal is one of today's. Back leads to the
  same list. The app itself has the last two weeks; an older day is fetched when it is opened, and
  says so when there is no connection.
Logging a meal always leads back to Today.
**Eaten** makes a planned meal one of today's at once, and the line with Undo puts it back. What was not eaten is gone the next day.
**Correcting:** a tap on a meal opens its words and numbers. Numbers typed in stay and no agent
overwrites them; other words ask for another estimate.
**An agent's estimate is not announced** on Today like its other changes: it was waited for. It is
still listed on Agents, with Undo.
**Not on this screen:** recipe features, fat (the sheet of a meal says it), adding a meal to a
day that is over, weight logging.

### 6. Habits
**Purpose:** tick habits; watch the squares fill.
**Worst moment:** post-set, sweaty thumb, 20 seconds before the next exercise → the action button
already names the next open habit; every card has its own 44px Tick; no confirm dialogs; offline
ticks queue.
**Structure:** header with `1 of 3 today`, those meant for today → a card for each habit, 26 weeks → "New habit" → action button.
**Streak line:** against the weekly target (01 §Formats). Missing a rest day costs nothing.
**Not on this screen:** reminders/scheduling UI (agents handle nudges later), stats beyond
the streak line.

### 7. Settings
**Purpose:** the quotes for Today, the way to what agents changed, and signing out.
**Worst moment:** a quote heard somewhere, to be kept before it is forgotten → the action button opens
the sheet with the keyboard up; Add quote saves and closes it.
**Structure:** header → Quotes, newest first, "Add a quote" → Agents, one line that opens their page → on the phone Closed apps, one line too →
Stopped working, the last seven days that were ended by hand and when, absent until there is one → on a PC its keys → Sign out, which warns only when
something unsaved would be lost.
**Not on this screen:** theme, notifications, account.

### 8. Tasks
**Purpose:** every task, whatever its day. Today shows only what the day asks for.
**Worst moment:** "didn't I have something about the library?" on the way there → one-time tasks are in
one list, the first due first, each with its day.
**Structure:** header with how many are left to do → three sections, each absent while empty:
- **To do:** one-time tasks, those carried over first. One ticked today stays in its place until the
  day is over, so a slip is easy to take back. Those of coming days cannot be ticked yet.
- **Repeating:** in the order they were made, with their days, the habit they count for, and all the
  work so far ("42 sessions, 28 h 39 min"). Tickable on their days.
- **Finished:** one-time tasks of the last two weeks, 5 and then "Show all 7". Unticking opens one again.
→ action button, "Add task". Tapping a task opens its page, and back returns to the same row.
**Not on this screen:** search, sorting, projects or tags.

### 9. Agents
**Purpose:** what the agents added or changed, with a way to take each one back.
**Worst moment:** a task on the list that nobody remembers writing → its row says "Added by **Noesis**";
Today says "Noesis changed 1 thing", and one tap on that leads here, to Undo.
**Structure:** back arrow → a section for each of the last 14 days, newest first → what was done in
words, by whom and when, Undo at the right. Undone ones stay, struck through, with "Undone by you".
- Undo needs a connection: only the server knows whether the thing has changed again since. If it has,
  the row says so and nothing is touched.
- Today's line shows only what is new since this page was last open on that device.
**Not on this screen:** talking to agents, their keys, and what you changed yourself.

---

### 11. Calendar
**Purpose:** what is planned, what was done, and when, on any day.
**Worst moment:** between two classes, walking: which room, and is there time to eat → a tap on the day shows it below
the month, hours and place first.
**Structure:** the month or the day as the title, with arrows and Today beside it → four tabs:
- **Month:** the weeks with their marks, then the chosen day in full: Events, Activities with their time in all, Tasks, Habits, Food.
- **Week,** on a phone **3 days:** the days beside each other by the clock (03 §Events). The arrows turn it by as many days as it shows.
  A tap on an empty hour is a new event there. On a phone the names above the hours are too small to hit, so a tap on them opens the day.
- **Day:** its tasks and habits in a line, then the hours (03 §Events).
- **List:** a field that finds an event, an activity or a task by its words, place, label or notes, then the days that have something, two
  weeks and then "Show two more weeks". Repeating tasks are left out: they would be on every day.
**Which day a thing is on:** an event or an activity on its date, also at 01:30. A task that is done, on the day it was done; one that
is open, on the day it is due, or on today if that is over. Sessions, meals and habits on the app's day, which ends at 04:00.
**The past is a record:** only today's boxes can be ticked. A task that was worked on without being finished is there too, with its time.
**What was done more than two weeks ago** is fetched for the month that is shown, and a sentence says so when there is no
connection. Events are always there.
**A reminder** is chosen in the event's sheet, which says when it will ring. A tap on the notification opens that day here.
**A lecture online, in one minute:** a tap on it, a tap on the link. What has notes opens to be read, and Edit is the button below.
**A birthday** is in all views with a cake, and the word "birthday" in the list finds all of them.
**One cancelled lecture:** a tap on that day's lecture, Delete. The line with Undo says which day it was.
**A free hour for a problem set:** on a PC it is dragged from the row above the hours into the gap. On a phone, Edit task, From and to.
**A task with hours that was not done** stands on the next day without them, among those that have none.
**Not on this screen:** guests, sharing, making video calls, other time zones.

### 12. Closed apps (phone only)
**Purpose:** which apps are shut while a session runs (ADR-014).
**Worst moment:** in the middle of a session, with a good reason why just this one app does not count → nothing here can be
changed until the session is over, and a sentence says from when.
**Structure:** back arrow → "First, allow it", only until Android does: what it asks for, a button to the right page, and the way past "Restricted
setting" → While you work: the apps with their pictures, "Take off", "Add an app" → When they are closed, four lines.
**Add an app** covers the screen: a field that finds one by name, and all apps of the phone. OIKOS, the home screen, the app for calls and Settings
are not among them.
**Not on this screen:** switching the lock off, times of day, a limit for each day (still to come).

---

## Desktop
From 1024px the same screens, the same parts and the same words, laid out wide. No new content,
no features the phone lacks. Between 600 and 1023px: the phone layout in a centered column.
**What the phone puts behind tabs, a PC puts side by side.** Three columns from 1200px; below that the
third goes under the first.

| Screen | Wide layout |
|---|---|
| Login | the phone's, centered |
| Today | three columns: tasks and tomorrow · habits, 26 weeks each · the quote, food, the three newest notes and capture. No tally: everything is in view |
| Calendar | on the left New event, a small month and what to show: events, activities, tasks, sessions, habits, meals. In the middle the month with names, the day by the clock with its lists beside it (below it under 1200px), or the list in two columns. A click on an empty hour starts an event there |
| Agents | one column, as on the phone |
| Settings | quotes on the left; agents and signing out on the right |
| Tasks | to do and "Add a task" on the left; repeating and finished on the right |
| Task page | three columns, no tabs: subtasks · sessions · notes, each with its own button. A running session stands above the ones before it, with its Discard and Stop |
| A subtask's page | sessions on the left, notes on the right |
| Notes | the tags across the top; writing box and newest note on the left; older notes on the right |
| Food | three columns: Log a meal and what is planned · totals and the meals of today · previous days. One of those opens in one column, as on the phone |
| Habits | two cards per row, a full year each; one per row below 1200px |

- **Places** are at the top right with icon and colour, then a quiet Settings; the current one is
  underlined, and on the page of a task it is Tasks. Title and places stay in view when the page scrolls. This is the one difference in navigation from the phone, because holding a mouse
  button is awkward.
- **The action button** is there on Today, Tasks and Habits and always means Capture; holding it does
  nothing. The other pages have their own box or buttons.
- **Sheets** open as a window in the middle of the screen, 520px wide.
- **Keys:** `N` capture · `1`–`7` places · `Space` new session, or stop, on a task, but nothing in the voyage · `Esc` close, or leave
  a field · `Ctrl+Enter` presses the main button of what is being written; in Capture that is Note. Never
  while a text field has focus, except `Esc` and `Ctrl+Enter`. Settings lists them. They work in a narrow
  window too.
- **A photo** can be dropped on Log a meal, New note and Capture, whose frame turns to dashes, or pasted there.
  Dropped anywhere else, nothing happens.
- **It keeps up by itself:** what changes on the phone, or by an agent, shows within a second or two.
- Every target keeps its 44px; hover only brightens a frame, it never reveals anything.

---

## Questions
| # | Question | Status |
|---|---|---|
| DQ-1 | Tap action per screen | as drawn: Today = Capture · Calendar = New event · Notes = New note · Food = Log meal · Habits = Tick next · task page = New session or New note, by tab |
| DQ-2 | Switcher form when held | as drawn: a capture field, then the places with one line of status each |
| DQ-3 | Sign-out placement (Login has no action button) | on Settings, since 2026-12-23 |
| DQ-4 | Where tasks are added, edited and deleted | **decided 2026-12-23:** added through Capture → Task, edited and deleted from the task page. A page with every task since 2026-12-23, after first use |
| DQ-5 | Does a habit follow its task? | **decided 2026-12-23:** yes, one tick for both |
