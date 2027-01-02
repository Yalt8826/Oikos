# OIKOS — Plan v2

**Status:** approved 2026-12-23. Building, phase by phase (§Build order).

οἶκος — the household of one. A small, personal life-OS: today's plan, instant
capture, food log, habits. Runs on olympus, lives in your pocket as an Android app.
Successor of Eudaimonia (archived 2026-12-23 → `~/archive/OIKOS-RESET-RECORD-2026-12-23.md`).

**Thesis:** v1 died of ambition (~5 phases built, usage stopped Nov 20). OIKOS
ships small, ships fast, and earns every feature with use. Target: usable core
in ~2–3 weekends.

---

## Laws (every feature and PR answers to these)

1. **Forcing function or it doesn't exist.** Nothing enters the schema without
   naming the live data that fills it and who fills it.
2. **Offline-tolerant capture.** Capture and ticks queue when offline, sync later.
3. **Agents are API citizens.** No agent UI. Agents read and change everything the phone
   sees, through the same API with their own key. `actor` is recorded on every write, and
   any agent change can be undone (ADR-002).
4. **Small phases, exit-tested, rollback stated.** If a phase can't state its
   exit test, it isn't a phase.
5. **Git from commit 1.** This repo rotted once when it lost its `.git`. Never again.

## The four loops (v1 IN)

### 1. Tasks & day plan
- Two task types: **one-time** and **recurring** (reading, studying…).
- Every task (both types) carries: **sessions with timers**, **subtasks**,
  **per-session notes**.
- Today screen: today's one-time tasks + today's recurring occurrences; unticked
  one-timers carry over.
- Sessions started/stopped on the phone (timer), or logged after the fact (when, how long, note).
- A session is **normal**, running until it is stopped, or a **pomodoro**: one session of several
  rounds, with breaks of any length that do not count (ADR-007, ADR-016). While it runs, a voyage fills the screen.
  One timer runs at a time: starting another, or ticking its task, stops it. A timer that was left
  running can be corrected afterwards.
- Notes can also be written on a task outside a session, and Anagnosis adds what was studied in one to it. **A repeating task keeps every session and
  every note, from all its days.**
- Adding a task sets when it is due and whether it repeats (never, every day, or chosen weekdays).
  Editing and deleting happen on the task's own screen. Delete is undoable, never confirmed.
- **A quote a day** at the top of Today, picked at random from the ones added in Settings. The same
  one all day, on every device; none comes back before half of the others were shown.
- Tomorrow's tasks sit at the bottom of Today, where they can be added to but not ticked.
- Subtasks of a recurring task stay ticked; they track the work, not the day.
- Timed week-grid: OUT of v1 (its complexity trap). Hours came with the calendar, for events and then for tasks (§5).

### 2. Notes (shared, no Obsidian)
- A Notes section **inside OIKOS**. Zero vault integration.
- You write notes; agents write notes when you ask them to (via API).
- Quick-capture from anywhere in the app: hold the bottom button and type → lands in Notes.
  On Today, tapping it lets you file the text as a note, a meal or a task instead.
- A note can have a **photo**, taken in Capture or added to the note later. It is never replaced: delete
  the note for that.
- **Tags** instead of folders: a note can have several, and tapping one on Notes shows its notes, as opening
  a folder would. A tag exists while a note has it, so there is nothing to set up or tidy.

### 3. Food log (Hygeia estimates)
- Capture a meal as **text**, with an optional **photo** (from the camera). A photo always
  carries a few words until the photo test passes (Phase 4): in v1 Hygeia could not read images, so
  photo-only meals were never estimated.
- Entry lands **pending**; **Hygeia** fills kcal/protein/carbs/fat via the API
  (async, on whatever model Hygeia runs; using the food list she already has).
- Day view: today's entries + running totals; pending entries shown as pending.
- **No answer after 2 hours = late.** The entry says so and offers "Ask again" or "Type it in"
  (kcal and protein by hand). An agent being down must never block the food log.
- Zero LLM cost inside the app; estimation is an agent-side job.
- **A meal can be planned** for a coming day (ADR-013), by hand or by an agent. "Eaten" logs it with one tap; before that it counts for nothing.

### 4. Habits (heatmap-first)
- Habit = name + times a week (1–7); tick it on the day it happens (gym, reading first).
- **Or set days** (ADR-012): gym on Monday, Wednesday and Friday, which puts it in the calendar ahead. Done on another day it counts too.
- **A habit can follow a recurring task.** Reading is ticked by "Read 30 pages": one tick, both
  places. A habit without a task (Gym) is ticked directly.
