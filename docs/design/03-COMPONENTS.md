# 03 — Components (state matrices first)

They live in `client/src/parts/`.

## Domain states (global)
| State | When | Drawn as | Words | Way forward |
|---|---|---|---|---|
| QUEUED | written offline, awaiting sync | the same mark in dashes | "will sync when online" | none needed |
| STUCK | the server refused it | `problem` outline, exclamation mark | "This tick didn't save" | Retry; after a second refusal, Discard too |
| PENDING | with an agent | dashed tag in the page's colour | "Estimating", "Hygeia is estimating 1" | none needed |
| LATE | pending for over 2 hours | dashed tag | "Hygeia hasn't answered for 2 hours" | Ask again, or Type it in |
| CARRIED | one-time, due before today | words only | "From yesterday" | none needed |

No connection at all: a line above the title on every screen says "No connection since 18:10, 2 things
waiting". It has its own space, so the page never moves when the connection comes or goes. State is never colour alone.

What an agent wrote carries its name in semibold ivory: "Added by **Noesis**".

## Header and band
The title at the left, a short note at the right in the typewriter face (the date, `1 of 3 today`),
a 2.5px ivory line, the Greek key. Scrolled away, a 52px bar keeps title and note.

## Section
On home: icon and heading in the page's colour, a quiet note at the right ("2 to go"), then a card.

## Tally (home)
One tile for each page: `1/4 tasks`, `1/3 habits`, `1,650 kcal` and `4 notes`. The number wears
the page's colour, so the tally is also the key to the colours. A tap opens that page.

## TaskRow
The tick is a 24px box in a 38×48 target that reaches the edge of the card.
| State | Box | Text |
|---|---|---|
| open | `frame` outline | name `text`, line `text-quiet` |
| done | filled gold, black tick | name `text-quiet`, no strikethrough |
| queued | gold dashes, gold tick | line ends "Ticked, will sync when online" |
| stuck | `problem` outline, exclamation mark | "This tick didn't save" in `problem`, Retry at the right |
| counts for a habit | per its own state | line names it: "Every day. Counts for Reading" |
| session running | per its own state | the timer at the right, in gold |
| timed today | per its own state | line ends "55 min today" |
| coming (tomorrow, later) | `edge` outline, cannot be ticked | per its repeat |

## HabitCard
Laurel, name, streak; the tick at the right; then the squares (01 §Habit squares). Tapping the name
opens Edit habit on Habits, and Habits itself from home.
| State | At the right | Today's square |
|---|---|---|
| to do | outlined button "Tick" | ring, empty |
| done | stamp "TICKED TODAY" (tap again to undo) | ring, filled |
| queued | dashed stamp "WILL SYNC" | ring, half as strong |
| stuck | outlined button "Retry" | `problem` ring |

A habit that follows a task has one tick, shown in both places. Order is creation order.

## Task page and session page
Under a task's title: the tick ("Mark done", "Done today") and how the task repeats. Then two 48px
tabs, Sessions and Notes, each with its count, the current one underlined in gold.

A **session row**: the day and time it was started ("Today, 16:40"), when it ended, how long, its note. The one that runs now comes first: "Running
now" and its digits in gold, and it leads to its page. The others open Edit session. A **note row**:
the text, then when, or "Yesterday, 10:30. Session of 55 min". If the timer runs on another task, a line above
the list says so: "The timer is on Read 30 pages. A new session here stops it there."

The **session page**: 76px digits in gold, "Started 16:40, 1 h 37 min today" (the total from the
second session on), Note for this session, and the Stop bar, 60px, full width, "Stop and save". The
note saves itself a second after the last letter. Discard at the top right is for a session started by
mistake; it can be undone like every delete.

## Quote
Centered under the band on Today: the title face at 19px, who said it in the typewriter face. Around
it a 1.5px frame in the four colours, gold to blue from left to right like the band. It is text to
read, not something to tap.

## Action button (the only navigation on the phone)
60px, bottom center, in the page's colour (ivory on home), a black line icon that says what a tap
does. Its shadow is in its own colour, since a dark one cannot be seen on black; a second, dark one
keeps it clear of rows scrolling under it. A small tag above it
says what the icon cannot: the next habit, "New session", "New note", or the digits of the running one.
| State | Deltas |
|---|---|
| idle | plus on Today and Tasks, tick on Habits, cup on Food, pencil on Notes; on a task play for Sessions, pencil for Notes |
| holding | 95% size, an ivory ring runs round it; the hold counts at 200ms |
| nothing left to tick | outline and icon in olive on black, no tag; holding still works |
| hidden | Login; the session page (the Stop bar takes its place) |

