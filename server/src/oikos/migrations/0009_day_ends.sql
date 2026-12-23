-- A day that was ended by hand, between midnight and 04:00. The next one began at that moment.
create table day_end (
    day         text primary key,
    ended_at    text not null,
    actor       text not null,
    created_at  text not null
) strict;
