# ADR-005 — Home screen widgets: drawn natively, with their own small copy

**Status:** Accepted · **Date:** 2026-12-24

## Context
Yashas chose three widgets from the drawings (`design/mockups/widgets.html`): Today, Habits and a button to add
things. The habits should scroll sideways, the tasks up and down, and the button should do three things. Android
draws widgets inside the home screen, from a fixed set of parts and without the app running, so nothing of the
React screens can be used there.

## Decision
- **Java and Android's own widget parts** (`client/android/…/widgets/`), no extra library. Widgets need Android 12;
  on older phones they are not offered.
- **The app hands them a copy** of tasks, ticks, habits and subtasks after every change (`client/src/widgets.ts`),
  with the server's address and the login token. It is kept where only OIKOS can read it, and signing out empties it.
- **The widgets work out the day themselves**, so they turn at 04:00 without the app and without a connection, and at
  midnight offer to start the next day (ADR-006). Both use an exact alarm: any other may come up to an hour late. The rules
  for lists and streaks therefore exist twice, in TypeScript and Java. `client/src/widgets.examples.json` has example
  days with what must be shown, and the tests of both sides are held to it.
- **A tick is the app's own request** (ADR-001, safe to send twice), sent by the widget. Without a connection it
  waits, and Android sends it as soon as there is one. When the app is opened it takes over what waits, so nothing
  is sent by both, and it stops the timer of a task that was ticked.
- **News from elsewhere:** Android wakes the widgets about every 15 minutes when there is a connection, since ADR-008 also
  when there is no widget. They ask for
  the number of the last change, and fetch only when it is a new one. While the app itself has changes to send, they
  leave the data to the app.

## What Android does not offer, and what is done instead
| Wanted | Allowed | Done |
|---|---|---|
| scrolling sideways | only lists that scroll up and down | a list turned on its side, with its contents turned back. It is laid out twice as large and shown at half its size, so it feels a finger before the home screen turns its page |
| three actions on one button | a tap; no swipe of an app's own | a stack of three cards (StackView), which always comes to rest on a whole one and goes round without an end. Android empties some of its cards when it is drawn again, so each is in it twice, and it is not drawn again when the data changes |
| changing the card with a swipe in any direction | a stack feels only up and down | the stack is turned by an eighth, with its cards turned back, so it feels sideways too. It is laid out five times as large, for the same reason as the habits |
| the app's typefaces | only the phone's | each line of text is a small picture, with the words for screen readers |
| ticks and names in one list leading to different places | one target for a whole list | an activity that is never seen passes each tap on |
| typing into a widget | no | the sheet opens in the app, with the keyboard up |

## Alternatives rejected
- **Jetpack Glance** — Kotlin and Compose for the same Android parts underneath; it offers no scrolling sideways either.
- **Remote Compose**, Android's new way to draw widgets — still an alpha library in December 2026, and it needs a
  recent Android.
- **The app does all the sending** — it cannot run in the background, so a tick would wait until it is next opened.

## Consequences
+ A tick shows and is saved without opening the app.
− What changes on the PC or through an agent shows after 15 to 30 minutes, later when the phone is saving battery.
− A very quick flick over Habits or Quick add can still turn the home screen's page.
− A swipe exactly from bottom left to top right, or back, does not change the card of Quick add: it runs across the stack.
− A new rule for lists or streaks has to be written twice. The examples fail if one is forgotten.
