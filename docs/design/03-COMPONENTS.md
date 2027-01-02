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

On a day a habit is not planned for, its button is quiet and the line says when it comes: "1 of 3, next on Friday". On Habits the
line also has its set days: "2 of 3, 2 weeks running. Mon, Wed, Fri".

A habit that follows a task has one tick, shown in both places. Order is creation order.

## Task page and session page
Under a task's title: the tick ("Mark done", "Done today") and how the task repeats. Then two 48px
tabs, Sessions and Notes, each with its count, the current one underlined in gold.

A **session row**: an hourglass for a normal session or a tomato for a pomodoro, which session of the task it is ("Session 4", the oldest is 1),
when it was ("Today, 16:40 to 18:35"), the rounds of a pomodoro and how long was worked. Nothing that was written in it: that is under Notes.
The one that runs now comes first, its name and digits in gold, "Running since 16:40", in a break too ("Break 3:50"), and it leads to its page.
The others open Edit session. A **note row**: for one from a session its icon and "Session 4", then the text, then when, or
"Yesterday, 10:30. 55 min". On the page of a step a session has the same number. If the timer runs on another task, a line above
the list says so: "The timer is on Read 30 pages. A new session here stops it there."

The **session page**: 76px digits in gold, "Started 16:40, 1 h 37 min today" (the total from the
second session on), Note for this session, and the Stop bar, 60px, full width, "Stop and save". The
note saves itself a second after the last letter. Discard at the top right is for a session started by
mistake; it can be undone like every delete.
In a pomodoro the digits count down and the line under them says "Round 2 of 4" or "Break, then round 3 of 4". The note
is one for all rounds. "Back to the ships" opens the voyage again.

## The voyage
Fills the screen while a session runs. On the phone it is landscape, always lit, without the system's bars.
The scene is in the middle and on the right, the words stand at the top left on the sky, the buttons at the bottom right.
| Part | What it is |
|---|---|
| Words | the task or step, digits a sixth of the screen high (44 to 104px), one line: "Started 16:40", "Round 2 of 4", "Break, then round 3 of 4", "4 rounds, 1 h 40 min of work" |
| Route | a line with a square for each round: filled = done, the line up to now drawn stronger |
| Buttons | Write a note / Edit note · Break now / Go on, not in the last round · Stop and save, in a break Stop, at home Done |
| Note | a panel at the top, clear of the keyboard, "Note for this session"; saved as it is typed, one for all rounds |

By day the words are black on the bright sky, by night ivory and gold. A tap on the picture leaves only the digits and the route,
another brings the rest back. Back and `Esc` leave it; the timer runs on.
| State | Scene |
|---|---|
| normal session, or a round | the ship under sail with its crew rowing, three smaller ones, islands far away. Land comes closer as a round ends |
| break | ashore: the crew pitches the tent, lights the fire, then eats, plays and dances. Before it is over they pack up |
| home | the same shore, with the house on the hill |

**Bells.** One notification, replaced each time: "Round 1 is done. Break for 5 min, until 11:05", "The break is over. Round
2 of 4", "Home. All 4 rounds are done". Two short buzzes. A tap opens the voyage. While the voyage is in view the phone only buzzes.

## The lock
Stands in front of a closed app, over the whole screen (ADR-014). In gold, the colour of tasks.
| Part | What it is |
|---|---|
| Picture | 390px high: a harbour with the Sirens outside it. A chain rises across its mouth in two seconds, then nothing moves. Under the sky of the hour, like the voyage |
| Words | "Instagram is closed", the digits (60px), a sentence |
| Digits | what is left of the round; in a session without rounds the time worked so far, counting up; after stopping, what is left of the 10 minutes |
| Button | one: "Back to work", which opens the voyage, or "All right" after stopping, which goes home. Back goes home too |

**Android's Settings** say why they are closed, and count to the end of the last round. When an app is open again the lock steps aside by itself.
**On Today** a card says "The lock is off" when Android has taken the permission away, only for someone who chose apps.

