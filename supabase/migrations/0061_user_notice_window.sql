-- A recovery notice can name the stretch of time its photos were taken in, so each person is
-- shown their own lost items first rather than everyone's (12/2, Kyle after Caroline). Additive.
alter table public.user_notices add column if not exists since timestamptz, add column if not exists until timestamptz;
