-- What was done for its own sake, written down afterwards: a film, a game, the gym. Its day and hours are
-- those on the wall, like an event's.
create table activity (
    id          text primary key,
    kind        text not null check (kind in ('watched', 'played', 'trained', 'other')),
    title       text not null check (length(title) between 1 and 200),
    day         text not null,   -- the one it began on
    starts_at   text,            -- '20:00'; null: only the day is known
    ends_at     text,            -- before starts_at: the next morning
    place       text not null check (length(place) <= 100),
    actor       text not null,
    created_at  text not null,
    deleted_at  text,
    check ((starts_at is null) = (ends_at is null))
) strict;