- **Streaks count against the weekly target.** 7 a week counts days; anything less counts weeks
  (Monday to Sunday) that reached the target. A rest day never breaks a streak.
- View = **one GitHub-style contribution heatmap per habit** — the motivation
  loop is the grid itself.
- Reminders: **none for habits.** An agent-side nudge is the first candidate. What rings is the end of a round or a break,
  asked for by starting one (ADR-007), and events (§5).

### 5. Calendar (since `v1.3`)
- **Events:** a name, and a time or whole days, one or several; a place; one label, like College. They repeat on chosen
  weekdays, by month or by year, until a day if wanted. Agents add and change them too.
- **Birthdays and reminders** (ADR-015) are events of their own kind. A birthday comes every year and says how old someone gets, if
  the year is known. A reminder is an hour at which it rings, without an end.
- **Notes with links** can be written on all of them. What has notes opens to be read, and a tap on a link opens the browser.
- Links in the notes of a task can be tapped too, also named ones: `[2.1 Entropy](https://…)`. Anagnosis, the reading app, adds
  links to what was studied that day, as the agent `anagnosis`; on the phone and the PC they open the note there.
- **An event is on its date and at the hour on the wall.** 01:30 on Friday is Friday, not Thursday's evening as for a tick;
  an end before the start is the next morning.
- **Activities** are what was done for its own sake: a film or a show, a game, the gym. A kind (watched, played, trained,
  other), a name, from when to when or only the day, a place. Written down afterwards; they neither repeat nor ring
  (ADR-010). One can count for a habit, which it ticks: the gym is written down once.
- **Tasks, habits, sessions and meals are in it,** each still kept where it was. Planned and done are drawn differently.
- **A task can have hours** on its day, 17:00 to 18:30, and none once it is carried over. It does not ring (ADR-011).
- **On a PC, what is planned is moved with the mouse:** an event, or a one-time task that is open. Of a series only that day.
- **Reminders:** an event can ring 10 minutes, an hour or a day before, on the locked phone and on a PC with the app open.
  Whole days ring at 09:00, that morning or the day before. Each device works it out from its own copy (ADR-008).
- Month, week (three days on a phone), day and list. Events and activities have one colour, the calendar's; labels tell them apart.
- A repeating event is one entry. A change or a delete is for only one day, from that day on, or for all (ADR-009).
- Left out: guests, sharing, making video calls, booking pages, several time zones.

### Infrastructure (v1 IN)
- First-party login (the app asks you once; single user).
- The app keeps its own copy of the data, so it opens without a connection. Offline queue for captures + ticks + session start/stop. Each queued item has its own id, so
  a retry never saves twice. An item the server refuses is shown as "didn't save" with a Retry;
  it is never dropped silently.
- **The day ends at 04:00**, local time. A tick at 01:30 belongs to the evening before. The phone
  decides the day and sends it with the write. After midnight Yashas can end it by hand (ADR-006).
- The server restarts itself. The database is backed up nightly and before every deploy, and the
  backups are copied to athena. v1 was down for 12 days (6–18 Nov) before it was fixed.
- The live app runs from `~/oikos` on olympus's own disk, not from NFS.
- **Agent access** (ADR-002): one key per agent, full read and change on tasks, sessions, notes,
  food and habits; no access to logins or keys. One shared `oikos` skill with a small command.
- **Change history:** every write saves the previous version for 90 days, so it can be undone.
- Phone: **a real Android app** (ADR-003), package `com.yalt8826.oikos`, with the screens inside it.
  It reaches the server at `oikos.yalt8826.com` through the Cloudflare tunnel, for data only.
- PC: **an app with its own window** (ADR-004), with the same screens inside it, laid out wide
  (design/04 §Desktop). The same address also shows them in any browser.

### 6. The lock (phone only, since `v1.4`)
- **The apps you choose are closed while a session runs** (ADR-014), completely, and Android's Settings with them. Open in the breaks of
  a pomodoro; closed for 10 more minutes after a session was stopped. Events and activities close nothing.
- The list can only be changed when no session runs. It stays on the phone.
- To come: a limit for each app and day, and Noesis to ask for a few minutes more.

