-- Run this in the Supabase SQL Editor for the project selected for TIFA.
-- Public visitors can read menu_config. Only a user listed in menu_admins can write it.

create table if not exists public.menu_config (
  id text primary key check (id = 'main'),
  menu_data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.menu_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.menu_config enable row level security;
alter table public.menu_admins enable row level security;

revoke all on table public.menu_config from anon, authenticated;
grant select on table public.menu_config to anon, authenticated;
grant insert, update, delete on table public.menu_config to authenticated;

revoke all on table public.menu_admins from anon, authenticated;
grant select on table public.menu_admins to authenticated;

drop policy if exists "Anyone can read the published menu" on public.menu_config;
create policy "Anyone can read the published menu"
  on public.menu_config for select to anon, authenticated
  using (true);

drop policy if exists "Admins can insert the menu" on public.menu_config;
create policy "Admins can insert the menu"
  on public.menu_config for insert to authenticated
  with check (exists (
    select 1 from public.menu_admins
    where user_id = (select auth.uid())
  ));

drop policy if exists "Admins can update the menu" on public.menu_config;
create policy "Admins can update the menu"
  on public.menu_config for update to authenticated
  using (exists (
    select 1 from public.menu_admins
    where user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.menu_admins
    where user_id = (select auth.uid())
  ));

drop policy if exists "Admins can delete the menu" on public.menu_config;
create policy "Admins can delete the menu"
  on public.menu_config for delete to authenticated
  using (exists (
    select 1 from public.menu_admins
    where user_id = (select auth.uid())
  ));

drop policy if exists "Admins can read their own access row" on public.menu_admins;
create policy "Admins can read their own access row"
  on public.menu_admins for select to authenticated
  using (user_id = (select auth.uid()));

-- After creating the manager's Auth user in Supabase, grant access by its UUID:
-- insert into public.menu_admins (user_id) values ('AUTH_USER_UUID');
