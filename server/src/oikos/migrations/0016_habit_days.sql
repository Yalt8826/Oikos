-- The weekdays a habit is planned for, as digits in order, Monday 0: '024'. Null: any days. per_week then
-- says how many they are. A habit that follows a task has none: the task has its own.
alter table habit add column repeat_days text;
