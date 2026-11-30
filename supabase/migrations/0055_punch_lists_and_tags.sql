-- Punch lists as notebook pages, and observations that carry a room and free tags (Jacob, 11/30).
-- Additive: two new columns with defaults, and one more allowed kind of page. No row is changed.

-- The room or location an observation was seen in, typed before what was seen ("Room 104").
alter table observations add column if not exists room text;
-- Tags for filtering ("Non-conforming", "Owner item"…), chosen or typed on the observation.
alter table observations add column if not exists tags text[] not null default '{}';
create index if not exists observations_tags on observations using gin (tags);

-- A punch list is a page in the third notebook: a date, a name, and the observations on it.
alter table site_visits drop constraint if exists site_visits_kind_check;
alter table site_visits add constraint site_visits_kind_check check (kind in ('visit', 'meeting', 'punch'));
