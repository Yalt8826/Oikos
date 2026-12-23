# OIKOS — Plan v2 (DRAFT for red-pen)

οἶκος — the household of one. A small, personal life-OS: today's plan, instant
capture, food log, habits. Runs on olympus, lives in your pocket as a TWA.
Successor of Eudaimonia (archived 2026-12-23 → `~/archive/OIKOS-RESET-RECORD-2026-12-23.md`).

**Thesis:** v1 died of ambition (~5 phases built, usage stopped Nov 20). OIKOS
ships small, ships fast, and earns every feature with use. Target: usable core
in ~2–3 weekends.

---

## Laws (every feature and PR answers to these)

1. **Forcing function or it doesn't exist.** Nothing enters the schema without
   naming the live data that fills it and who fills it.
2. **Offline-tolerant capture.** Capture and ticks queue when offline, sync later.
3. **Agents are API citizens.** No agent UI. Agents read/write via token-auth'd
   REST, same data the phone sees, `actor` recorded on every write.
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
- Adding a task sets when it is due and whether it repeats (never, every day, or chosen weekdays).
  Editing and deleting happen on the task's own screen. Delete is undoable, never confirmed.
- Tomorrow's tasks sit at the bottom of Today, where they can be added to but not ticked.
- Subtasks of a recurring task stay ticked; they track the work, not the day.
- Timed week-grid: OUT (the v1 complexity trap).

### 2. Notes (shared, no Obsidian)
- A Notes section **inside OIKOS**. Zero vault integration.
- You write notes; agents write notes when you ask them to (via API).
- Quick-capture from anywhere in the app: hold the bottom button and type → lands in Notes.
  On Today, tapping it lets you file the text as a note, a meal or a task instead.

### 3. Food log (Hygeia estimates)
- Capture a meal as **text**, with an optional **photo** (camera works in TWA). A photo always
  carries a few words until the G0 photo test passes: in v1 Hygeia could not read images, so
  photo-only meals were never estimated.
- Entry lands **pending**; **Hygeia** fills kcal/protein/carbs/fat via the API
  (async, OpenRouter free-tier; food-db knowledge it already has).
- Day view: today's entries + running totals; pending entries shown as pending.
- **No answer after 2 hours = late.** The entry says so and offers "Ask again" or "Type it in"
  (kcal and protein by hand). An agent being down must never block the food log.
- Zero LLM cost inside the app; estimation is an agent-side job.

### 4. Habits (heatmap-first)
- Habit = name + times a week (1–7); tick it on the day it happens (gym, reading first).
- **A habit can be lit by a recurring task.** Reading is lit by "Read 30 pages": one tick, both
  places. A habit without a task (Gym) is ticked directly.
- **Streaks count against the weekly target.** 7 a week counts days; anything less counts weeks
  (Monday to Sunday) that reached the target. A rest day never breaks a streak.
- View = **one GitHub-style contribution heatmap per habit** — the motivation
  loop is the grid itself.
- Reminders: **none in v1** (assumption to red-pen — agent-side nudge is the
  first candidate post-v1).

### Infrastructure (v1 IN)
- First-party login (the app asks you; single user; session cookie the TWA keeps).
- Offline queue (SW) for captures + ticks + session start/stop. Each queued item has its own id, so
  a retry never saves twice. An item the server refuses is shown as "didn't save" with a Retry;
  it is never dropped silently.
- **The day ends at 04:00**, local time. A tick at 01:30 belongs to the evening before. The phone
  decides the day and sends it with the write.
- The server restarts itself, and the database is backed up nightly. v1 was down for 12 days
  (6–18 Nov) before it was fixed.
- Agent API with **per-agent tokens** (Hygeia gets the food-estimate scope).
- Phone transport: **TWA + Cloudflare tunnel at `oikos.yalt8826.com`**, new
  signing keystore, scheme `web+oikos`, package `com.yalt8826.oikos`.
- PC: same PWA, installable from the browser — one codebase, both platforms. Same screens, laid out
  wide (design/04 §Desktop).

## OUT of v1 (explicit)
Weekly review · vault adapters · push notifications · agent console UI ·
email ingest · goals/projects boards · multi-user anything.

## Screens (phone-first, 6, plus sheets that open over them)
| Screen | Contents |
|---|---|
| **Login** | once; session persists |
| **Today** | today's tasks (one-time + recurring due), tick/subtask state, food totals, tomorrow, capture button |
| **Task detail** | sessions list + live timer, start/stop, log a past session, subtasks, per-session notes, edit/delete |
| **Notes** | shared notes feed, author badge (you / agent name), quick-add |
| **Food** | today's entries (text, optional photo), pending and late entries, kcal/protein totals |
| **Habits** | heatmap gallery, one grid per habit, tick today, add a habit |

Sheets: capture · log a meal · new/edit task · log a past session · new habit · switch screens.

