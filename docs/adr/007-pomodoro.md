# ADR-007 — Pomodoro sessions, and a screen to focus on

**Status:** Accepted, changed by [ADR-016](016-one-session-of-rounds.md): the rounds are one session now · **Date:** 2026-12-24

## Context
Yashas wants to choose, when a session starts, between a normal one and a pomodoro of any length, and to have
something on the screen that helps to stay with the work: pixel art, but not the usual person at a desk. Each round is
to be saved by itself with its own note, and the phone should say when a round or a break is over.

A locked phone puts the app to sleep, so nothing in the app can count the minutes.

## Decision
- **Each round is a session like any other**, with its own times and note. A break is saved nowhere and counts for
  nothing. The server knows nothing of rounds: no new table, no new field, and agents see plain sessions.
- **The plan stays on the device it was started on**: lengths, which round, since when, and the ids of all its sessions,
  made at the start. The other devices show the running round as a normal timer, and nothing in a break.
- **The clock decides, not the app.** What should have happened by now follows from the plan alone. An app that slept
  or was killed works it out when it is opened and saves each round with its proper times. As the ids are fixed, doing it
  twice saves once.
- **Whatever stops the timer ends the rounds:** ticking the task, ending the day, a timer started on the PC, an agent.
  After a sleep the app asks the server first, so what happened meanwhile counts.
- **Android rings.** At the start the app hands over the whole list of bells (`FocusPlugin.java`); each one sets the
  exact alarm for the next (`Bell.java`). One notification, replaced each time. While the voyage is in view the phone
  only vibrates. On a PC the app is awake and rings by itself.
- **The voyage** fills the screen while a session runs, on the phone in landscape and always lit: Greek ships at sea, and
  in a break the crew ashore with a tent, a fire and a dance. It is drawn point by point in `client/src/voyage/`, 137
  points high, 12 pictures a second, without a library or an image file.
- **Its sky is the one outside.** Sunrise and sunset are worked out for the date, for the middle of India.

## Alternatives rejected
- **Rounds on the server** — a table and rules in three places, for something only one device needs. If it is ever wanted
  on all, the plan can move there and the sessions stay as they are.
- **One long session with its breaks taken out** — one note for everything, and wrong times for every agent that reads it.
- **A service that runs all the time on the phone** — a permanent notification and more battery, only to count minutes.
- **A video or a ready-made animation** — megabytes, and it could not follow the time of day or the rounds.

## Consequences
+ Nothing new for the server, the backups, the widgets or the agents.
− A pomodoro started on the phone cannot be paused or moved on from the PC, only ended there.
− If the phone had no connection and another timer was started on the PC in that time, both may be saved for the same
  minutes. Edit session puts it right.
− Without the permission to notify, a locked phone stays silent. The sheet for a new session says so.
− Restarting the phone during a pomodoro silences it until the app is opened. The rounds are still right.
