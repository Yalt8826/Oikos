# ADR-012 — Set days for a habit

**Status:** Accepted · **Date:** 2026-12-26

## Context
A habit only knew how many times a week it is meant to happen, so the week ahead could not show it. Gym on Monday, Wednesday and
Friday should be in the calendar before it is done, like everything else that is planned.

## Decision
- **A habit has either a number of times a week or set days,** one to six of them. All seven are the same as every day.
- **Set days are a plan, not a rule.** The streak still counts ticks in a week: the gym on Tuesday instead of Monday counts just as much.
- **A day has the habits meant for it.** Those without set days are meant for any day, as before. The counts, "to go", the action
  button and the sheet that ends a day leave out what is planned for another day. It can be ticked all the same, and then it counts.
- **In the calendar** a coming set day has the habit as an outline, and once it is done it is filled. A set day that went by without
  it shows nothing: the calendar is no list of what was missed.
- **A habit that follows a task has no set days.** The task has its own and is in the calendar already.
- **The server keeps the number in step** with the days, so an app or a widget from before this still shows the right target. When such an app
  changes the number, the set days are given up.

## Alternatives rejected
- **A streak that only counts the set days** — one session moved by a day would break weeks of work.
- **A repeating task for each habit** — that works today, but makes two things out of one for something that is only ticked.
- **Hours for a habit** — a task with hours that the habit follows does that.

## Consequences
+ The week shows where the gym is before something else is put there.
− A habit without set days, and one for every day, are still not on the coming days: they would be on all of them, or on none in particular.
