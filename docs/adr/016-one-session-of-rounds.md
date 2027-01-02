# ADR-016 — The rounds of a pomodoro are one session, and a note can belong to a session

**Status:** Accepted · **Date:** 2027-01-02 · Changes ADR-007, where each round was a session of its own

## Context
After using it Yashas finds a pomodoro hard to follow: four rounds are four sessions in every list and count, each with a note of its own. One
pomodoro should be one session with several rounds. Anagnosis, where they read and take notes, should then put all that was studied in it
on that one session. Until now it could only write on the task.

## Decision
- **A session has rounds.** Lists, counts, the calendar and the agents have it once, with the time of its rounds added up. The breaks between
  them still count for nothing.
- **Each round keeps a row with its own times.** All but the first name the first one (`first_id`), and that makes them one. Everything that
  depends on the exact times stays as it was: the bells, the lock, catching up after a sleep, saving a round twice, working without a connection.
- **One note and one subtask for all rounds.** The note is kept on the first round and the subtask on every one. Whoever changes them for a later round
  changes them for the session: the server sees to it, and `street/ops.ts` does the same.
- **Discard and Delete take all of it,** and Undo brings all of it back. Discard is there in a break too, as the session goes on.
- **The hours of each round can be corrected** in one sheet, and a round can be left out there.
- **A note can belong to a session** (`session_id`). It stands among the notes of the task, with the number of the session. It follows the session to another
  subtask, and stays with the task if the session is deleted. What Yashas types in a session is not touched by it.
- **In the calendar it is one block,** from the first round to the last, with the time of the work in it.

**Later the same day,** at Yashas' wish: what is written in a session no longer stands in the list of sessions, only under Notes, where it says
"Session 4". The number is worked out from the order they began in, the oldest being 1, so it changes if an earlier one is logged or deleted.
A session has a `kind`, as a pomodoro stopped in its first round looked like any other. Of those from before only the ones with several rounds
are known to be pomodoros.

## Alternatives rejected
- **One row with a list of its rounds** — every rule about times would be written anew in three places, and an app that was not updated yet would
  count the breaks.
- **Anagnosis writes into the note of the session** — that note is saved while it is typed, so one would overwrite the other.
- **A note for each round, and one for all** — which of them a thought belongs to is a question nobody wants to answer in a break.
- **Joining the sessions from before by their times** — a guess, and at the time there was only one pomodoro.

## Consequences
+ One line for an evening of work, which is what it was.
+ An app that was not updated yet still works. It shows the rounds one by one, and what it starts itself stays separate.
− All rounds are for the same subtask. Work on another one is a new session.
− Another device still cannot tell a break from the end: between two rounds it shows the session as over.
