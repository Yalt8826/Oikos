# ADR-010 — Activities: what was done for its own sake, written down afterwards

**Status:** Accepted · **Date:** 2026-12-26

## Context
Yashas wants a film or a show, time spent on a game, and the gym in the calendar. None of the kinds there are fits. An event is
planned and rings. A task is something that has to get done. A habit says that it happened, not what or for how long.

## Decision
- **An activity is what was done:** a kind, a name, a day, from when to when or only the day, and a place. It is written down
  afterwards, so it cannot be on a day to come. It does not repeat and does not ring.
- **Four kinds:** watched, played, trained, and other for all the rest.
- **It goes by the date on the calendar,** as an event does: a film from 23:00 to 01:30 is on the day it began.
- **It is drawn filled,** like all that was done, in the calendar's colour. An event stays an outline.
- **The names from before are offered again,** with their place. The gym is two taps.
- **It can count for a habit,** which it then ticks: the gym is written down once. The app and the agents' command suggest the
  habit it counted for last time, or the one with its name. As with a task there is one tick: it moves with the activity
  and goes when that is deleted, unless another activity counts for the same day. A tick taken away by hand stays away.
- **A habit goes by the app's day,** so the gym at 00:30 ticks the evening before, though it is in the calendar on the next date.
- **All of them are in the app's copy,** so any film can be found again, also without a connection.

## Alternatives rejected
- **An event with a kind** — it would carry a reminder, a repeat and days left out that it can never have, and every list of
  what is coming would have to leave it out again.
- **Kinds one makes oneself** — a list to look after before the first film is in. The name says the rest.
- **The timer of a task** — a game would have to be a task first, and nobody starts a timer for a film.

## Consequences
+ How long a game was played can be added up: agents do it with `activities --find`.
− A habit ticked by hand first and then logged as an activity too loses its tick when that activity is deleted.
− Ticking the habit writes no activity: nobody said when it was or how long.
