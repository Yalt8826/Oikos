-- What each agent signs its requests with. Only a hash is kept. A replaced or revoked key stays
-- listed, so it can be seen when it was last used.
create table agent_key (
    id           integer primary key,
    name         text not null,
    key_hash     text not null unique,
    created_at   text not null,
    last_used_at text,
    revoked_at   text
) strict;

create unique index agent_key_in_use on agent_key (name) where revoked_at is null;
