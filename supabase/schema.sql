-- HERCULES · tabla de datos. Pégalo en Supabase → SQL Editor → New query → Run.
create table if not exists public.docs (
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  path       text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, path)
);
alter table public.docs enable row level security;
drop policy if exists "Cada usuario solo ve sus datos" on public.docs;
create policy "Cada usuario solo ve sus datos" on public.docs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Permisos explícitos (necesarios si "Grant API access to new tables automatically" está desactivado)
revoke all on table public.docs from anon;
grant select, insert, update, delete on table public.docs to authenticated;
