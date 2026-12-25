# ADR-011 — Hours for a task, and moving what is planned

**Status:** Accepted · **Date:** 2026-12-26

## Context
The week shows where there is time. A problem set should be put there, from 17:00 to 18:30, and an event that moves should be moved
with the mouse. The mockup of 2026-12-24 shows both.

## Decision
- **A task can have hours,** a start and an end or neither. They count on its day, for a repeating one on each of its days.
- **A task's day runs until 04:00,** as everywhere: one at 00:30 is late that night, under the hours of the day before midnight.
- **Carried over, it has none.** Yesterday's 17:00 is gone, so today it stands with those that have no hour. The hours stay
  saved: moved to another day it has them again.
- **It does not ring.** What has to ring is an event.
- **Planned is an outline, done is filled.** A session on the task lies inside its outline, so plan and work are seen as one.
- **With a mouse, what is planned can be dragged** to another hour or day, in steps of 15 minutes. Of a series only that day moves,
  as with "Only this one" (ADR-009). A one-time task that is open moves too, and one without an hour can be dropped onto one, where it
  gets an hour's length. The line with Undo says where it went.
- **A move waits for its Undo,** 8 seconds, and what is changed after it waits behind it. A delete still lets others pass.
- **What cannot be dragged:** what was done, since it is a record; a repeating task, since that would move all its days;
  and nothing on a phone, where a finger scrolls.

## Alternatives rejected
- **An event for the time to work on a task** — two things to tick, move and delete for one.
- **Hours for one day of a repeating task** — tasks would need the left-out days of a series. The sheet changes all days, which is
  what a repeating task mostly needs.
- **A library for dragging** — one kind of thing on one kind of ground: about a hundred lines.

## Consequences
+ The sheet can do everything that dragging does, so nothing needs a mouse.
− Pulling at the end of a block to make it longer is not there. The sheet does it.
