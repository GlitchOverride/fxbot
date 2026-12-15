-- How hard the reviewer's model thinks: a level's name, or empty for the model's own default. No row is empty.
create table thinking (id int primary key default 1 check (id = 1), effort text not null);
