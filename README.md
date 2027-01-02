<div align="center">

<img src="client/public/icons/icon-192.png" width="88" alt="">

# OIKOS

**οἶκος, the household of one.**<br>
Tasks, a calendar, habits, a food log and notes, on one page for each day.

[![Checks](https://github.com/Yalt8826/Oikos/actions/workflows/checks.yml/badge.svg)](https://github.com/Yalt8826/Oikos/actions/workflows/checks.yml)

<img src="docs/images/hero.png" alt="Today on a PC and on a phone: events, tasks, habits with their squares, food, notes and a quote">

</div>

OIKOS is a small life app for one person. An Android app, a PC app and any browser show the same data, which
stays on a server at home. It works without a connection, and AI agents can use it with a key of their own.

Everything in these pictures is made up.

**[What it does](#what-it-does)** ·
**[How it looks](#how-it-looks)** ·
**[How it is built](#how-it-is-built)** ·
**[Run it](#run-it)** ·
**[Put it live](#put-it-live)** ·
**[Make it yours](#make-it-yours)** ·
**[Documents](#documents)**

---

## What it does

| | |
|---|---|
| [**Today**](#today) | The day on one page, and a button that captures anything |
| [**Tasks**](#tasks) | One-time and repeating, with subtasks, timed sessions and notes |
| [**The voyage**](#the-voyage) | A pomodoro timer you can watch: a Greek ship, drawn point by point |
| [**The lock**](#the-lock) | Closes the apps you choose while you work |
| [**Habits**](#habits) | A square for every day, and streaks that allow rest days |
| [**Calendar**](#calendar) | What is planned and what was done, by month, week and day |
| [**Food**](#food) | Write what you ate; an agent works out the numbers |
| [**Notes**](#notes) | One notebook for you and your agents, with tags and photos |
| [**Agents**](#agents) | They read and change what you can, signed and with Undo |
| [**Widgets**](#widgets) | Tasks and habits on the home screen, ticked right there |

### Today

<p align="center">
  <img src="docs/images/today.png" width="24%" alt="Today: a quote, what agents changed, totals, events and tasks">
  <img src="docs/images/capture.png" width="24%" alt="Capture: one field, filed as a task, event, reminder, activity, meal or note">
  <img src="docs/images/switcher.png" width="24%" alt="The list of screens, each with a line about how it stands">
  <img src="docs/images/midnight.png" width="24%" alt="After midnight: it is still Thursday, with a button to start Friday">
</p>

Events, tasks, habits, food, the newest note and tomorrow, in that order. What was not done yesterday is carried over.

- **One button, no tab bar.** Tap it for what this screen is for: capture, add, tick. Hold it to go somewhere else.
- **Capture anything.** Type first, then say what it was: a task, an event, a reminder, an activity, a meal or a note.
- **The day ends at 04:00.** A tick at 01:30 still belongs to the evening before. After midnight you can also start the next day by hand.
- **A quote a day,** from those you added. It is the same one on every device.

### Tasks

<p align="center">
  <img src="docs/images/tasks.png" width="24%" alt="All tasks: to do and repeating">
  <img src="docs/images/subtasks.png" width="24%" alt="The subtasks of a problem set, each with its time">
  <img src="docs/images/sessions.png" width="24%" alt="Previous sessions of the task, with their hours">
  <img src="docs/images/task-notes.png" width="24%" alt="Notes of the task, some written during a session, one with links">
</p>

A task is a page that remembers all the work on it.

- **Sessions** are timed, or written down afterwards. Each keeps its hours, its note and the subtask it was for.
- **Repeating tasks** come back on their weekdays and keep their whole past.
- **A habit can follow a task.** Ticking "Read 30 pages" ticks Reading as well.
- **Hours** are optional. A task with hours stands in the calendar, and on a PC you can drag it.

### The voyage

<p align="center">
  <img src="docs/images/voyage.gif" width="100%" alt="The last seconds of a round at sea at sunset. Then the crew lands, lights a fire and puts up a tent for the break">
</p>

A session runs until you stop it, or goes in rounds with breaks. While you work, the crew rows. When the round is over
they go ashore, pitch the tent and dance until the next one.

<p align="center">
  <img src="docs/images/voyage-dawn.png" width="49%" alt="The ships at dawn">
  <img src="docs/images/voyage-day.png" width="49%" alt="The ships at noon, under a bright sky">
  <img src="docs/images/voyage-night.png" width="49%" alt="The ships at night, under the moon">
  <img src="docs/images/voyage-ashore.png" width="49%" alt="A break ashore at dusk, below a temple">
</p>

- **The sky is the one outside.** Sunrise and sunset are worked out for the date.
- **The ship is as far as you are.** The breaks are at an olive grove, a temple and Athena's island, and the last round
  leads home.
- **No pictures are loaded.** All of it is drawn in code, twelve times a second.
- **It rings on time** when a round or a break is over, also on a locked phone.

### The lock

<p align="center">
  <img src="docs/images/lock.png" width="24%" alt="YouTube is closed for 24:50, until round 1 of 4 is over. A chain closes the harbour, and sirens sing behind it">
  <img src="docs/images/closed-apps.png" width="24%" alt="The list of closed apps, and when they are closed">
  <img src="docs/images/new-session.png" width="24%" alt="A new session: normal, or a pomodoro with its minutes and rounds">
</p>

On Android, the apps you choose are shut while a session runs. The harbour is chained, and the sirens have to sing
without you.

- They open in the breaks, and stay closed for 10 more minutes if you stop early.
- Android's settings are closed with them, and the list can't be changed until the work is over.
- It hears only which app was opened, never what is on the screen. The list does not leave the phone.

### Habits

<p align="center">
  <img src="docs/images/pc-habits.png" width="100%" alt="Four habits on a PC, each with the squares of a whole year">
</p>

A square for each day: half a year on the phone, a full year on a PC.

- **Streaks count against a weekly target.** Four times a week means four, and a rest day never breaks it.
- **Set days** if you want them, like Monday, Tuesday, Thursday and Saturday. They show in the calendar ahead of time.
- **The gym is written down once.** An activity in the calendar can tick its habit.

### Calendar

<p align="center">
  <img src="docs/images/pc-week.png" width="100%" alt="A week on a PC: lectures, sessions, the gym, meals, tasks and habits by the clock">
</p>

<p align="center">
  <img src="docs/images/calendar-month.png" width="24%" alt="A month on the phone, with marks for each day">
  <img src="docs/images/calendar-3-days.png" width="24%" alt="Three days by the clock">
  <img src="docs/images/calendar-list.png" width="24%" alt="A list of what is coming, with a search">
  <img src="docs/images/event.png" width="24%" alt="A lecture with its notes and links">
</p>

An outline is planned, a filled block was done. So the plan and the day it turned into are side by side.

- **Events, birthdays and reminders,** with places, labels, notes and links. They repeat by weekday, month or year.
- **One day of a series** can be moved or cancelled on its own.
- **Activities** are what you did for its own sake: a film, a game, the gym.
- **Reminders** ring on the phone, also when it is locked, and on the PC while the app is open. No push service is involved.

### Food

<p align="center">
  <img src="docs/images/pc-food.png" width="100%" alt="Food on a PC: log a meal, planned meals, today's totals and the days before">
</p>

Write "2 rotis, a cup of dal, curd", with a photo if you like. The meal is saved at once and waits, dashed, for its numbers.

- **An agent estimates** kcal, protein, carbs and fat, and says which amounts it assumed.
- **Nobody answers?** After two hours the meal says so. Ask again, or type the numbers in.
- **Plan meals ahead,** and log one with a tap on "Eaten".

The app itself never calls a model.

### Notes

<p align="center">
  <img src="docs/images/pc-notes.png" width="100%" alt="The notebook on a PC: tags across the top, a box to write in, and the older notes">
</p>

One card, newest first. Tags take the place of folders: a tag is there while a note has it, so there is nothing to tidy.
A note can have a photo.

### Agents

<p align="center">
  <img src="docs/images/agents.png" width="24%" alt="What agents changed, each with Undo. One was taken back">
  <img src="docs/images/notes.png" width="24%" alt="The notebook on a phone, with a note added by Noesis">
</p>

There is no chat in the app. An agent is another user of the same API, with its own key.

- **It can do what you can:** plan a week, log a session, tick what you say is done.
- **It signs its work.** "Added by **Noesis**" stands on the task, and Today says what is new.
- **You can take it back.** The last two weeks are listed, each change with Undo.
- **A key opens the data,** not the login or other keys, and one command cuts it off.

[`agents/oikos`](agents/oikos/SKILL.md) is a skill with one small command, in plain Python without packages:

```sh
oikos.py today
oikos.py add-task Problem set 3 --for friday --at 17:00 --to 18:30
oikos.py log-activity Dune part two --kind watched --at 20:00 --to 22:45 --day yesterday
oikos.py estimate ID --kcal 410 --protein 18 --carbs 66 --fat 5 --basis "2 medium rotis, 1 cup dal"
oikos.py undo CHANGE
```

### Without a connection

<p align="center">
  <img src="docs/images/pc-offline.png" width="100%" alt="No connection, 1 thing waiting. The tick is dashed and will sync when online">
</p>

The app keeps its own copy, so it opens anywhere. Ticks, tasks, notes, meals and timers wait, dashed, and are sent once.
If the server refuses something, the app says so and offers Retry. Nothing disappears quietly.

### Widgets

<p align="center">
  <img src="docs/images/widget-today.png" width="24%" alt="The Today widget and Quick add on an Android home screen">
  <img src="docs/images/widget-habits.png" width="24%" alt="The Habits widget with the last weeks of each habit">
</p>

Three for the Android home screen, drawn natively. **Today** and **Habits** are ticked in place, also without a connection.
**Quick add** opens a new task, meal or note: swipe to change which.

### On a PC

<p align="center">
  <img src="docs/images/pc-task.png" width="100%" alt="A task on a PC: subtasks, sessions and notes side by side">
</p>

What the phone puts behind tabs, a PC puts side by side. A tick on one device shows on the others within a second or two.

| Key | |
|---|---|
| `N` | capture, from any page |
| `1` to `7` | the seven places |
| `Space` | start or stop a session, on the page of a task |
| `Ctrl` `Enter` | save what you are writing |
| `Esc` | close, or leave a field |

### Left out on purpose

A light theme, folders, guests and sharing, notifications about habits, and more than one user.
[The plan](docs/PLAN.md) says why: nothing gets in without the data that fills it and someone who will.

---

## How it looks

**Almanac on black:** a well-kept book, printed on black. Each part of life has one colour, and nothing else is coloured.

| | Colour | Place |
|---|---|---|
| <img src="docs/images/colour-calendar.svg" alt=""> | `#c6a8f7` lilac | Calendar |
| <img src="docs/images/colour-tasks.svg" alt=""> | `#f0c24e` gold | Tasks |
| <img src="docs/images/colour-habits.svg" alt=""> | `#a3c262` olive | Habits |
| <img src="docs/images/colour-food.svg" alt=""> | `#f58a4e` clay | Food |
| <img src="docs/images/colour-notes.svg" alt=""> | `#74bbf5` blue | Notes |
| <img src="docs/images/colour-problem.svg" alt=""> | `#ff7384` red | A problem, and nothing else |

- Lines, not fills. What waits is dashed. What is done is stamped.
- No colour stands alone: a word or an icon always comes with it.
- No emojis and no icon font. Every icon is drawn.

More in [the design documents](docs/design/README.md), with a [philosophy](docs/design/00-PHILOSOPHY.md) on one page.

---

## How it is built

```mermaid
flowchart LR
    phone["Android app<br/>Capacitor, native widgets"]
    pc["PC app<br/>Electron"]
    web["Any browser"]
    agents["Agents<br/>oikos.py"]
    server["Server<br/>FastAPI"]
    db[("SQLite<br/>and photos")]

    phone -- login --> server
    pc -- login --> server
    web -- login --> server
    agents -- own key --> server
    server --> db
```

| Part | Made with | What it does |
|---|---|---|
| [`server/`](server/src/oikos) | Python 3.13, FastAPI, SQLite | The API under `/api`, and the built client everywhere else |
| [`client/`](client/src) | React 19, TypeScript, Vite | Every screen, for the phone, the PC and the browser |
| [`client/android/`](client/android/app/src/main/java/com/yalt8826/oikos) | Java, Capacitor | The phone app: widgets, reminders, bells, the lock, its own updates |
| [`client/pc/`](client/pc) | Electron | A window with the same screens |
| [`agents/`](agents) | Python | The skill for agents, and the script that has meals estimated |
| [`deploy/`](deploy) | Bash, Python, systemd | Putting it live, backups, building the apps |
| [`docs/`](docs) | | The plan, the design, and why things are as they are |

A few decisions that shape the rest:

- **Every write keeps what was there before,** for 90 days. That is what Undo uses.
- **Every item gets its id on the device,** so sending it twice saves it once.
- **The database is copied every night** and before every deploy.
- **Two packages run the server:** FastAPI and Uvicorn.

---

## Run it

You need [uv](https://docs.astral.sh/uv/), Node 24 or newer, and pnpm.

```sh
git clone https://github.com/Yalt8826/Oikos.git oikos && cd oikos

cd server
uv run python -m oikos set-password                          # choose a name and a password
uv run uvicorn --factory oikos.app:create_app --reload       # the API on :8000
```

And in a second terminal:

```sh
cd oikos/client
pnpm install && pnpm dev                                     # the client on :5173
```

Open <http://localhost:5173> and sign in. The data is in `local/`, which git ignores.

```sh
./check                 # every check, server and client; run before each commit
```

---

## Put it live

In these documents `olympus` is the server at home, and `athena` the PC it is built on.

```sh
deploy/deploy           # the current commit
deploy/deploy v0.1      # a tag or commit; also how to go back
```

It builds from git, runs every check, uploads over ssh, backs up the database and restarts the server. If the new version
does not answer, it puts the old one back. [docs/HOSTING.md](docs/HOSTING.md) has the tunnel, the backups and the agents.

<details>
<summary><b>Install the PC app</b></summary>

```sh
deploy/pc               # build it and install it for this user, or update it
deploy/pc --remove
```

It needs Electron from pacman (`electron43`). Like the phone app it has the screens inside it, so a change to `client/`
reaches it only by running this again.

</details>

<details>
<summary><b>Build the Android app</b></summary>

```sh
deploy/app              # makes build/oikos.apk
deploy/app --install    # and installs it on the phone connected by USB
deploy/app --publish    # and offers it to the installed app, which can then update itself
deploy/app --test       # "OIKOS test" beside the real app, for a server on this PC, port 8010
deploy/app --check      # only the tests of its native part; ./check runs them too where the SDK is installed
```

It needs a JDK 21 in `~/.jdks`, the Android SDK in `~/Android/Sdk`, and a signing key
(see [docs/HOSTING.md](docs/HOSTING.md)). The app runs on Android 8 and newer. A change to `client/` reaches the phone only
with a new build.

</details>

<details>
<summary><b>Connect an agent</b></summary>

```sh
deploy/agents connect noesis    # gives it the skill and its own key
deploy/agents cut-off noesis    # the key stops working at once
deploy/agents list              # when each key was last used
deploy/agents meals             # has an agent estimate meals as soon as they are logged
```

This is written for agents that run in Hermes. Anything else only needs `OIKOS_URL`, `OIKOS_KEY` and
[`oikos.py`](agents/oikos/scripts/oikos.py).

</details>

---

## Make it yours

OIKOS was made for one person's server, and some of that is in the code:

| What | Where | Now |
|---|---|---|
| Address the phone app asks | `VITE_SERVER` when building | `oikos.yalt8826.com` |
| Address the PC app asks | `OIKOS_SERVER` when starting it | the same |
| Address agents on other machines ask | [`deploy/agents`](deploy/agents) | the same |
| Server to deploy to, and the folder there | `OIKOS_DEPLOY_HOST`, `OIKOS_DEPLOY_HOME` | `olympus`, `oikos` |
| Time zone of the server | `OIKOS_TIMEZONE` | `Asia/Kolkata` |
| Where the database is | `OIKOS_DATA_DIR` | `local/data` |
| Where the sun rises in the voyage | [`air.ts`](client/src/voyage/air.ts) | India |
| Signing key of the Android app | `OIKOS_SIGNING_DIR` | `~/.config/oikos/signing` |

---

## Documents

- **[The plan](docs/PLAN.md):** what it does, the data model, and the order it was built in
- **[The design](docs/design/README.md):** colours, type, motion, every part and every screen
- **[Hosting](docs/HOSTING.md):** what is installed on the server, and how to take it away again

<details>
<summary><b>Decisions, one page each</b></summary>

| | |
|---|---|
| [001](docs/adr/001-stack.md) | The stack: FastAPI, SQLite, React |
| [002](docs/adr/002-agents-and-hosting.md) | Agents, change history and hosting |
| [003](docs/adr/003-phone-app.md) | The phone app is a real app |
| [004](docs/adr/004-pc-app.md) | The PC gets an app too |
| [005](docs/adr/005-widgets.md) | Home screen widgets, drawn natively |
| [006](docs/adr/006-ending-the-day.md) | Starting the next day by hand after midnight |
| [007](docs/adr/007-pomodoro.md) | Pomodoro sessions, and a screen to focus on |
| [008](docs/adr/008-reminders.md) | Reminders, worked out on each device |
| [009](docs/adr/009-days-of-a-series.md) | One day of a repeating event |
| [010](docs/adr/010-activities.md) | Activities: what was done for its own sake |
| [011](docs/adr/011-hours-for-a-task.md) | Hours for a task, and moving what is planned |
| [012](docs/adr/012-set-days-for-a-habit.md) | Set days for a habit |
| [013](docs/adr/013-planned-meals.md) | Planned meals |
| [014](docs/adr/014-the-lock.md) | The lock |
| [015](docs/adr/015-birthdays-reminders-notes.md) | Birthdays, reminders and notes in the calendar |
| [016](docs/adr/016-one-session-of-rounds.md) | The rounds of a pomodoro are one session |

</details>
