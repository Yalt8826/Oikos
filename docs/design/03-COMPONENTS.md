# 03 — Components (state matrices first)

## Domain states (global)
| State | When | Drawn as | Words | Way forward |
|---|---|---|---|---|
| QUEUED | written offline, awaiting sync | blind half down | "will sync when online" | none needed |
| STUCK | the server refused it | blind hanging loose | "This tick didn't save" | Retry; after a second refusal, Discard too |
| PENDING | with an agent | `agent` dashes | "Hygeia is estimating" | none needed |
| LATE | pending for over 2 hours | `agent` dashes | "Hygeia hasn't answered for 2 hours" | Ask again, or Type it in |
| CARRIED | one-time, due before today | meta text only | "From yesterday" | none needed |

No connection at all: the line under the title on every screen says "No connection since 18:10,
2 things waiting". State is never colour alone, and never red.

## TaskRow
The tick is a 26×34 window in a 44×48 target.
| State | Window | Text |
|---|---|---|
| open | `frame` outline, dark | title `text`, meta `text-quiet` |
| done | filled `light` with mullions | unchanged — no strikethrough, no dimming |
| queued | blind half down | meta ends "will sync when online" |
| stuck | blind hanging loose | meta "This tick didn't save", Retry at the right |
| lights a habit | per its own state | meta names it: "Every day. Lights Reading" |
| agent-updated | per its own state | the agent's phrase in `agent`: "Noesis added Q7, Q11" |

## SessionStrip (Today, only while a session runs)
A `light` strip that runs off the right edge: title, subtask count, timer, 48px Stop. Tap the title
for Task detail. With no session running the strip is absent and the rows move up.

## Building (one per habit; see 01 §Building kit)
Roof, cornice (months on Habits only), windows, ground floor. The whole ground floor is the button.
| State | Ground floor on Habits | Today's window |
|---|---|---|
| to do | outlined sign "Tick today" | white outline, dark |
| done | filled sign "Done today" (tap again to undo) | white outline, lit |
| queued | filled sign with blind, "Will sync" | white outline, blind half down |

A habit lit by a task has one tick, shown in both places: "Tick today" here ticks the task, and
ticking the task lights the window. On PC the ground floor says so ("Same tick as Read 30 pages").

Order on the street is creation order. On Today the first two buildings show; more scroll sideways.

## Diner (Food)
Kcal on the roof sign, protein on the fascia, one pane per meal. Counted = lit pane; pending = mint
dashes; queued = blind. Pending and late meals never count towards the totals; typed-in ones do. Dish silhouettes come from a
fixed set (bowl, plate, glass and toast); unknown meals use the bowl. More than four meals: the pane
row scrolls, newest at the right.

## NoteRow
The newest note stands in the lamplight on `light`. Older notes are plain rows: text, then author and
time. Agent names in `agent`, yours in `text`.

## Kiosk (the only nav control; replaces the Seal's look, keeps its behaviour)
A round lit window, 64px, bottom center, in a 6px `ground` ring. Its icon says what a tap does; on
Habits a small tag above it names the habit. Smaller, rounder and quicker to hold since 2026-12-23,
after Yashas's first use; the mockups still show the earlier 168×90 counter with an awning.
| State | Deltas |
|---|---|
| idle | `light`, icon in `ink`: plus to add, tick on Habits |
| holding | fills with `awning` from below; the hold counts at 200ms |
| nothing left to tick | `sky-low`, tick in `light`, no tag; holding still works |
| open (held) | awning spans the full width, `panel` sheet below, screen behind dimmed 74%: a "Capture anything" field first (saves to Notes), then the places |
| hidden | Login; Task detail with a session running (the Stop bar takes its place) |

Tap: Today = Capture · Notes = New note · Food = Log meal · Habits = Tick ‹next open habit›, or
"All lit" (disabled) when none are left · Task detail = Start.
Food changes to Photo only if the photo test passes (PLAN §Phase 4).
Close any sheet by picking, tapping outside, or system back.

## Sheets
All share the striped awning on top, a `panel` body, one filled main button and a plain Close.
| Sheet | Opens from | Contents |
|---|---|---|
| Capture | Kiosk on Today; `N` on PC | text, then Note, Meal or Task files it; "Add a photo" makes it a meal. Task goes on to New task |
| Switcher | holding the Kiosk | "Capture anything" field, four places with one line of status each, Sign out |
| Log a meal | Kiosk on Food | what you ate, optional photo, Log meal |
| New task | Capture → Task; "Add for tomorrow" | name; When: Today, Tomorrow, Pick a date; Repeats: Never, Every day, Some days |
| Edit task | Edit on Task detail | name; Repeats, with weekday buttons for Some days; Lights a habit; Save and Delete. One-time tasks show When as well |
| Log a past session | "Log one" on Task detail | When, How long (steps of 5 min), Note |
| New habit | "Build a new habit" | name, times a week 1–7, I tick it / A task does; the building it will get stands on the awning |

Notes, meals and habits are changed the same way: tap the row or the building's name and its sheet
opens filled in, with Delete at the bottom left. Delete acts at once and shows "Deleted. Undo" for
8 seconds; nothing asks "are you sure?".

Choices are 46px buttons: chosen = filled `light` with `ink` text, others = `frame` outline.

## Loading, empty, error
loading: nothing (<300ms) · empty: one `text-quiet` sentence ("No meals yet today") with an unlit
scene · error: one plain sentence beside what failed, with a Retry text button. Never a modal.
