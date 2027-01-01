-- A birthday is whole days by year. A reminder is a moment: it ends when it starts, and rings then.
alter table event add column kind text not null default 'event'
    check (kind in ('event', 'birthday', 'reminder'));
-- The year someone was born, if it is known. The event's own day may be in any later one.
alter table event add column born integer check (born is null or kind = 'birthday');
-- Anything worth having at hand then, links too.
alter table event add column notes text not null default '' check (length(notes) <= 5000);
