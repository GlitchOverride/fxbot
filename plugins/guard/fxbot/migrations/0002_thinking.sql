-- How hard Guard's model thinks: a first look's level, and a flag's second look's. Empty is the model's own default.
-- No row means Guard's defaults, low and medium.
create table thinking (id int primary key default 1 check (id = 1), first text not null, second text not null);
