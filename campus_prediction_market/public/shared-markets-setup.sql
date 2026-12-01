-- Run once in the SQL Editor of the EXISTING CampusX account project.
-- Requires campusx-setup.sql (profiles, user_roles and is_admin) already installed.
begin;

-- Dedicated JSON-backed shared markets table (avoids colliding with relational public.markets).
create table if not exists public.shared_markets (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.shared_markets to authenticated;
grant all on public.shared_markets to service_role;
alter table public.shared_markets enable row level security;

drop policy if exists campusx_shared_markets_read on public.shared_markets;
create policy campusx_shared_markets_read on public.shared_markets for select to authenticated
using (exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE'));

drop policy if exists campusx_shared_markets_insert on public.shared_markets;
create policy campusx_shared_markets_insert on public.shared_markets for insert to authenticated
with check (public.is_admin() and exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE'));

drop policy if exists campusx_shared_markets_update on public.shared_markets;
create policy campusx_shared_markets_update on public.shared_markets for update to authenticated
using (public.is_admin() and exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE'))
with check (public.is_admin() and exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE'));

-- Ensure profiles, user_roles and admin_access_assignments grants & policies are intact.
grant usage on schema public to authenticated;
grant select on public.profiles, public.user_roles to authenticated;
revoke update on public.profiles from authenticated;
grant all on public.profiles, public.user_roles, public.admin_access_assignments to service_role;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists campus text;
alter table public.profiles add column if not exists department text;
alter table public.profiles add column if not exists level text;
grant update (full_name, phone, campus, department, level) on public.profiles to authenticated;

drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists user_roles_select_own_or_admin on public.user_roles;
create policy user_roles_select_own_or_admin on public.user_roles
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Ensure all confirmed approved administrator emails hold the 'admin' role in user_roles.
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

-- Per-user synced dashboard state (wallet balance, positions, transactions, challenge entries, orders, alerts).
create table if not exists public.user_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.user_states to authenticated;
grant all on public.user_states to service_role;
alter table public.user_states enable row level security;

drop policy if exists user_states_select_own_or_admin on public.user_states;
create policy user_states_select_own_or_admin on public.user_states
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists user_states_insert_own on public.user_states;
create policy user_states_insert_own on public.user_states
  for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE'));

drop policy if exists user_states_update_own_or_admin on public.user_states;
create policy user_states_update_own_or_admin on public.user_states
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- Cross-device Finance deposit / withdrawal queue reviewed by admins.
create table if not exists public.wallet_requests (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text,
  user_name text,
  type text not null,
  amount numeric not null,
  bank text,
  account text,
  account_name text,
  status text not null default 'Pending',
  reviewed_by text,
  reviewed_at timestamptz,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.wallet_requests to authenticated;
grant all on public.wallet_requests to service_role;
alter table public.wallet_requests enable row level security;

drop policy if exists wallet_requests_select_own_or_admin on public.wallet_requests;
create policy wallet_requests_select_own_or_admin on public.wallet_requests
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists wallet_requests_insert_own on public.wallet_requests;
create policy wallet_requests_insert_own on public.wallet_requests
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'Pending'
    and exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE')
  );

drop policy if exists wallet_requests_update_admin on public.wallet_requests;
create policy wallet_requests_update_admin on public.wallet_requests
  for update to authenticated
  using (public.is_admin() and exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE'))
  with check (public.is_admin() and exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE'));

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shared_markets') then
    alter publication supabase_realtime add table public.shared_markets;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_states') then
    alter publication supabase_realtime add table public.user_states;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'wallet_requests') then
    alter publication supabase_realtime add table public.wallet_requests;
  end if;
end $$;

-- Remove leftover demo balances across existing user_states rows (real-money wallet migration).
update public.user_states
set data = jsonb_set(jsonb_set(coalesce(data, '{}'::jsonb), '{balance}', '0'::jsonb, true), '{walletRealModeMigrated}', 'true'::jsonb, true),
    updated_at = now()
where coalesce((data->>'walletRealModeMigrated')::boolean, false) = false;
commit;
