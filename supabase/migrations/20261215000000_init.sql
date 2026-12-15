-- Devices: one row per installed app (no accounts, just a random id).
create table if not exists devices (
  id uuid primary key,
  persona jsonb not null default '{}'::jsonb,
  tz text not null default 'Europe/Zurich',
  schedule jsonb not null default '{"morning": 8, "midday": null, "night": null}'::jsonb,
  last_sent jsonb not null default '{}'::jsonb,
  subscription jsonb,
  memory text not null default '',
  user_turns int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Messages written while the app was closed (good morning texts etc.).
create table if not exists inbox (
  id bigserial primary key,
  device_id uuid not null references devices(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now(),
  delivered boolean not null default false
);
create index if not exists inbox_device_idx on inbox (device_id, delivered);

-- Daily usage counter, to keep AI costs under control.
create table if not exists usage (
  device_id text not null,
  day date not null,
  count int not null default 0,
  primary key (device_id, day)
);

-- Small key/value settings, e.g. the push notification keys.
create table if not exists app_config (
  key text primary key,
  value text not null
);

-- Only the server function (service role) may read or write these tables.
alter table devices enable row level security;
alter table inbox enable row level security;
alter table usage enable row level security;
alter table app_config enable row level security;

-- The server function uses the service role; give it access explicitly
-- (new projects may not grant API access to new tables automatically).
grant usage on schema public to service_role;
grant all on table devices, inbox, usage, app_config to service_role;
grant usage, select on sequence inbox_id_seq to service_role;