Tap: Today = Capture · Notes = New note · Food = Log meal · Habits = Tick ‹next open habit› · Task
page = New subtasks, New session or New note, by tab. Settings = Add a quote.
Food changes to Photo only if the photo test passes (PLAN §Phase 4).

## Sheets
Black, an ivory line on top, the band in the colour of what is being changed, a title in the same
colour, one filled main button and a plain Close. Close by picking, tapping outside, or system back.
| Sheet | Opens from | Contents |
|---|---|---|
| Capture | the action button on Today; `N` on PC | text and an optional photo, then Task, Meal or Note files it. Task goes on to New task with the text filled in, and is off with a photo. Meal needs a few words, Note takes a photo alone |
| Switch screens | holding the action button | "Capture anything", which opens Capture; the places with icon, colour and one line of status |
| Log a meal | the action button on Food | what you ate, optional photo (taken or chosen), Log meal |
| Edit meal | a meal on Food | the words, the photo, kcal, protein and carbs, what the estimate assumed. Other words are estimated anew; typed numbers stay |
| Note | the action button on Notes; a note there | the text, a photo, tags: a field for a new one, then those in use, the chosen ones filled. A photo opens over the whole screen; a tap there brings it closer |
| New task | Capture → Task; "Add for tomorrow" | What needs doing?; When: Today, Tomorrow, Pick a date; Repeats: Never, Every day, Some days |
| Edit task | Edit on the task page | the same, plus Counts for a habit; Save and Delete. When only for one-time tasks |
| New subtasks | the action button on Subtasks | one on each line, Add 3 subtasks |
| Edit subtask | Edit on a subtask's page | the name; Save and Delete |
| Edit session | a session on the task page | minutes, which subtask it was for, note; for a timer that was left running |
| Edit note | a note on the task page | the text, which subtask it is for |
| Quote | Settings; "Add your first quote" on Today | the quote, who said it (can stay empty) |
| New habit | "New habit" | name, times a week 1–7, I tick it / A task does |

Notes, meals and habits are changed the same way: tap the name and its sheet opens filled in, with
Delete at the bottom left. Delete acts at once and shows "Deleted. Undo" for 8 seconds; nothing asks
"are you sure?".

Choices are 46px buttons: chosen = filled with the sheet's colour, others = `frame` outline.

A list that may be long, like the steps in "For", opens from its field: black, framed in the page's colour,
as wide as the field, rows of 50px with a `rule` line between them. The chosen row is filled and ticked, a step
has its ↳, one that is done is `text-quiet`. It opens below the field where there is room, otherwise above, and
scrolls after about six rows. Esc, the back button and a tap beside it close the list and nothing else.

## Phone widgets
They live in `client/android/`. Black, a 1px `edge` outline, the corners Android gives its own widgets, the app's
faces and tick boxes. A tick shows at once. Dashed and red mean the same as in the app.
| Widget | Made for | Shows | A tap |
|---|---|---|---|
| Today | 4 × 3 cells | the weekday, "3 of 8", the band, today's tasks as on Today; scrolls up and down | the box ticks; the name opens the task; the plus opens New task; the title opens Today |
| Habits | 4 × 2 | side by side: name, "3 of 4" or "9 days", box, a square for each day of the last weeks. Three fit; from the fourth on they scroll sideways, and a bit of the next one shows. One or two fill the width with more weeks | anywhere on a habit ticks today, another takes it back |
| Quick add | 1 × 1 | a stack that goes round: Task in front, above it the edges of Meal, Note and the next Task | opens New task, or the sheet of the card in front, with the keyboard up. A swipe changes the card and never comes to an end: right or down Task, Meal, Note, Task; left or up the other way round. It stays on the card that was used last |

Pulled narrower than about three cells, Today and Habits become short lists; on Today what is still to do comes first.
Instead of a list there may be one sentence and one button: "Nothing for today" with "2 tasks tomorrow" and Add a
task, "No habits yet" and Add a habit, "Sign in to see your day" and Open OIKOS.
After midnight Today's first row is "It's past midnight" and Start Thursday, which opens the app's sheet for it.

## Loading, empty, error
loading: nothing (<300ms) · empty: one `text-quiet` sentence in the card ("No tasks today. Tap + to
write one.") · error: one plain sentence beside what failed, with a Retry button. Never a modal.
