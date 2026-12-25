-- When a task is meant to be done on its day, '17:00' to '18:30'; null: at any time. One from before 04:00
-- is late that night, since the day goes on until then.
alter table task add column starts_at text;
alter table task add column ends_at text;