## OUT of v1 (explicit)
Weekly review · vault adapters · push notifications from the server · agent console UI ·
email ingest · goals/projects boards · multi-user anything.

## Screens (phone-first, plus sheets that open over them)
| Screen | Contents |
|---|---|
| **Login** | once; session persists |
| **Today** | a quote, today's tasks (one-time + recurring due), tick/subtask state, food totals, tomorrow, capture button |
| **Calendar** | month, day by the clock, and list with a search; events, birthdays, reminders, tasks, habits, sessions and meals |
| **Agents** | what agents changed in two weeks, with Undo |
| **Tasks** | every task: to do, repeating, finished lately |
| **Task page** | every past session, every note, edit/delete; subtasks, each with its own sessions and notes; New session opens its own page with the timer and note; Log a past session adds one that was not timed |
| **Notes** | shared notes feed, author badge (you / agent name), quick-add |
| **Food** | today's entries (text, optional photo), pending and late entries, kcal/protein totals |
| **Habits** | heatmap gallery, one grid per habit, tick today, add a habit |
| **Settings** | the quotes, sign out; on the phone, the apps that are closed during a session |

Sheets: capture · log a meal · new/edit task · new/edit event, reminder or birthday · notes of an event · new/edit activity · new/edit session · edit note · quote · new habit · switch screens.

## Data model sketch
```
-- as built: server/src/oikos/migrations/. Tables not built yet are still a sketch.
-- every table that is written to: actor human|agent:<name>, created_at, deleted_at (soft delete)
-- day = the 04:00-to-04:00 day the client was in, sent with the write
day_end(day, ended_at)                                           -- ended by hand after midnight, never undone
task(id, subject, due, repeat_days, starts_at, ends_at)         -- repeat_days: weekdays, null if one-time;
                                                                 -- hours: both or neither, before 04:00 late that night
task_done(task_id, day, done_at)                                 -- unique(task_id, day)
event(id, kind[event|birthday|reminder], title, day, last_day,    -- a reminder ends when it starts
      starts_at, ends_at,                                         -- wall clock 'HH:MM', both null: whole days
      repeat_days, until, skip, place, label, remind,            -- repeat_days as for a task, or month, or year;
      born, notes)                                               -- born: the year, for a birthday where it is known;
                                                                 -- skip: the days it is left out on; label: one, can be empty;
                                                                 -- remind: minutes before it starts, null for none
activity(id, kind[watched|played|trained|other], title, day,      -- done, not planned; the hours null: only the day is known
      starts_at, ends_at, place, habit_id?)                        -- habit_id: the habit it ticks
subtask(id, task_id, name, position, done_on)                    -- session and task_note have subtask_id
session(id, task_id, first_id?, day, started_at, ended_at, note) -- ended_at null: the timer is running; first_id: for a round after
                                                                 -- the first, that one
task_note(id, task_id, session_id?, text, written_at)            -- on a task, or on one of its sessions
quote(id, text, author, day)                                     -- day it was added; shown from the next one
note(id, text, written_at, tags, photo)                          -- tags: a JSON list; photo: photos/notes/ on disk
food_entry(id, day, body, asset_path, kcal, protein, carbs, fat,
           status pending|estimated|typed_in, estimator, asked_at)        -- asset: uploads/ on disk
planned_meal(id, day, at null, text)                             -- once eaten it is a meal with the same id
habit(id, name, per_week 1..7, repeat_days null, task_id null, position) -- repeat_days: its set days; task_id: the task it follows
habit_tick(habit_id, day)                                        -- unique(habit_id, day); every ticked day
user(id, name, password_hash) · login(token_hash, device, …)     -- one person, one row per signed-in device
agent_key(id, name, key_hash, created_at, last_used_at, revoked_at)  -- one per agent, same rights
change(id, action, at, actor, tbl, key, op, before, undone_by)   -- row as it was before the write; 90 days
```
Ticking a task also writes the `habit_tick` of the habit that follows it, in the same action, so a habit keeps
its past when it is given another task. Undo takes back a whole action.

Derived, never stored: carried over (one-time, due before today, no `task_done`) · late (pending, `asked_at` over 2 hours ago) ·
streaks and totals.

Deliberately NOT the v1 append-only event spine — plain tables + soft-delete;
small-and-ships wins. `change` exists because six agents can edit: it is for undo, and nothing is
ever rebuilt from it.

