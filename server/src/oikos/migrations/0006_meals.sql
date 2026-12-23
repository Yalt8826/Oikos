-- What was eaten. It waits for an estimate until counted_by is set, by an agent or by hand.
create table meal (
    id          text primary key,
    day         text not null,
    eaten_at    text not null,
    text        text not null check (length(text) between 1 and 1000),
    photo       integer not null check (photo in (0, 1)),  -- 1: photos/<id>.jpg, beside the data
    kcal        integer check (kcal between 0 and 20000),
    protein     integer check (protein between 0 and 2000),  -- grams, like the next two
    carbs       integer check (carbs between 0 and 2000),
    fat         integer check (fat between 0 and 2000),
    basis       text not null check (length(basis) <= 500),  -- what the estimate assumed
    counted_by  text,
    asked_at    text not null,  -- two hours after this it is late
    actor       text not null,
    created_at  text not null,
    deleted_at  text,
    check ((kcal is null) = (counted_by is null))
) strict;

create index meal_by_day on meal (day);
