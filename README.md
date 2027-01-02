# OIKOS

A small, personal life app: today's tasks, notes, a food log and habits. An Android app, a PC
app and any browser use the same home server.

- What it does and the build order: [docs/PLAN.md](docs/PLAN.md)
- How it looks: [docs/design/README.md](docs/design/README.md)
- What is installed on olympus: [docs/HOSTING.md](docs/HOSTING.md)
- Decisions: [stack](docs/adr/001-stack.md), [agents and hosting](docs/adr/002-agents-and-hosting.md),
  [phone app](docs/adr/003-phone-app.md), [PC app](docs/adr/004-pc-app.md),
  [phone widgets](docs/adr/005-widgets.md),
  [ending the day](docs/adr/006-ending-the-day.md), [pomodoro sessions](docs/adr/007-pomodoro.md),
  [reminders](docs/adr/008-reminders.md),
  [one day of a repeating event](docs/adr/009-days-of-a-series.md),
  [activities](docs/adr/010-activities.md),
  [hours for a task](docs/adr/011-hours-for-a-task.md),
  [set days for a habit](docs/adr/012-set-days-for-a-habit.md),
  [planned meals](docs/adr/013-planned-meals.md),
  [the lock](docs/adr/014-the-lock.md),
  [birthdays, reminders and notes](docs/adr/015-birthdays-reminders-notes.md),
  [one session of rounds](docs/adr/016-one-session-of-rounds.md)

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

## Install the PC app
```sh
deploy/pc               # build it and install it for this user, or update it
deploy/pc --remove
```

It needs Electron from pacman (`electron43`). Like the phone app it has the screens inside it, so a change
to `client/` reaches it only by running this again. `client/pc/` is the window.

## Build the Android app
```sh
deploy/app              # makes build/oikos.apk
deploy/app --install    # and installs it on the phone connected by USB
deploy/app --publish    # and offers it to the installed app, which can then update itself
deploy/app --test       # "OIKOS test" beside the real app, for a server on this PC, port 8010
deploy/app --check      # only the tests of its native part; ./check runs them too where the SDK is installed
```

The app has the screens inside it, so a change to `client/` reaches the phone only with a new build.
It needs a JDK 21 in `~/.jdks`, the Android SDK in `~/Android/Sdk`, and the signing key (see
[docs/HOSTING.md](docs/HOSTING.md)). `client/android/` is the native project.
