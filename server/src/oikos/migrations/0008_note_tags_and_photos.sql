-- Both stay null on a note without any, like on those written before.
alter table note add column tags text;  -- a JSON list of words
alter table note add column photo integer check (photo = 1);  -- 1: photos/notes/<id>.jpg