## Events
An **event row** has its hours in front in the typewriter face, lilac until it is over, then grey; "All day" when it has
none. Under the name: label, place, how it repeats. A tap opens Edit event.
A **birthday** has a cake in front, and "Birthday. Turns 28" under the name; a **reminder** its one hour with a bell under it, and "Reminder.
Every month". What has notes has the small page of Notes after its name, and a tap opens it to be read.
An **activity row** is the same, with its kind, how long it was and the place under the name: "Watched. 2 h 45 min. PVR". Without
hours the drawing of its kind stands in front: a screen, a die, a dumbbell, a spark for all the rest.
**By the clock** what is planned is an outline, an event in lilac and a task in gold, and what was done is filled: an activity in lilac, a session in gold,
from start to stop. A pomodoro is one block with its breaks in it, and says how long was worked.
A reminder is one line high, with its bell. Without an hour a birthday is an outline with its cake.
**A session on a subtask** has both names, the task's in bold and the subtask's under it; a long name of the task is cut off before that one
is. Under 42 minutes they share one line. In the lists the time says it: "1 h 25 min on Chapter 6", or "1 h 55 min, 25 min of it on Parser".
**A session on a planned task** lies inside its outline, 4px in, and the name is on the session. A task that is done is a grey outline.
A meal is a cup with its kcal at the right, only the cup when something is under it. A planned one is the cup in an orange outline with its
name, also in a narrow column. Things at the same time
share the width. A line shows where now is. The day is drawn from 08:00 to 22:00, and further when something needs it.
**Several days** share these hours, side by side: a week from Monday on a PC, three days on a phone. Above each its weekday and date,
which stay in view and open the day. Between them and the hours is a row for what has none, by name, as in the month on a PC;
a task that repeats every day is left out, since it would be in every column. In a narrow column a meal is only its cup and
a short block only its name.
**Dragging,** with a mouse only: the block follows in steps of 15 minutes and shows its new hour, and where it was it stays at 45%.
Everything that can be moved has the open hand. A task or a planned meal without an hour is taken from the row above the hours, or from the list
beside them; the task becomes an hour long. While something is moved the hours go on until midnight. Letting go beside them, or
Esc, leaves it as it was. "Moved to 27 December, 14:00: Dentist." stands in the line with Undo for 8 seconds.
**In the month** an event is a short lilac line, an activity a filled lilac square beside it, a task a gold square, a habit an
olive one: filled = done. A habit is there on coming days only if it has set days. Meals are not in the month. On a PC they
have names, four to a day and then "2 more".
**Remind me before:** No, 10 min, 1 hour, 1 day; for whole days No, That morning, The day before. New ones start with 10 min,
whole days with No. An agent's own choice, like 90 min, is one more button. Below it stands when: "Rings Saturday at
11:20.", "Rings each time, next Tuesday at 14:00.", "That time has passed, so it will not ring.", or that notifications are off.
**The notification** has the event's name, then "10:00 to 11:00. Hall 2", "Tomorrow, 14:30 to 16:30" or "Tomorrow, until
2 January". For a birthday "Birthday today, turns 28", for a reminder "17:00". One for each event; it goes when the event is over, moved or
deleted, for a reminder a day later.

## Quote
Centered under the band on Today: the title face at 19px, who said it in the typewriter face. Around
it a 1.5px frame in the five colours, lilac to blue from left to right like the band. It is text to
read, not something to tap.

## Action button (the only navigation on the phone)
60px, bottom center, in the page's colour (ivory on home), a black line icon that says what a tap
does. Its shadow is in its own colour, since a dark one cannot be seen on black; a second, dark one
keeps it clear of rows scrolling under it. A small tag above it
says what the icon cannot: the next habit, "New session", "New note", or the digits of the running one, in a break
"Break 3:50". On a running session a tap opens the voyage.
| State | Deltas |
|---|---|
| idle | plus on Today, Calendar and Tasks, tick on Habits, cup on Food, pencil on Notes; on a task play for Sessions, pencil for Notes |
| holding | 95% size, an ivory ring runs round it; the hold counts at 200ms |
| nothing left to tick | outline and icon in olive on black, no tag; holding still works |
| hidden | Login; the voyage; the session page (the Stop bar takes its place) |

Tap: Today = Capture · Calendar = New event, on the day it shows · Notes = New note · Food = Log meal · Habits = Tick ‹next open habit› · Task
page = New subtasks, New session or New note, by tab. Settings = Add a quote.
Food changes to Photo only if the photo test passes (PLAN §Phase 4).

