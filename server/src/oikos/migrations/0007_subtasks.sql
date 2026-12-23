-- The steps of a task. Their ticks stay, also when the task repeats: they track the work, not the day.
create table subtask (
    id          text primary key,
    task_id     text not null references task (id),
    name        text not null check (length(name) between 1 and 200),
    position    integer not null,  -- the order they were written in
    done_on     text,              -- the day it was ticked; null while it is open
    actor       text not null,
    created_at  text not null,
    deleted_at  text
) strict;

create index subtask_by_task on subtask (task_id);

-- Which step a session or a note was for. Null: for the task as a whole.
alter table session add column subtask_id text references subtask (id);
alter table task_note add column subtask_id text references subtask (id);
