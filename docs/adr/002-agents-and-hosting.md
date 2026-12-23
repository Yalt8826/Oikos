# ADR-002 — Agent access, change history and hosting

**Status:** Accepted · **Date:** 2026-12-23

## Context
Six Hermes agents (Noesis, Hygeia, Clio, Metis, Praxis, Zetesis) will read and change the same data
the phone shows. They run on olympus, and on athena when it is on, all as one Unix user. Hermes
syncs skills between the two machines, but not `.env` files, scripts or scheduled jobs.
v1 taught three things: an agent can be down for weeks (its model ran out of credit), a server
without a service unit dies quietly (6–18 Nov), and a database on NFS is a risk.

## Decision: agents
1. **The API is the only door.** Agents use the same `/api/*` as the phone. Nothing opens the
   database file except the server.
2. **Full access to the data, none to the locks.** Every agent can read and change tasks, sessions,
   notes, food and habits. No agent can manage the login or the keys.
3. **One key per agent**, sent as `Authorization: Bearer …`. The server stores only a hash, and the
   key decides the `actor`; a request can never name its own. Keys are made and revoked by a command
   on the server, and shown once.
4. **Keys live in each profile's `.env`** as `OIKOS_KEY`, with `OIKOS_URL` beside it, on both
   machines: `http://127.0.0.1:8000` on olympus, `https://oikos.yalt8826.com` on athena.
5. **One shared `oikos` skill**, kept in this repo under `agents/oikos/`: a `SKILL.md` and one
   command written with the Python standard library only. The skill names both variables as required,
   which is what makes Hermes pass them through. Each agent has its own skills folder, so each gets a
   copy on olympus (`deploy/agents`); the Hermes sync carries them to athena.
6. **Rules in the skill:** read before writing, never guess an id, ask before changing or deleting
   something the user wrote.
7. **Hygeia is woken the moment a meal is saved.** The server makes a file, systemd sees it and starts
   Hygeia once (`hermes -z`) for all that waits. OIKOS knows nothing about Hermes, Hermes' own setup is
   untouched, and no model is called without a meal. First planned as a check every 5 minutes; Yashas
   asked for no waiting (23 December 2026).

## Decision: change history
8. Every write stores the row as it was before, who changed it and when, in one `change` table,
   kept for 90 days.
9. **Undo** puts that row back, as a new change. It is refused if the row is no longer as the change
   left it, so an undo never wipes out later work.
10. This is not v1's event spine: the plain tables stay the truth, and nothing is rebuilt from
    `change`.

## Decision: hosting
11. **The live app runs from `~/oikos` on olympus's own disk**, never from the NFS mount. Code is
    written, built and tested on athena.
12. **Deploys are uploaded from athena** over ssh. olympus needs no GitHub access and no build tools
    beyond `uv`. Each deploy is its own folder under `releases/`; `current` points at the live one.
13. A deploy backs up the database, switches `current`, restarts, and asks `/api/health` for the new
    version. If the answer is wrong it switches back by itself.
14. **A systemd user unit** restarts the server after a crash or a reboot.
15. **Backups:** nightly on olympus and before every deploy, copied to athena when it is on.
16. **Public address without Authelia.** The phone app cannot get past a second login page, so
    OIKOS uses its own login, with a limit on wrong attempts. The server listens on loopback only.

## Limits to know about
- All agents run as the same Unix user, so a key says **who wrote something**; it is not a wall
  between agents. One with a shell could read another's key, or the database file. The history,
  and the backup on another machine, are the protection.
- Cloudflare may refuse Python's default user agent, so the command sends its own.

## Alternatives rejected
- **An MCP server for the agents** — a second process and a second description of the same API. A
  command works in every profile, and can be tested like any other code.
- **Narrow rights per agent** (Hygeia only food, and so on) — six sets of rules to maintain for one
  user. Undo covers mistakes instead.
- **Agents writing to SQLite directly** — skips the checks, the history and the `actor`.
- **Deploying with `git pull` on olympus** — would need a GitHub key and a client build there.

## Consequences
+ The app shows who did what, and any agent change can be taken back.
+ The app keeps working when every agent is down.
− Keys do not sync, so `deploy/agents connect` writes them on both machines (two `.env` files each).
− The `change` table is written on every write; pruned nightly with the backup.
