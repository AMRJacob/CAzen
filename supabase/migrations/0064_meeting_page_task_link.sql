-- A meeting page can be for one of archMGMT's milestones or tasks (Jacob, 12/4/2026: archMGMT's
-- Meeting Notes is this app's meeting-notes book in a frame; src/lib/embed.ts). The link is set from
-- the book when it is shown inside archMGMT, and read by archMGMT's Overview and Schedule to find
-- a milestone's notes. Nothing in CAzen itself reads it.
--
-- Applied 12/4/2026. The four notes archMGMT had in its own meeting_notes table were copied in as
-- meeting pages at the same time (same ids); meeting_notes is left as it was.
alter table public.site_visits add column if not exists task_id uuid references public.tasks(id) on delete set null;
create index if not exists site_visits_task_idx on public.site_visits (task_id) where task_id is not null;
notify pgrst, 'reload schema';
