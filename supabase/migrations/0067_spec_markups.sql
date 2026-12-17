-- Markups on the project manual (Jacob, 12/17): the same tools as on drawings, sketches and
-- photographs (src/components/MarkTools.tsx), drawn on a section's pages.
--
-- Like sheet_markups, a markup belongs to the section, not to the revision it was drawn on, so it
-- survives a re-issue; the revision is kept as where it was drawn. The page is the page of that
-- section, counted from 1. Geometry and style are as on sheet_markups, in fractions of the page.
--
-- Additive only: a new table, nothing existing changes.

create table if not exists spec_markups (
  id           uuid primary key default gen_random_uuid(),
  section_id   uuid not null references spec_sections(id) on delete cascade,
  project_id   uuid not null references projects(id) on delete cascade,
  revision_id  uuid references spec_revisions(id) on delete set null,
  page         integer not null default 1,
  kind         text not null,
  geometry     jsonb not null,
  style        jsonb not null default '{}'::jsonb,
  body         text,
  created_by   uuid references auth.users(id) default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists spec_markups_section_idx on spec_markups (section_id);
create index if not exists spec_markups_project_idx on spec_markups (project_id);

alter table spec_markups enable row level security;
create policy member_read on spec_markups for select using (is_member(project_id));
create policy member_add  on spec_markups for insert with check (is_member(project_id));
create policy member_edit on spec_markups for update using (is_member(project_id)) with check (is_member(project_id));
-- As on drawings since 0040: anyone on the project may remove one; the app warns first when it
-- was drawn by someone else.
create policy member_drop on spec_markups for delete using (is_member(project_id));
