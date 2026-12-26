-- Sonic OS generic document store.
-- Apply this in the Supabase SQL editor after creating a project.
-- No per-tool tables: every saved artifact is a JSON blob with a type field.

create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.settings (
  user_id uuid primary key references public.users (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb check (octet_length(payload::text) <= 2097152),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  type text not null,
  local_id text not null,
  payload jsonb not null default '{}'::jsonb check (octet_length(payload::text) <= 2097152),
  updated_at timestamptz not null default now(),
  device_id text,
  unique (user_id, type, local_id)
);

-- Future audio blobs live in object storage; the DB stores pointers only.
create table if not exists public.audio_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  storage_bucket text not null default 'sonic-audio',
  storage_path text not null,
  content_type text,
  byte_size bigint,
  created_at timestamptz not null default now(),
  unique (user_id, storage_path)
);

create index if not exists projects_user_updated_idx
  on public.projects (user_id, updated_at desc);

alter table public.users enable row level security;
alter table public.settings enable row level security;
alter table public.projects enable row level security;
alter table public.audio_assets enable row level security;

create policy "users_select_own" on public.users
  for select using (id = auth.uid());

create policy "users_insert_own" on public.users
  for insert with check (id = auth.uid());

create policy "users_update_own" on public.users
  for update using (id = auth.uid()) with check (id = auth.uid());

create policy "settings_own_row" on public.settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "projects_own_row" on public.projects
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "audio_assets_own_row" on public.audio_assets
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Storage bucket for future audio blobs (pointers only in audio_assets).
insert into storage.buckets (id, name, public)
values ('sonic-audio', 'sonic-audio', false)
on conflict (id) do nothing;

create policy "audio_objects_own" on storage.objects
  for all using (
    bucket_id = 'sonic-audio' and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'sonic-audio' and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Keep public.users in sync with auth.users.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email, updated_at = now();
  insert into public.settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Realtime publication so later features (including band sync) can share this layer.
alter publication supabase_realtime add table public.projects;
alter publication supabase_realtime add table public.settings;
