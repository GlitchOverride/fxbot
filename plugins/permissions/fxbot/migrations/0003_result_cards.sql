-- A card for what a call brought back, which another plugin, such as Guard, holds until the owner lets the bot read it,
-- and the words in it the card quotes.
alter table asks add column kind text not null default 'call' check (kind in ('call', 'result'));
alter table asks add column quote text not null default '';
