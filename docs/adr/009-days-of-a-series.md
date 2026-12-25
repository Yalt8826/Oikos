# ADR-009 — One day of a repeating event: left out of the series, and an event of its own

**Status:** Accepted · **Date:** 2026-12-26

## Context
A repeating event is one row, and its days are worked out from it. One lecture is cancelled, or is in another room, or all
of them move to 12:00 from February on. The mockup (`design/mockups/calendar.html`) asks: only this one, from this one on,
or all. Rent and birthdays come round by month and year, not by weekday.

## Decision
- **A series knows the days it is left out on**, `skip`. A cancelled lecture is one more day in it.
- **A day that is changed leaves the series** and becomes an event of its own. From then on the two know nothing of each
  other: changing "all" later does not touch it.
- **From this one on** ends the series the day before, and what was changed is a new series.
- **When no day is left,** the series itself is deleted.
- **It is one change:** `POST /api/events/{id}/days/{day}` cuts and adds in one go. So Undo takes back both, it is saved whole
  or not at all, and it waits in the queue as one thing. Sent twice, it is done once.
- **By month and year** are two more values of `repeat_days`, `month` and `year`: on the date of the first day. In a month
  that is too short it is the last day, so rent on the 31st is never left out, and a birthday on 29 February is on the 28th.

## Alternatives rejected
- **A row for each day of a series** — nothing left to work out, but a series without an end has no last row, and every
  change to all of them writes hundreds.
- **Keeping the tie between a changed day and its series**, as Google does — it would ask what "all" means for the one that
  was moved on purpose. Nobody has to think about that now.
- **A column of its own for month and year** — every place that asks "does it repeat" would ask twice.

## Consequences
+ Reminders follow without a rule of their own: a day that is left out does not ring.
− After "from this one on" there are two series, and the second is changed on its own.
− The rules for which day it falls on exist four times: `events.py`, `calendar.ts`, `Reminder.java` and the agents' command.
  The tests of all four use the same days.
