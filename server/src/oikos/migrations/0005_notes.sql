-- The notebook: thoughts that belong to no task, written by you or by an agent when asked to.
create table note (
    id          text primary key,
    text        text not null check (length(text) between 1 and 10000),
    written_at  text not null,   -- by the phone's clock; created_at is when it got here
    actor       text not null,
    created_at  text not null,
    deleted_at  text
) strict;
