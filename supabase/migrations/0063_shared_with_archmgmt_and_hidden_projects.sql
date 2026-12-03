-- The database is shared with archMGMT from 12/3/2026 (Jacob): one set of projects, people and
-- sign-ins for both apps. What archMGMT added is recorded in ITS repository, and only adds:
--   AMRJacob/archMGMT  supabase/migrations/0031_shared_database_with_cazen.sql
--   AMRJacob/archMGMT  supabase/migrations/0032_touch_triggers_after_copy.sql
-- In short: new tables people, phases, tasks, time_off, meeting_notes, brand_palettes, wishlist,
-- user_activity; new columns on projects (pm_status, pm_id, color, color_scheme, start_date,
-- end_date, notes, presentation, budget, gross_area, building_type, archived_at, updated_at,
-- updated_by, team, export_colors, revit_models); a "private" schema of helpers; and a trigger
-- that stamps projects.updated_at / updated_by on every change. Nothing CAzen had was changed.
-- Both apps list every project a person is on, whichever app it began in.
--
-- This migration: a project can be hidden in either app until it is needed there. It is a mark on
-- the project, the same for everyone, and it is not access: people on the project can still open it.
alter table public.projects add column if not exists hidden_in text[] not null default '{}';
comment on column public.projects.hidden_in is
  'Apps this project is hidden in until it is needed there: ''archmgmt'', ''cazen''. Not access.';
notify pgrst, 'reload schema';