## Agent API surface (v1)
`/api/health` · `/api/app` (the newest phone app) · `/api/auth/login` · `/api/state` (what the app keeps a copy of) · `/api/tasks` (+ `/done`) · `/api/subtasks` · `/api/sessions` · `/api/task-notes` · `/api/quotes` ·
`/api/notes` · `/api/food` (POST entry; PATCH estimate, by an agent or typed in by you;
POST ask again) · `/api/habits` (+ `/ticks`) · `/api/summary` (one day, everything) ·
`/api/changes` (+ `/last`, `/undo`). Writes carry `day` and a client-made id. The server sets `actor` from
the login or the agent's key; a request cannot name its own.

The agents' command covers the same ground: `today`, `summary`, `tasks`, `add-task`, `done`, `tick`,
`start`, `stop`, `log-session`, `note`, `changes`, `undo` and more (`agents/oikos/SKILL.md`); later
`meals --pending` and `estimate`.

## Stack (ADR-001, accepted)
**FastAPI + SQLite (WAL) + React (Vite/TS). The server gives a PC browser the built
screens; the phone has them inside a Capacitor app (ADR-003), the PC inside an Electron window (ADR-004).**
- Same shape as v1's working parts; zero new paradigms; olympus-proven.
- Alternatives rejected for v1: React Native (the Nov `mobile/` attempt stalled —
  iteration speed on the web wins; RN stays possible post-v1 via the same API),
  Postgres/BaaS (ops cost for a single user), server-side templating (the offline queue needs JS anyway).
- Known NFS gotchas baked in: `core.fileMode=false`, `WATCHFILES_FORCE_POLLING=true`
  (uvicorn), `CHOKIDAR_USEPOLLING=true` (vite), `.venv` off-NFS via
  `UV_PROJECT_ENVIRONMENT` (medintel lesson).

## Build order
Rewritten 2026-12-23. v1 had plenty built and still went unused, so **the app is on the phone from
the first phase**, and every phase ends with something you use that day.

**Working rules**
- One branch per phase, one commit per step. `./check` passes before each commit. Commits stay on athena:
  nothing is pushed to GitHub until Yashas says so.
- A phase is merged and tagged only after its "Done when" passes on the phone.
- **Gate:** the next phase starts once the last one was used on 5 of the previous 7 days. If it was
  not, fix why before building more.
- Rollback for every phase: redeploy the previous tag. Migrations only add, so an older version
  still opens the database; the backup taken before the deploy is there if it does not.
- Nothing on olympus outside `~/oikos` changes without asking Yashas first.
- One builder at a time: Claude or Praxis, not both.

### Phase 0 — Groundwork (`v0.0`)
1. Design and plan work: `docs: lit windows design, PC screens, build order`
2. Agents, backups, hosting: `docs: agent access and hosting (ADR-002)`
3. Private GitHub repo; empty server and client with tests: `chore: server and client skeleton`
4. Checks on every push, for when pushing starts: `ci: run checks on push`
5. Deploy that checks health and goes back if it fails: `feat(deploy): deploy with rollback`
6. `oikos.yalt8826.com` through the tunnel and Caddy, no Authelia: `feat(deploy): public address`
7. Signing key and Android app: `feat(android): signed app shell`
8. The screens inside the app instead of in Chrome, tested for smoothness on the phone (ADR-003):
   `feat(android): app with the screens inside`

**Done when** the installed app opens a test page on mobile data, with no browser bar.
**Done 2026-12-23**, tagged before step 8.

### Phase 1 — First usable version (`v0.1`)
1. Database, migrations, saved previous versions: `feat(server): database and change history`
2. Login with a limit on wrong attempts: `feat(server): login`
3. Tasks and habits: repeats, carry-over, streaks, the 04:00 day: `feat(server): tasks and habits`
4. Buildings, windows, Kiosk, sheets: `feat(client): lit windows parts`
5. Login, Today with tomorrow, Habits, first day, add and edit sheets (tapping a task opens its
   edit sheet until Phase 2): `feat(client): login, today, habits`
6. The app's own copy of the data; offline ticks and new tasks; "didn't save" and Retry:
   `feat(client): offline queue`
7. The app says when a new version is ready and downloads it: `feat(android): app updates`
8. Nightly backup, copied to athena: `feat(deploy): nightly backup`
9. After first use: a round, quicker button (`v0.1.1`), then a new look, Almanac on black with one
   colour for each page: `feat(client): almanac on black`

