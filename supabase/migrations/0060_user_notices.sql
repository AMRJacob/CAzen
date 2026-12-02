-- A message for one person, shown in the app until they act on it or put it away (12/2: telling
-- Caroline her lost Devil's Den punch items can be recovered from their photos). Additive.
create table if not exists public.user_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  kind text not null,
  message text not null,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
alter table public.user_notices enable row level security;
create policy own_read on public.user_notices for select using (user_id = auth.uid());
create policy own_done on public.user_notices for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create index if not exists user_notices_user on public.user_notices (user_id) where done_at is null;