## Sheets
Black, an ivory line on top, the band in the colour of what is being changed, a title in the same
colour, one filled main button and a plain Close. Close by picking, tapping outside, or system back.
| Sheet | Opens from | Contents |
|---|---|---|
| Capture | the action button on Today; `N` on PC | text and an optional photo, then Task, Event, Reminder, Activity, Meal or Note files it, in two rows of three. The first four go on to their own sheet with the text filled in, and are off with a photo. Meal needs a few words, Note takes a photo alone |
| Switch screens | holding the action button | "Capture anything", which opens Capture; the places with icon, colour and one line of status |
| Log a meal | the action button on Food | what you ate, optional photo (taken or chosen), Log meal |
| Plan a meal | "Plan a meal" on Food, or Meal in the calendar's New event | what you will eat; When: Today, Tomorrow, a date; At what time: Any time, At an hour |
| Planned meal | a planned meal, anywhere | the same, and on its day "I have eaten it", which saves other words first |
| Edit meal | a meal on Food | the words, the photo, kcal, protein and carbs, what the estimate assumed. Other words are estimated anew; typed numbers stay |
| Note | the action button on Notes; a note there | the text, a photo, tags: a field for a new one, then those in use, the chosen ones filled. A photo opens over the whole screen; a tap there brings it closer |
| New task | Capture → Task; "Add for tomorrow" | What needs doing?; When: Today, Tomorrow, Pick a date; At what time: Any time, From and to; Repeats: Never, Every day, Some days |
| Edit task | Edit on the task page | the same, plus Counts for a habit; Save and Delete. When only for one-time tasks |
| New event | the action button on Calendar; New event or an empty hour on a PC; Capture → Event | Event, Reminder, Birthday, Task, Activity or Meal, in two rows of three, which keeps the words and the day; What is it?; How long: From and to, Whole days; the day; Repeats: Never, Every day, Some days, Every month, Every year, with Until; Place; Notes and links; Belongs to: one label, new or in use |
| Edit event | an event, anywhere | the same; Save and Delete. For one that repeats, first which days both are for: Only this one, From this one on, All. It opens on the day that was tapped, with Only this one chosen |
| New reminder | New event → Reminder; Capture → Reminder | Remind me to; Day and At; Repeats; when it will ring; Notes and links. Edit reminder is the same, and asks which days as for an event |
| New birthday | New event → Birthday | Whose is it?; Day, Month, and Year, which can stay empty; "Turns 28 on Sunday, 14 March.", or "Next on Sunday, 14 March."; Remind me, That morning chosen; Notes and links. Edit birthday is the same |
| Notes of an event | an event, birthday or reminder that has notes | its name, day and hours, the line from its row, then the notes with their links underlined, in rows of 44px, cut off after 40 letters; Close and Edit |
| New activity | New event → Activity; Capture → Activity | Watched, Played, Trained, Other; What did you watch?; the last four names of that kind, which bring their place along; From and to, or Only the day; the habit it counts for, already chosen for a name that had one or is the habit's own. It has just ended after an hour, unless a day before was open. Below the hours how long it was. One still to come cannot be saved |
| Edit activity | an activity, anywhere | the same; Save and Delete |
| New subtasks | the action button on Subtasks | one on each line, Add 3 subtasks |
| Edit subtask | Edit on a subtask's page | the name; Save and Delete |
| New session | the action button on Sessions; `Space` on PC | Normal or Pomodoro, which adds three steppers: focus, break, rounds; For; one line of what it comes to: "1 h 40 min of work in 1 h 55 min. Home at 13:55." The last choice is kept |
| Past session | "Log a past session" on the task page | the task; Day, From and To; For; Note; Log session. It is the hour that has just ended, or the one before the running timer. Below the hours how long it was: "45 min, late that night", "2 h, until Thursday 24 December", and if there is work in that time already: "From 16:40 to 17:20 you already worked on Thesis. That would count twice." It can be saved all the same. One still to come cannot |
| Edit session | a session on the task page | the same; Save and Delete. A pomodoro has a line for each round, from and to, with a cross to leave it out, and "1 h 40 min in 4 rounds". For a timer that was left running, or a note that needs another word |
| Edit note | a note on the task page | the text, which subtask it is for |
| Quote | Settings; "Add your first quote" on Today | the quote, who said it (can stay empty) |
| New habit | "New habit" | name; How often: Times a week, 1–7, or Set days, which says "3 times a week. Done on another day, it counts too."; I tick it / A task does. With a task there are no set days, since the task has its own |

Notes, meals and habits are changed the same way: tap the name and its sheet opens filled in, with
Delete at the bottom left. Delete acts at once and shows "Deleted. Undo" for 8 seconds; nothing asks
"are you sure?".

Choices are 46px buttons: chosen = filled with the sheet's colour, others = `frame` outline.

A **stepper** sets a number: minus, the number, plus. Focus goes by 5, the others by 1. The number can also be typed, up to
600 min of focus, 120 of break and 20 rounds.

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
| Habits | 4 × 2 | side by side: name, "3 of 4" or "9 days", box, a square for each day of the last weeks. Three fit; from the fourth on they scroll sideways, and a bit of the next one shows. One or two fill the width with more weeks. Set days still to come this week are olive outlines | anywhere on a habit ticks today, another takes it back |
| Quick add | 1 × 1 | a stack that goes round: Task in front, above it the edges of Meal, Note and the next Task | opens New task, or the sheet of the card in front, with the keyboard up. A swipe changes the card and never comes to an end: right or down Task, Meal, Note, Task; left or up the other way round. It stays on the card that was used last |

Pulled narrower than about three cells, Today and Habits become short lists; on Today what is still to do comes first.
Instead of a list there may be one sentence and one button: "Nothing for today" with "2 tasks tomorrow" and Add a
task, "No habits yet" and Add a habit, "Sign in to see your day" and Open OIKOS.
After midnight Today's first row is "It's past midnight" and Start Thursday, which opens the app's sheet for it.

## Loading, empty, error
loading: nothing (<300ms) · empty: one `text-quiet` sentence in the card ("No tasks today. Tap + to
write one.") · error: one plain sentence beside what failed, with a Retry button. Never a modal.
