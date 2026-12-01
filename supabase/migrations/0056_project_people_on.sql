-- Who is on a project, for anyone on it (Jacob, 12/1: people add each other to the projects they
-- are on; only admins remove). Read-only and additive: one function, no table or row changes.
-- firm_people stays admin-only; this shows the members of one project, to its own members.
create or replace function public.project_people_on(p_project uuid)
returns table (user_id uuid, email text, full_name text, role text, last_seen timestamptz)
language sql
stable
security definer
set search_path = public, auth
as $$
  select pm.user_id, u.email::text, coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name')::text,
         pm.role::text, u.last_sign_in_at
  from project_members pm
  join auth.users u on u.id = pm.user_id
  where pm.project_id = p_project
    and public.is_member(p_project)
  order by lower(u.email)
$$;
revoke all on function public.project_people_on(uuid) from public, anon;
grant execute on function public.project_people_on(uuid) to authenticated;
