create table if not exists public.dashboard_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.dashboard_admins enable row level security;
revoke all on public.dashboard_admins from anon;
grant select on public.dashboard_admins to authenticated;

drop policy if exists dashboard_admins_read_self on public.dashboard_admins;
create policy dashboard_admins_read_self
  on public.dashboard_admins
  for select
  to authenticated
  using (user_id = auth.uid());

create or replace function public.is_dashboard_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.dashboard_admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_dashboard_admin() from public;
grant execute on function public.is_dashboard_admin() to authenticated;

create table if not exists public.dashboard_state (
  id smallint primary key default 1 check (id = 1),
  master_file_path text,
  payment_file_path text,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.dashboard_state enable row level security;
grant select on public.dashboard_state to anon, authenticated;
grant insert, update on public.dashboard_state to authenticated;

drop policy if exists dashboard_state_public_read on public.dashboard_state;
create policy dashboard_state_public_read
  on public.dashboard_state
  for select
  to anon, authenticated
  using (true);

drop policy if exists dashboard_state_admin_insert on public.dashboard_state;
create policy dashboard_state_admin_insert
  on public.dashboard_state
  for insert
  to authenticated
  with check (public.is_dashboard_admin());

drop policy if exists dashboard_state_admin_update on public.dashboard_state;
create policy dashboard_state_admin_update
  on public.dashboard_state
  for update
  to authenticated
  using (public.is_dashboard_admin())
  with check (public.is_dashboard_admin());

insert into storage.buckets (id, name, public)
values ('dashboard-files', 'dashboard-files', true)
on conflict (id) do update set public = true;

drop policy if exists dashboard_files_public_read on storage.objects;
create policy dashboard_files_public_read
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'dashboard-files');

drop policy if exists dashboard_files_admin_insert on storage.objects;
create policy dashboard_files_admin_insert
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'dashboard-files' and public.is_dashboard_admin());

drop policy if exists dashboard_files_admin_update on storage.objects;
create policy dashboard_files_admin_update
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'dashboard-files' and public.is_dashboard_admin())
  with check (bucket_id = 'dashboard-files' and public.is_dashboard_admin());

drop policy if exists dashboard_files_admin_delete on storage.objects;
create policy dashboard_files_admin_delete
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'dashboard-files' and public.is_dashboard_admin());
