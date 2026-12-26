-- What is to be eaten on some day. Once it is, it becomes a meal with the same id, and this row is deleted.
create table planned_meal (
    id          text primary key,
    day         text not null,   -- the app's day, which ends at 04:00
    at          text,            -- '13:00'; null: only the day is known
    text        text not null check (length(text) between 1 and 1000),
    actor       text not null,
    created_at  text not null,
    deleted_at  text
) strict;
