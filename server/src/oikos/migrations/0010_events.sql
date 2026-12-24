-- What takes place at a time, whether anything is done about it or not. Its days and hours are those
-- on the wall, not moments: a lecture at 10:00 stays at 10:00.
create table event (
    id          text primary key,
    title       text not null check (length(title) between 1 and 200),
    day         text not null,   -- repeating: the first day it can fall on
    last_day    text not null,   -- the same day, unless it lasts for several whole ones
    starts_at   text,            -- '10:00'; null: the whole day
    ends_at     text,            -- before starts_at: the next morning
    repeat_days text,            -- weekdays as digits, Monday 0, like a task's; null: once
    until       text,            -- the last day it can fall on; null: it goes on
    place       text not null check (length(place) <= 100),
    label       text not null check (length(label) <= 30),  -- 'College'
    actor       text not null,
    created_at  text not null,
    deleted_at  text,
    check ((starts_at is null) = (ends_at is null)),
    check (last_day >= day),
    check (last_day = day or (starts_at is null and repeat_days is null)),
    check (until is null or repeat_days is not null)
) strict;
