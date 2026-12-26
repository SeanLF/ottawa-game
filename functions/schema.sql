create table if not exists notes (
  id text primary key, at integer not null, state text not null default 'new',
  text text not null, name text not null, place text not null, city text not null, month integer not null, hour real not null, x real not null, y real not null, link text not null, details text not null
);
create index if not exists notes_at on notes (at);