## Data model sketch
```
-- every table that is written to: actor human|agent:<name>, created_at, deleted_at (soft delete)
-- day = the 04:00-to-04:00 day the client was in, sent with the write
task(id, type one_time|recurring, subject, due, repeat_days)     -- repeat_days: weekdays, null if one_time
task_done(task_id, day, done_at)                                 -- unique(task_id, day)
subtask(id, task_id, text, done_at)                              -- actor lets Today say "Noesis added Q7"
session(id, task_id, started_at, ended_at, minutes, note, logged_later)   -- timer = open session
note(id, body)
food_entry(id, day, body, asset_path, kcal, protein, carbs, fat,
           status pending|estimated|typed_in, estimator, asked_at)        -- asset: uploads/ on disk
habit(id, name, per_week 1..7, task_id null, position)           -- task_id: the task that lights it
habit_tick(habit_id, day)                                        -- unique(habit_id, day)
user(id, name, password_hash)                                    -- single row, effectively
agent_token(id, name, token_hash, scopes)                        -- e.g. hygeia: food:estimate
```
Derived, never stored: carried over (one-time, due before today, no `task_done`) · a lit window
(`habit_tick`, or `task_done` of the linked task) · late (pending, `asked_at` over 2 hours ago) ·
streaks and totals.

Deliberately NOT the v1 append-only event spine — plain tables + soft-delete;
small-and-ships wins. (Revisit only if audit history proves needed.)

## Agent API surface (v1)
`/api/auth/login` · `/api/tasks` (+ `/done`, `/subtasks`, `/sessions` start/stop/log/note) ·
`/api/notes` · `/api/food` (POST entry; PATCH estimate — Hygeia-scoped, or typed in by you;
POST ask again) · `/api/habits` (+ `/ticks`) · all writes carry `actor`, `day` and a client-made
id; agent writes carry token.

## Stack proposal → ADR-001 (decide at red-pen)
**Recommendation: FastAPI + SQLite (WAL) + React PWA (Vite/TS), API serves the
built SPA in prod; Bubblewrap TWA.**
- Same shape as v1's working parts; zero new paradigms; olympus-proven.
- Alternatives rejected for v1: React Native (the Nov `mobile/` attempt stalled —
  iteration speed on PWA wins; RN stays possible post-v1 via the same API),
  Postgres/BaaS (ops cost for a single user), server-side templating (offline queue needs JS anyway).
- Known NFS gotchas baked in: `core.fileMode=false`, `WATCHFILES_FORCE_POLLING=true`
  (uvicorn), `CHOKIDAR_USEPOLLING=true` (vite), `.venv` off-NFS via
  `UV_PROJECT_ENVIRONMENT` (medintel lesson).

## Build order
Rewritten 2026-12-23. The old order (G0, B1–B3, T1) put the phone install last. v1 had plenty
built and still went unused, so now **the app is on the phone from the first phase**, and every
phase ends with something you use that day.

**Gate between phases:** the last phase was used on 5 of the previous 7 days. If it was not, fix
why before building more.

| Phase | Ships | Exit test | Rollback |
|---|---|---|---|
| **G0 groundwork** | GitHub private remote, DNS `oikos.yalt8826.com` + cloudflared ingress + caddy dispatch, new keystore in vault, assetlinks, signed Bubblewrap app opening a stub page; **photo test**: send Hygeia 5 meal photos | the installed app opens the stub **off-tailnet** with no browser bar; photo test has a yes or no | rm DNS+ingress entries; uninstall APK |
| **P1 first light** | login; Today and Habits; one-time and recurring tasks with due, repeat, carry-over and tomorrow; edit and delete with undo (tapping a row opens the edit sheet until P2); ticks; new habit; hold-to-switch; offline queue for ticks and new tasks; "didn't save" state; self-restarting server and nightly backup | on the phone: airplane-mode tick survives force-stop and syncs exactly once; a 01:30 tick lands on the evening before; a killed server comes back by itself; last night's backup opens | redeploy the previous tag; restore last night's backup |
| **P2 sessions** | Task detail: timer, subtasks, session notes, log a past session, Edit button; session start/stop joins the queue | a running timer survives force-stop; a session stopped offline keeps its time and note | previous tag; tables are additive |
| **P3 notes + food with agents** | Notes; capture from anywhere; food log; per-agent tokens; Hygeia estimate contract; late, ask again, type it in | meal logged on the phone → pending → estimated; with Hygeia switched off it turns late after 2 hours and can be typed in; an agent writes a note end to end | revoke tokens; previous tag |
| **P4 PC** | wide layouts, keyboard shortcuts, installable on PC | a tick on the PC shows on the phone when it is next opened; every phone action can be done with keyboard and mouse | previous tag; the phone layout still works on a PC |

Why this order: P1 is the motivation loop (the lit windows) plus the list you open daily, and needs
no agents. P3 waits because it depends on Hygeia, the least reliable part of v1. Until P4 the PC
browser shows the phone layout in a centered column, so nothing is blocked.

## Open items (red-pen these)
1. Reminders assumption (none in v1) — correct?
2. ADR-001 stack sign-off.
3. Keystore password: generated at G0, stored in vault — OK?
4. Hygeia side: estimation adapter is a Hygeia-profile skill update — do it in
   P3 window (I can write it) or you drive Hygeia's build?

## Decided 2026-12-23
- Design direction: **Lit windows**, dark-only (`design/README.md`).
- Finishing a task lights its habit · the day ends at 04:00 · streaks count against the weekly
  target · tomorrow lives at the bottom of Today · tasks are edited and deleted on their own screen.
- Build order: phone first (above).
