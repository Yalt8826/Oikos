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
- Sessions started/stopped on the phone (timer), or logged after the fact.
- Timed week-grid: OUT (the v1 complexity trap).

### 2. Notes (shared, no Obsidian)
- A Notes section **inside OIKOS**. Zero vault integration.
- You write notes; agents write notes when you ask them to (via API).
- Quick-capture sheet from anywhere in the app → lands in Notes.

### 3. Food log (Hygeia estimates)
- Capture a meal as **text or photo** (camera works in TWA).
- Entry lands **pending**; **Hygeia** fills kcal/protein/carbs/fat via the API
  (async, OpenRouter free-tier; food-db knowledge it already has).
- Day view: today's entries + running totals; pending entries shown as pending.
- Zero LLM cost inside the app; estimation is an agent-side job.

### 4. Habits (heatmap-first)
- Habit = name + cadence; tick it on the day it happens (gym, reading first).
- View = **one GitHub-style contribution heatmap per habit** — the motivation
  loop is the grid itself.
- Reminders: **none in v1** (assumption to red-pen — agent-side nudge is the
  first candidate post-v1).

### Infrastructure (v1 IN)
- First-party login (the app asks you; single user; session cookie the TWA keeps).
- Offline queue (SW) for captures + ticks + session start/stop.
- Agent API with **per-agent tokens** (Hygeia gets the food-estimate scope).
- Phone transport: **TWA + Cloudflare tunnel at `oikos.yalt8826.com`**, new
  signing keystore, scheme `web+oikos`, package `com.yalt8826.oikos`.

## OUT of v1 (explicit)
Weekly review · vault adapters · push notifications · agent console UI ·
email ingest · goals/projects boards · multi-user anything.

## Screens (phone-first, 6)
| Screen | Contents |
|---|---|
| **Login** | once; session persists |
| **Today** | today's tasks (one-time + recurring due), tick/subtask state, capture button |
| **Task detail** | sessions list + live timer, start/stop, subtasks, per-session notes |
| **Notes** | shared notes feed, author badge (you / agent name), quick-add |
| **Food** | today's entries (photo/text), pending badges, kcal/protein totals |
| **Habits** | heatmap gallery, one grid per habit, tick today |

## Data model sketch
```
task(id, type one_time|recurring, subject, recurrence, due, created_at, soft_deleted)
subtask(id, task_id, text, done)
session(id, task_id, started_at, ended_at, minutes, note)      -- timer = open session
note(id, body, author human|agent:<name>, created_at)
food_entry(id, kind text|image, body, asset_path, kcal, protein, carbs, fat,
           status pending|estimated, estimator, created_at)     -- asset: uploads/ on disk
habit(id, name, cadence)
habit_tick(habit_id, date)                                      -- unique(habit_id, date)
user(id, name, password_hash)                                    -- single row, effectively
agent_token(id, name, token_hash, scopes)                        -- e.g. hygeia: food:estimate
```
Deliberately NOT the v1 append-only event spine — plain tables + soft-delete;
small-and-ships wins. (Revisit only if audit history proves needed.)

## Agent API surface (v1)
`/api/auth/login` · `/api/tasks` (+ `/subtasks`, `/sessions` start/stop/note) ·
`/api/notes` · `/api/food` (POST entry; PATCH estimate — Hygeia-scoped) ·
`/api/habits` (+ `/ticks`) · all writes carry `actor`; agent writes carry token.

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

## Phases
| Phase | Ships | Exit test | Rollback |
|---|---|---|---|
| **G0 groundwork** | repo (this), git+GitHub private, DNS `oikos.yalt8826.com` + cloudflared ingress + caddy dispatch, new keystore in vault, Bubblewrap skeleton | stub page 200 over TLS from **off-tailnet** | rm DNS+ingress entries |
| **B1 spine** | FastAPI skeleton, migration 001, login+sessions, tasks/subtasks/sessions/timers API + tests | pytest green; curl session flow over tunnel | rm migration; revert |
| **B2 notes+food** | notes section, food capture (text+photo, uploads), Hygeia estimate contract + token | capture→pending→estimated round-trip via API | T2 (spine revert) |
| **B3 habits+offline** | habits+ticks+heatmaps, SW offline queue | airplane-mode capture/tick survives force-stop, syncs | T1/T2 |
| **T1 launch** | signed TWA APK, assetlinks, phone install, agent tokens, agent skills (`oikos-tasks` for agents), athena sync check | phone E2E off-tailnet: capture→sync→render; agent writes a note end-to-end | uninstall APK; PWA remains |

## Open items (red-pen these)
1. Reminders assumption (none in v1) — correct?
2. ADR-001 stack sign-off.
3. Keystore password: generated at G0, stored in vault — OK?
4. Hygeia side: estimation adapter is a Hygeia-profile skill update — do it in
   B2 window (I can write it) or you drive Hygeia's build?
5. Any v1 design tastes (theme, fonts) — or I propose with the first screens?
