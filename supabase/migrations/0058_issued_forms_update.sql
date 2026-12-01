-- Project members may change what the change register says about a document on their project:
-- its number, subject, date, cost and time (Edit, the Cost cell), a PR's or ASI's status, and a
-- PDF added to an entry logged without one. issued_forms was created with read and insert rules
-- only (0006), so every one of those changes was silently refused — the update matched no row the
-- caller could touch, returned no error, and the page reloaded to the old values (Jacob, 12/01:
-- a cost pasted on CAW's PR #01 "just disappears").
-- Additive: one policy; no row changes. Moving an entry to another project is not allowed.
create policy member_update on issued_forms
  for update using (is_member(project_id)) with check (is_member(project_id));
