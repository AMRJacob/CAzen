-- Reviewing a pay application, and signing its certificate.
-- Additive: one new column on pay_apps and one new table.

-- What the person reviewing an application decided on it:
-- {"observed": {"<row key>": percent}, "amount": number, "signedPath": "...", "signedBy": "...", "signedOn": "YYYY-MM-DD"}
-- (src/lib/payReview.ts). The contractor's sheet itself is kept in pdf_read.
alter table public.pay_apps add column if not exists review jsonb not null default '{}'::jsonb;

-- Each person's own signature, as a PNG data URL, put on the pay applications they certify.
-- Only the person themself can read or change theirs.
create table if not exists public.user_signatures (
  user_id     uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  image       text not null,
  updated_at  timestamptz not null default now()
);
alter table public.user_signatures enable row level security;
drop policy if exists own_rows on public.user_signatures;
create policy own_rows on public.user_signatures for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.user_signatures to authenticated;

-- Reviews kept beside the PDF's figures (pdf_read.review) while there was no column: copied into
-- it. The copy beside the figures is left as it is, and is no longer read once the column is there.
update public.pay_apps set review = pdf_read->'review'
 where review = '{}'::jsonb and jsonb_typeof(pdf_read->'review') = 'object' and pdf_read->'review' <> '{}'::jsonb;

notify pgrst, 'reload schema';
