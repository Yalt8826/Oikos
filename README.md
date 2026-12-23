# OIKOS

A small, personal life app: today's tasks, notes, a food log and habits. An Android app and a PC
browser use the same home server.

- What it does and the build order: [docs/PLAN.md](docs/PLAN.md)
- How it looks: [docs/design/README.md](docs/design/README.md)
- What is installed on olympus: [docs/HOSTING.md](docs/HOSTING.md)
- Decisions: [stack](docs/adr/001-stack.md), [agents and hosting](docs/adr/002-agents-and-hosting.md),
  [phone app](docs/adr/003-phone-app.md)

## Work on it
Needs [uv](https://docs.astral.sh/uv/), Node 24 or newer, and pnpm.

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
deploy/app              # makes build/oikos.apk
deploy/app --install    # and installs it on the phone connected by USB
deploy/app --publish    # and offers it to the installed app, which can then update itself
deploy/app --test       # "OIKOS test" beside the real app, for a server on this PC, port 8010
```

The app has the screens inside it, so a change to `client/` reaches the phone only with a new build.
It needs a JDK 21 in `~/.jdks`, the Android SDK in `~/Android/Sdk`, and the signing key (see
[docs/HOSTING.md](docs/HOSTING.md)). `client/android/` is the native project.
