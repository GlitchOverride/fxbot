-- The provider and model that check, for every bot. No row means each bot's own.
create table model (id int primary key default 1 check (id = 1), provider text not null, model text not null);

-- The owner's policy. No row means Guard's default.
create table policy (id int primary key default 1 check (id = 1), text text not null, at timestamptz not null default now());

-- Each check that wasn't allowed, kept 30 days: what was checked, what Guard decided and what decided it, and whether it
-- was only watched.
create table checks (
  id serial primary key,
  bot text not null,
  session text not null default '',
  turn text not null default '',
  kind text not null check (kind in ('message', 'call', 'result')),
  target text not null,                        -- the tool, or the place
  verdict text not null,                       -- held, quiet, asked, blocked, warned, withheld, dropped, or unchecked
  decided text not null check (decided in ('floor', 'taint', 'cap', 'blocks', 'strikes', 'model', 'limit', 'failed')),
  watched boolean not null default false,
  reason text not null default '',
  quote text not null default '',
  person text not null default '',
  ms int not null default 0,
  at timestamptz not null default now()
);
create index checks_at on checks (at desc);

-- Each person's held messages in the last day, and when they're quiet until. `told`: they've heard they're quiet.
create table strikes (
  person text primary key,                     -- <gateway>:<account>
  held timestamptz[] not null default '{}',
  quiet_until timestamptz,
  told boolean not null default false
);
