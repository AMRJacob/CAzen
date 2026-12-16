-- The people in a firm, by name and email only, for anyone in that firm (Jacob, 12/16: adding
-- someone to a project from the Overview is a drop-down of the site's existing members, for now).
-- Read-only and additive: one function, no table or row changes. firm_people stays admin-only
-- (it also carries firm roles and sign-in dates).
create or replace function public.firm_people_to_pick(p_firm uuid)
returns table (user_id uuid, email text, full_name text)
language sql
stable
security definer
set search_path = public, auth
as $$
  select fm.user_id, u.email::text,
         coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name')::text
  from firm_members fm
  join auth.users u on u.id = fm.user_id
  where fm.firm_id = p_firm
    and public.is_firm_member(p_firm)
  order by lower(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', u.email))
$$;
revoke all on function public.firm_people_to_pick(uuid) from public, anon;
grant execute on function public.firm_people_to_pick(uuid) to authenticated;
