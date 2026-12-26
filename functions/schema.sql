create table if not exists notes (
  id text primary key, at integer not null, state text not null default 'new',
  text text not null, name text not null, place text not null, city text not null, month integer not null, hour real not null, x real not null, y real not null, link text not null, details text not null
);
-- A new salt every day and the count of each sender under it: enough to stop one person, useless a day later, when both are deleted.
create table if not exists days (day integer primary key, salt text not null);
create table if not exists senders (day integer not null, who text not null, n integer not null, primary key (day, who));
create index if not exists notes_at on notes (at);
