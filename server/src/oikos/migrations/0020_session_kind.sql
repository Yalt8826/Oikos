-- A pomodoro shows as one, even if only one round was worked. Null is a session that ran until it was stopped. Of those from
-- before only the ones with rounds are known.
alter table session add column kind text check (kind = 'pomodoro');
update session set kind = 'pomodoro'
    where first_id is not null or id in (select first_id from session where first_id is not null);
