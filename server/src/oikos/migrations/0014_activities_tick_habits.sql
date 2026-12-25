-- The habit an activity counts for, if any: it is ticked on the day the activity was done.
alter table activity add column habit_id text references habit (id);
