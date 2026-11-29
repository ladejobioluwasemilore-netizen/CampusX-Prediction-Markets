-- Run in the EXISTING CampusX account project's SQL Editor after campusx-setup.sql.
-- Safe to rerun. Never creates an unrelated account service or trusts browser roles.
begin;

grant usage on schema public to authenticated;
grant select on public.profiles, public.user_roles to authenticated;
grant all on public.profiles, public.user_roles, public.admin_access_assignments to service_role;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;

drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin on public.profiles
for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists user_roles_select_own_or_admin on public.user_roles;
create policy user_roles_select_own_or_admin on public.user_roles
for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Accounts created before the original trigger was installed can lack profiles.
insert into public.profiles (id, email, full_name)
select id, lower(email), coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(email, ''), '@', 1))
from auth.users
on conflict (id) do nothing;

insert into public.user_roles (user_id, role)
select id, 'trader' from auth.users
on conflict do nothing;

-- The owner's existing assignments are authoritative; email must be confirmed.
insert into public.admin_access_assignments (email, admin_user_id, role_label) values
  ('digimide1@gmail.com', 'Digimide00', 'Senior Back-end Developer')
on conflict do nothing;

insert into public.user_roles (user_id, role)
select u.id, 'admin'
from auth.users u
join public.admin_access_assignments a on lower(trim(a.email)) = lower(trim(u.email))
where u.email_confirmed_at is not null
on conflict do nothing;

update public.profiles p
set admin_user_id = a.admin_user_id
from auth.users u
join public.admin_access_assignments a on lower(trim(a.email)) = lower(trim(u.email))
where p.id = u.id and u.email_confirmed_at is not null
and p.admin_user_id is distinct from a.admin_user_id;

commit;

-- Each approved email should show a registered/confirmed/active admin account.
select a.email, a.admin_user_id, u.id is not null as registered,
       u.email_confirmed_at is not null as email_confirmed, p.status,
       exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'admin') as has_admin_role
from public.admin_access_assignments a
left join auth.users u on lower(trim(a.email)) = lower(trim(u.email))
left join public.profiles p on p.id = u.id
order by a.email;