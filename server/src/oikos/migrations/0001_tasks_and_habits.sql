-- Ids are made by whoever creates the row (the phone, an agent), so sending the same new row twice
-- saves it once. Days are 'YYYY-MM-DD' and run 04:00 to 04:00; times are UTC.
-- actor: 'human' or 'agent:<name>', whoever made the row.

create table task (
    id          text primary key,
    subject     text not null check (length(subject) between 1 and 200),
    due         text not null,  -- one-time: the day it is due. repeating: the first day it can fall on
    repeat_days text,           -- null: one-time. otherwise weekdays in order, Monday 0: '0246'
    actor       text not null,
    created_at  text not null,
    deleted_at  text
) strict;

create table task_done (
    task_id     text not null references task (id),
    day         text not null,
    actor       text not null,
    created_at  text not null,
    primary key (task_id, day)
) strict, without rowid;

create table habit (
    id          text primary key,
    name        text not null check (length(name) between 1 and 60),
    per_week    integer not null check (per_week between 1 and 7),
    task_id     text references task (id),  -- the repeating task that lights it, if any
    position    integer not null,           -- order on the street; decides its look, never reused
    actor       text not null,
    created_at  text not null,
    deleted_at  text
) strict;

-- Every lit window. Ticking a task also writes the tick of the habit it lights, so a habit keeps
-- its past when it is later given another task, or none.
create table habit_tick (
    habit_id    text not null references habit (id),
    day         text not null,
    actor       text not null,
    created_at  text not null,
    primary key (habit_id, day)
) strict, without rowid;

-- The row as it was before each write, kept 90 days, so a write can be undone.
create table change (
    id          integer primary key autoincrement,
    action      text not null,  -- the same for all rows written by one request
    at          text not null,
    actor       text not null,
    tbl         text not null,
    key         text not null,  -- the row's primary key, as JSON
    op          text not null check (op in ('insert', 'update', 'delete')),
    before      text,           -- the whole row as JSON; null for an insert
    undone_by   text            -- the action that undid this one
) strict;

create index change_by_row on change (tbl, key, id);
create index change_by_action on change (action);
