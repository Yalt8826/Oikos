create table user (
    id            integer primary key check (id = 1),  -- one person uses this
    name          text not null,
    password_hash text not null,
    changed_at    text not null
) strict;

-- One row per signed-in phone or browser. Only a hash of its token is kept.
create table login (
    token_hash   text primary key,
    device       text not null,
    created_at   text not null,
    last_used_at text not null
) strict, without rowid;

-- Tries that were wrong, or not finished being checked. Cleared by a right one.
create table login_try (
    at     text not null,
    source text not null
) strict;

create index login_try_by_time on login_try (at);
