-- Minutes before the event starts; null: no reminder, as on all those from before. Whole days count as
-- starting at 09:00 on the first one, so 0 is that morning and 1440 the day before.
alter table event add column remind integer check (remind between 0 and 40320);
