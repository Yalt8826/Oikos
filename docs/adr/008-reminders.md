# ADR-008 — Reminders: worked out on each device, from its own copy

**Status:** Accepted · **Date:** 2026-12-26

## Context
An event should say in time that it is coming. The mockup (`design/mockups/calendar.html`) has the choice: no, 10 minutes,
1 hour or 1 day before. The phone is locked most of the time, so nothing in the app can count the minutes, and an event
may have been added on the PC or by an agent while the app was closed.

## Decision
- **A reminder is one number on the event**, `remind`: minutes before it starts, null for none. A series has one for
  all its days. Whole days have no hour, so theirs counts from 09:00 on the first day: 0 is that morning, 1440 the day before.
- **The app suggests 10 minutes**, and none for whole days. So does the agents' command. Events from before have none.
- **Each device works out for itself when to ring.** The server only keeps the number.
- **On the phone** the widgets' copy (ADR-005) now has the events in it, and `Reminders.java` sets one exact alarm, for the
  next reminder of all. It is set again after every change, a restart, an update, and when the clock or time zone is changed.
- **News from elsewhere** comes the way the widgets get theirs: about every 15 minutes with a connection, now also
  without a widget on the home screen. The alarm asks once more just before it rings, for 5 seconds at most, so an event
  that was deleted or moved on the PC does not ring.
- **Late is better than never.** A reminder that was missed, because the phone was off or heard of the event too late, rings
  as soon as it can while the event is not over. After that it is dropped.
- **Not for what was just typed in:** an event that is written in the app when its reminder is already past stays silent. The
  sheet says when it will ring, or that it will not.
- **Each day of an event rings once.** What rang is remembered; an event that is moved rings again. On the phone a
  notification goes when its event is deleted, moved or over. A tap opens that day in the calendar.
- **On a PC** the app looks every 10 seconds and rings by itself, as it does for a pomodoro (ADR-007), only while it is open.
- **The rules exist twice**, in TypeScript and Java. `client/src/reminders.examples.json` holds both to the same answers.

## Alternatives rejected
- **Push messages from the server** — at once, also in deep sleep, but through Google's service: an account, a key on
  olympus, and the names of events in the hands of others.
- **The app hands over a list of bells**, as for a pomodoro — it would miss everything that is added while the app is closed.
- **Reminders in minutes of their own table, several for one event** — nobody asked for a second one. It can come later.

## Consequences
+ Reminders ring without a connection.
− An event an agent adds for the next quarter of an hour may ring late. In deep sleep Android lets nothing be fetched for
  hours, only the alarm itself can ask. It catches up when the phone is picked up.
− Two notifications of OIKOS that Android has folded into one open Today when tapped, not the calendar.
− After a restart nothing rings until the phone was unlocked once: before that Android keeps the data locked.
− An event rings on the phone and on a PC with the app open.
− A small question to the server four times an hour, also for someone without widgets.
