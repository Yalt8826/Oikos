-- The rounds of a pomodoro are one session. Each has a row with its own times, and this is the first of
-- them; null for the first itself, and for a session without rounds. The note is on the first, the
-- subtask on every one.
alter table session add column first_id text references session (id);
create index session_by_first on session (first_id) where first_id is not null;

-- The session a note belongs to, like those of Anagnosis on what was studied in it.
alter table task_note add column session_id text references session (id);