**Done when** a tick made in airplane mode survives closing the app and saves once, a 01:30 tick
counts for the evening before, a killed server restarts itself, and a backup restores.
**Done 2026-12-23.** On the phone: a task made and ticked without a connection survived the app being
killed and was saved once; 90 frames a second on Today, Habits and the sheet. On olympus: the killed
server answered again after 3 seconds, and its first nightly copy restored on athena. The 01:30 rule
is covered by tests on both sides. 

### Phase 2 — Task page, timers and quotes (`v0.2`)
Moved ahead of the agents, and started before the gate, because Yashas asked for it (2026-12-23).
1. Sessions, notes on tasks, quotes: `feat(server): sessions, task notes and quotes`
2. Task page with sessions and notes, offline too; one quote a day on Today; Settings:
   `feat(client): task page, timers, quotes and settings`

**Done when** a timer survives closing the app, and a session stopped offline keeps its time and note.
**Done 2026-12-23.** On the phone: a running timer went on after the app was killed; a session stopped
without a connection survived another kill and was saved once, with its note; 90 frames a second on the
task page with 40 sessions.

3. After first use: sessions and notes as lists with the action button (`v0.2.2`), then a page with every
   task: `feat(client): tasks page` (`v0.2.3`)

**Later in the same area:** subtasks came with `v0.4`. A session that was not timed can be added since 2026-12-26, and the
hours of any session corrected: `feat(server): the hours of a session can be corrected`, `feat(client): log a past session`.

### Phase 3 — Agents on tasks and habits (`v0.3`)
1. Create and revoke keys: `feat(server): agent keys`
2. Day summary, recent changes, undo: `feat(server): summary, changes, undo`
3. The skill and command, with sessions and notes, tested against a test server:
   `feat(agents): oikos skill`
4. What agents changed, with Undo: `feat(client): agent changes`
5. Install for Noesis first, then the other five; replace their Eudaimonia notes after Yashas has
   seen the edits: `docs(agents): setup and key steps`

**Done when** Noesis is asked to add a task for tomorrow and it appears on the phone with its name,
it can be undone, and a revoked key is refused.
**Done 2026-12-23.** Asked for it on the phone, Noesis added a task for tomorrow and it showed with its
name. All six agents are connected on both machines; their notes name OIKOS and no longer Eudaimonia.
On the phone a change was announced, listed and undone; a revoked and a made-up key were refused.
A running agent picks its key up by itself, so nothing had to be restarted.

### Phase 4 — Notes and food (`v0.4`)
1. Notes, and capture from any screen: `feat: notes and capture`
2. Meals, photo upload, late estimates, typing it in: `feat(server): food log`
3. Food screens: `feat(client): food`
4. Hygeia's meal check and estimating steps, with her existing food list: `feat(agents): meal estimates`
5. **Photo test:** send her 5 meal photos, record the result. If she reads them, the action button on Food
   becomes "Photo": `docs: photo test result`

**Needs first:** Hygeia on a working model (Yashas). Steps 1–3 do not wait for it.
**Where it is** (23 December 2026): steps 1–4 are built and live as `v0.4-beta`. Hygeia is
woken the moment a meal is saved, not on a timer. Left: the photo test, then `v0.4`.
**Photo test so far, 1 of 5:** a chicken salad. She named all five vegetables, which were only in the photo,
and was about 10% under on kcal and 2 g over on protein, against a count made with the real ingredients.
What she adds to her food list is hers to decide, from the entries (Yashas, 2026-12-23).
**Added after first use** (Yashas, 2026-12-23): photos and tags on notes, and a photo in Capture that becomes
a meal or a note, in `v1.0-beta5`. On 2026-12-24, in `v1.2-beta2`: a previous day opens and shows its meals.
**One meal was not estimated** (2026-12-24, 15:06): olympus was busy with a memory sync, so Hermes did not reach its
own gateway in time, and there was only one try. Now there are three, over about 6 minutes (`v1.2-beta2`).
**Done when** a meal goes from waiting to estimated, and with Hygeia off it turns late and can be
typed in.

### Phase 5 — PC (`v1.0`)
1. Wide layouts for all six screens: `feat(client): PC layouts`
2. Keyboard shortcuts, dropping a photo: `feat(client): PC input`
3. Full pass on speed, contrast and reduced motion: `fix: v1 polish`
4. An app with its own window, not only a page in the browser (ADR-004): `feat(pc): app`

