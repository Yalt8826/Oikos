# ADR-013 — Planned meals

**Status:** Accepted · **Date:** 2026-12-26

## Context
Meals were only in the calendar once they were eaten. What to eat this week should be there ahead, so that lunch between two
classes is thought of before the day comes, and an agent can plan a week when asked.

## Decision
- **A planned meal is words and a day,** with an hour if that is known. It is kept apart from the meals, so nothing that adds up what was
  eaten can count it, and an app from before this simply does not see it.
- **Eaten is one tap,** on Today, on Food or in the calendar, on the day itself. It becomes a meal of that moment with the same id: said
  twice, or on two devices, it is one. Then it waits for its estimate like any other.
- **It has no numbers.** Hygeia counts what was eaten, and a guess about Thursday would look like a fact on Thursday.
- **What was not eaten is gone** when its day is over. The calendar is no list of what was missed.
- **Its day is the app's,** until 04:00, as for a task: a meal at 00:30 is late that night.
- **In the calendar** it is an outline with its name at its hour, and a cup once it was eaten. On a PC it is dragged like everything else that is
  planned. The month has no meals, planned or eaten: three a day would hide the rest.
- **It does not ring.** What has to ring is an event.

## Alternatives rejected
- **A row among the meals with a mark on it** — every sum, list and widget would have to know the mark, those of older apps too.
- **An event called "Lunch: rajma"** — it works, but eating it would mean typing it again.
- **Repeating plans** — a week's menu is written once by an agent or by hand. If the same menu is typed every week, this is the next step.
- **Recipes and shopping lists** — another app.

## Consequences
+ A planned meal is logged with one tap instead of a sentence.
− A photo cannot be added while saying that it was eaten. Whoever wants one logs the meal with it and deletes the plan.
