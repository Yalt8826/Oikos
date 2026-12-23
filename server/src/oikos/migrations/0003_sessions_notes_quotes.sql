-- One stretch of work on a task. The phone sends the times, so a timer started or stopped without a
-- connection keeps them. Only one runs at a time.
create table session (
    id          text primary key,
    task_id     text not null references task (id),
    day         text not null,   -- the day it was started on
    started_at  text not null,
    ended_at    text,            -- null: the timer is running
    note        text not null check (length(note) <= 5000),
    actor       text not null,
    created_at  text not null,
    deleted_at  text
) strict;

create index session_by_task on session (task_id);

-- Notes written on a task outside a session.
create table task_note (
    id          text primary key,
    task_id     text not null references task (id),
    text        text not null check (length(text) between 1 and 5000),
    written_at  text not null,   -- by the phone's clock; created_at is when it got here
    actor       text not null,
    created_at  text not null,
    deleted_at  text
) strict;

create index task_note_by_task on task_note (task_id);

-- One of these is shown on Today each day.
create table quote (
    id          text primary key,
    text        text not null check (length(text) between 1 and 1000),
    author      text not null check (length(author) <= 100),
    day         text not null,   -- the day it was added; its turns begin the day after
    actor       text not null,
    created_at  text not null,
    deleted_at  text
) strict;