**Done when** everything the phone can do works with keyboard and mouse, and a tick here shows on
the phone when it is next opened.
**Done 2026-12-23**, confirmed by Yashas on the PC and the phone, as `v1.0-beta2`. The app of step 4 was added
at Yashas's wish. So was hearing of changes at once: what is written on one device shows on the others within a
second or two, on the phone from `v1.0-beta3`. This branch sits on top of Phase 4, so it is merged and tagged
`v1.0` once the photo test there is through.

### Phase 6 — Phone widgets (`v1.1`)
Drawn in native Android code inside the same app (ADR-003), because a widget cannot show the app's
web screens. Ticks use the same requests as the app, which are safe to send twice.
1. Draw the three widgets first, with their sizes and states: `docs(design): widgets`
2. The app hands the widgets a small copy of tasks and habits after every change, and they move to
   the next day at 04:00: `feat(android): widget data`
3. **Habits:** the habits with their squares; a tap ticks today, and without a connection the tick
   waits and is sent later: `feat(android): habits widget`
4. **Today:** the tasks with their tick boxes; a tap on the name opens the app:
   `feat(android): today widget`
5. **Add task:** a small action button that opens the New task sheet: `feat(android): add task widget`

Chosen 2026-12-24: Today A, Habits B, Add task A. At Yashas's wish the habits scroll sideways, the tasks up and
down, and the button also logs a meal or writes a note. How it works: ADR-005.
Built and live 2026-12-24 as `v1.1-beta1`. On an emulator with Google's home screen everything under "Done when" passed.
Added at Yashas's wish on 2026-12-24, after a first night with the widgets: starting the next day by hand after
midnight, in the app and from the Today widget (ADR-006), `v1.1-beta2`. It also keeps when work stopped. Sleep is tracked only
once there is a watch.
The widgets work on the Nothing phone (Yashas, 2026-12-24). After using them: Quick add goes round without an end, with a
swipe in any direction, `v1.1-beta3`.

**Limits:** almost no animation, and changes made on the PC or by agents can take 15 to 30 minutes
to show.
**Done when** a tick made on the home screen in airplane mode is saved once after reconnecting, the
app shows the same tick when opened, and the widgets are on the new day in the morning without
opening the app.

### Phase 7 — Focus (`v1.2`)
Asked for by Yashas on 2026-12-24, on top of the widgets.
1. The voyage as a mockup, `design/mockups/focus.html`, approved the same day: `docs: the voyage, a mockup for the focus screen`
2. Rounds worked out from the clock: `feat(client): rounds of work, worked out from the clock`
3. The voyage in the app: `feat(client): the voyage, drawn point by point`
4. The choice at the start, the screen, a note for each round: `feat(client): pomodoro sessions, and a screen to focus on`
5. Landscape, always lit, bells while the phone is locked: `feat(android): bells for rounds and breaks`
6. Notifications in the PC app: `feat(pc): say when a round is over`

**Done when** a pomodoro started and then locked away rings on time at the end of every round and break, and all its
rounds are there with the right times and their own notes when the app is opened again.
Built 2026-12-24. On an emulator in forced deep sleep every bell came on the second, also after the app had been killed,
and the rounds were saved with the right times. Open: how it runs on the Nothing phone, and what an hour of it costs in battery.
Since `v1.2.0` of 2027-01-02 the rounds are one session with one note (ADR-016): `feat(server): the rounds of a pomodoro are one session`,
`feat(client): one session with rounds`.

### Phase 8 — Calendar (`v1.3`)
Asked for by Yashas on 2026-12-24: what Google Calendar does, with the tasks and habits of the app in it.
1. A mockup, `design/mockups/calendar.html`, approved the same day: `docs: a mockup for the calendar`
2. Events, and month, day and list: `feat(server): events, and what was done long ago`,
   `feat(client): a calendar, by month, by day and as a list`
3. Reminders on the phone and the PC (ADR-008): `feat(server): events can have a reminder`,
   `feat: reminders on the phone and the PC`
4. Changing one day of a repeating event; repeating by month and year (ADR-009):
   `feat(server): one day of a repeating event, and events by month and year`,
   `feat(client): one day of a repeating event, and events by month and year`
5. Activities (ADR-010), asked for on 2026-12-26: `feat(server): activities, for a film, a game or the gym`,
   `feat(client): activities in the calendar`, `feat: an activity ticks its habit`
