# ADR-006 — The next day can be started by hand after midnight

**Status:** Accepted · **Date:** 2026-12-24

## Context
A day runs from 04:00 to 04:00, so that a tick at 01:30 counts for the evening it belongs to. At 01:21, done with
Wednesday, Yashas wanted to see Thursday's tasks, and they still stood under tomorrow. No fixed hour is right for
every night. Yashas also wants to know when work stopped.

## Decision
- **From midnight to 04:00 the app offers to start the next day.** That ends the day before at that moment, on every
  device. If nobody does it, 04:00 ends the day as before.
- **It cannot be taken back** (Yashas's wish), so a sheet says first what will happen. The server refuses to undo it.
- **The time is kept as when work stopped**, in `day_end`. A running timer stops at the same moment. It says nothing
  about sleep: that waits for a watch.
- **What a time belongs to** follows from it everywhere: at 01:20 a note belongs to Wednesday, at 01:30 to Thursday,
  if Thursday was started at 01:25. The rule is in `days.py`, `days.ts` and `Today.java`; `widgets.examples.json`
  holds the last two to the same examples.
- **Agents** can read when it was, with `summary`, but cannot end a day.

## Details
- `PUT /api/days/{day}/end` with the time. Sent twice, or from two devices, the first to arrive counts. It waits in the
  queue without a connection, like every other change.
- The nightly backup and its clearing up keep to 04:00.

## Alternatives rejected
- **The day ends at midnight** — ticks made in bed would land on the wrong day and break streaks.
- **Another fixed hour, or one to choose** — still wrong on most nights, and it would not tell when work stopped.

## Consequences
+ Tomorrow's list is there the moment today is done, and the hour is known.
− What was done but not ticked before can no longer be ticked for that day. The sheet names it first.
