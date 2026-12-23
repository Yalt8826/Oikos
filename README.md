# OIKOS

A small, personal life app: today's tasks, notes, a food log and habits. It runs on a home server
and is installed on the phone.

- What it does and the build order: [docs/PLAN.md](docs/PLAN.md)
- How it looks: [docs/design/README.md](docs/design/README.md)
- What is installed on olympus: [docs/HOSTING.md](docs/HOSTING.md)
- Decisions: [stack](docs/adr/001-stack.md), [agents and hosting](docs/adr/002-agents-and-hosting.md)

## Work on it
Needs [uv](https://docs.astral.sh/uv/), Node 22.18 or newer, and pnpm.

```sh
./check                 # every check, server and client; run before each commit

cd server && uv run uvicorn --factory oikos.app:create_app --reload   # the API on :8000
cd client && pnpm install && pnpm dev                                 # the client on :5173
```

`server/` is FastAPI and SQLite. It serves the API under `/api` and, in production, the built client
everywhere else. `client/` is React, TypeScript and Vite.

## Put it live
```sh
deploy/deploy           # the current commit
deploy/deploy v0.1      # a tag or commit; also how to go back
```

Run on athena. It builds from git, runs every check, uploads to `~/oikos` on olympus, backs up the
database and restarts the server. If the new version does not answer, it puts the old one back.

## Build the Android app
```sh
cd android && pnpm install && node build.js     # makes android/out/oikos.apk
```

The app is a thin shell around the site, so it is rebuilt only when `android/twa-manifest.json` or
the icons change. It needs JDK 17 or 21 in `~/.jdks`, the Android SDK in `~/Android/Sdk`, and the
signing key and its password in `~/.config/oikos/signing/` (a copy is in the vault, under
`Projects/OIKOS`). An app signed with a different key cannot replace the installed one.
