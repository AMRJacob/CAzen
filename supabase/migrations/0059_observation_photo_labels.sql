-- A caption for each of an observation's photographs (Jacob, 12/1: "the same photo tools that we
-- have in the field documentation for the punch list photos … add caption and markup"), keyed by
-- the photograph's path, as a field-notes page keeps its photo_labels. Markup needs nothing new:
-- it is a pad titled "photo:<path>", as on the documentation photographs.
alter table public.observations add column if not exists photo_labels jsonb not null default '{}'::jsonb;
