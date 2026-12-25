-- Days a repeating event is left out on, '2026-12-28 2027-01-01'; null: none. From now on repeat_days can
-- also be 'month' or 'year': on the date of the first day, or on the last one of a month that is too short.
alter table event add column skip text;