6. A week on the PC and three days on the phone, by the clock: `feat(client): a week by the clock, and three days on the phone`
7. Hours for a task, dragging on a PC (ADR-011): `feat(server): hours for a task`,
   `feat(client): hours for a task, and moving what is planned with the mouse`
8. Set days for a habit (ADR-012): `feat(server): set days for a habit`, `feat(client): set days for a habit, ahead in the calendar`
9. Planned meals (ADR-013): `feat(server): planned meals`, `feat(client): meals planned ahead, eaten with one tap`

10. Birthdays, reminders, and notes with links (ADR-015), asked for on 2027-01-01: `feat(server): birthdays, reminders and notes in the calendar`,
   `feat(client): birthdays, reminders and notes in the calendar`

**Step 2 is done when** a lecture that repeats until the end of term is in every view on both devices, an event made
without a connection is saved once, and an agent can add one when asked.
**Step 3 is done when** a lecture rings on the locked phone 10 minutes before, and one that was deleted on the PC
does not.
Built 2026-12-26. On an emulator with Android 16, with the app killed and in forced deep sleep, reminders came within a quarter
of a second, also after a restart without a connection. One deleted a minute before stayed silent, one an agent added too late
rang once the phone heard of it, and another time zone moved the alarm. The PC app, hidden, rang within seconds, and a click
opened the day. Open: how it runs on the Nothing phone.
**Step 4 is done when** a cancelled lecture is gone from its day only and does not ring. **Step 5 is done when** a week of films,
games and the gym is in the calendar without having been a chore. **Step 6 is done when** a free hour in the week is found
at a glance. **Step 7 is done when** a problem set is put into that hour with the mouse, and the work on it is seen beside the
plan. All four built 2026-12-26. **Step 8 is done when** the gym is seen in next week before anything else is put there. Built 2026-12-26.
**Step 9 is done when** a week of meals was planned, and those eaten were logged with a tap. Built 2026-12-26.
**Step 10 is done when** a reminder rings on the locked phone at its hour, and a lecture's link was opened from the calendar. Built 2027-01-01.
In a browser at the size of the phone and of a PC every sheet and view was looked at; the PC app opened a link in the browser. Open: both on the
Nothing phone.
**Left out:** reading Google Calendar. Yashas does not use it (2026-12-26).

### Phase 9 — The lock (`v1.4`)
Asked for by Yashas on 2026-12-28, after seeing Threshold, an app blocker that has no Android version yet.
1. A mockup, `design/mockups/lock.html`, approved the same day: `docs: the lock, a mockup for closing apps during a session`
2. The session lock (ADR-014): `feat(android): the lock, which closes apps during a session`, `feat(client): the lock`
3. A limit for each app and day. More time, or taking an app off the list, counts from 04:00.
4. Asking Noesis for a few minutes more: at most 15 at a time, three times a day. First measure how fast a short question is answered.

**Step 2 is done when** a week of sessions went by with the chosen apps closed in every one of them, and bank and payment apps still worked.
Built 2026-12-29. On an emulator with Android 16 the chosen apps and Settings were closed in a session, for 10 minutes after it was stopped,
after a restart without opening OIKOS, and at the start of a round while one of them was open. Open: how it runs on the Nothing phone, with
Android 17.

**Why this order:** Phase 1 is the motivation loop (the habits) plus the list opened daily, and
needs no agents. Agents come next because tasks and habits are enough to make them useful. Food
waits because it depends on Hygeia, the least reliable part of v1. Widgets come last (Yashas,
2026-12-23), when the screens they repeat have settled, since each drawing then exists twice.

## Decided 2026-12-23
- Design direction: **Almanac on black**, one colour for each page, dark-only (`design/README.md`).
  Chosen 2026-12-23 after using Lit windows, which v0.1 was built with.
- Finishing a task ticks its habit · the day ends at 04:00, or by hand after midnight · streaks count against the weekly
  target · tomorrow lives at the bottom of Today · tasks are edited and deleted on their own screen.
- Stack as in ADR-001, with the phone app as in ADR-003 · no reminders in v1, except the end of a round or break (ADR-007); for events since `v1.3` (ADR-008) · Claude writes Hygeia's side of the estimates.
- Signing password: generated in Phase 0, one copy in the vault and one on athena, because the vault
  sync is down.
- Which model each agent runs on is set by Yashas, outside this repo.
