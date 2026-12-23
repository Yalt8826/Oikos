# ADR-001 — Stack: FastAPI + SQLite + React

**Status:** Accepted; the phone part is replaced by ADR-003 · **Date:** 2026-12-23

## Context
OIKOS v1 needs: single-user personal server on olympus, phone-first client as a TWA at
`oikos.yalt8826.com`, offline-tolerant capture, agent-writeable REST API, live timers,
habit heatmaps. Repo lives on the shared NFS mount (`/mnt/storage/Study/OIKOS` athena ≡
`/mnt/arch/OIKOS` olympus). Standing rule: heavy builds/tests run on **athena** via ssh;
long-lived servers run on **olympus**. The live copy does not run from the mount (ADR-002).

## Decision
- **Server:** Python 3.13 + FastAPI + SQLite (WAL mode). One process; serves the API under
  `/api/*` and the built SPA at `/`. systemd user unit; uv-managed venv **off-NFS**
  (`UV_PROJECT_ENVIRONMENT=$HOME/.venvs/oikos`) — medintel lesson.
- **Client:** React 19 + TypeScript + Vite, pnpm. No Node in prod (static `dist/` served by
  the API). Service worker owns the offline queue (capture, ticks, session start/stop).
- **Phone (replaced by ADR-003):** Bubblewrap TWA (new signing keystore, ADR-002 and PLAN §Decided), `web+oikos` scheme,
  package `com.yalt8826.oikos`, first-party login session cookie.
- **PC (replaced by ADR-004):** the same PWA, installable from Chrome/Edge (standalone window, taskbar icon);
  wide layouts from 1024px, a centered phone column below that (04 §Desktop). No Electron/Tauri.
- **Transport:** cloudflared ingress `oikos.yalt8826.com` → caddy dispatch → uvicorn
  (loopback only). TLS via Cloudflare.

## Alternatives rejected
- **React Native (Expo)** — the Nov 2025 `mobile/` rewrite (RN+Skia, M0–M8 plan) stalled at
  M0; slower iteration for one user; PWA ships the same UI to desktop browsers for free.
  Revisit only if TWA camera/SW proves insufficient.
- **Postgres / Supabase / BaaS** — operational cost and external dependency for one user;
  SQLite WAL is proven at this scale (v1 ran on it).
- **Server-side templating (htmx/Go)** — offline queue and heatmap interactions need a real
  client anyway; no second language to maintain.

## Consequences
+ Every part is already proven on olympus (v1's working spine, medintel's stack shape).
+ Agents get a clean REST surface with token auth from day 1.
− SW offline queue remains the hairiest part (v1 proved the pattern; budget Phase 1 for it).
− NFS caveats apply: `core.fileMode=false`, `WATCHFILES_FORCE_POLLING=true` for dev,
  `CHOKIDAR_USEPOLLING=true` for vite; builds/tests execute on athena.
