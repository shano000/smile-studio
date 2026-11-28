-- WAYS store data: one table holds every collection (settings, services, products,
-- bookings, orders, tickets) as JSON documents. Only the server (service-role key) reads/writes it.
create table if not exists public.ways_records (
  collection text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

create index if not exists ways_records_collection_updated_idx
  on public.ways_records (collection, updated_at desc);

-- Lock the table down: no access for anonymous or signed-in browser clients.
alter table public.ways_records enable row level security;
revoke all on public.ways_records from anon, authenticated;
