# ADR-015 — Birthdays and reminders are events of their own kind, and every event can have notes

**Status:** Accepted · **Date:** 2027-01-01

## Context
Yashas wants to write notes and links on an event, and to add birthdays and reminders. Until now a birthday was an event of
whole days that repeats by year, which does not say how old someone gets. "Remind me at 5" was an event of ten minutes.

## Decision
- **An event has a kind:** event, birthday or reminder. It is chosen when it is made and stays.
- **A birthday** is a name and a date, the whole day, every year. The year of birth can stay empty; with it the calendar says
  "Turns 28". It rings at 09:00 that morning unless told otherwise. It is always changed as a whole, never for one year.
- **Without the year** its first day is kept in 2024, a leap year, so that 29 February is a day too. `born` says whether the year is known.
- **The date is typed,** day, month and year. A date picker asks for a year, and has to be turned back through decades.
- **A reminder is a moment.** It ends when it starts and rings then, so it has neither a length nor a choice of how long before.
  It can repeat, and one day of it is changed like that of any series (ADR-009).
- **It can still ring a day late,** if the phone was off. An event is over when it ends (ADR-008), a reminder is not: an end that is no
  later than the start means the next day, which was the rule for hours already. One that comes daily gives way to the next.
- **It cannot be ticked.** What has to get done is a task.
- **Notes** are plain text, on all three kinds. Addresses in them are found when they are shown: with `https://` or `www.`, or with a path, like
  `meet.google.com/abc`. They open in the browser, never in the app, and on a PC nothing but `http` and `https` is opened.
- **What has notes opens to be read,** with its links as high as a button, and Edit leads to the form. Without notes it is the form at once.

## Alternatives rejected
- **Tables of their own** — the month, the list, undo, one day of a series, the agents and the phone's alarm would all need them
  added. Activities have their own (ADR-010) because they never repeat or ring; these do both.
- **A field for links** — one more thing to fill in, and a link mostly comes with a few words.
- **Links only in the form** — text in a field cannot be tapped, and the field is at the end of a long sheet.
- **The address book of the phone for birthdays** — one more permission, for a list that is mostly empty of them.

## Consequences
+ Everything that is known of events holds for the new kinds, also in an app that was not updated yet: there a reminder is an event that
  lasts until the next day, and it rings at the right time.
− Birthdays written as events before stay events. They have to be made anew to say how old someone gets.
− What the notification says exists twice, in TypeScript and Java, held together by `client/src/reminders.examples.json`.
− An address without `https://` and without a path, like `iitb.ac.in`, is not a link.
