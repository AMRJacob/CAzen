-- When a photograph was taken, and by whom (Jacob, 12/1: hover a photo anywhere to see it).
-- One row per stored photo file. Written from the phone that keeps the photo (through the outbox,
-- so it waits for signal like the photo). Copies made from it (onto an observation) carry the
-- original's time and person. Additive: one new table; nothing else changes.
create table if not exists photo_info (
  id uuid primary key,
  project_id uuid not null references projects(id) on delete cascade,
  path text not null unique,
  taken_at timestamptz,
  kept_at timestamptz not null default now(),
  taken_by uuid references auth.users(id) on delete set null default auth.uid(),
  by_name text
);
create index if not exists photo_info_project_idx on photo_info (project_id);
alter table photo_info enable row level security;
create policy photo_info_read on photo_info for select using (public.is_member(project_id));
create policy photo_info_add on photo_info for insert with check (public.is_member(project_id));
create policy photo_info_change on photo_info for update using (public.is_member(project_id)) with check (public.is_member(project_id));
notify pgrst, 'reload schema';
