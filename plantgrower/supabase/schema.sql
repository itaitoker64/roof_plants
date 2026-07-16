-- PlantGrower schema — matches build spec §14
-- Run via Supabase SQL editor or `supabase db push`

create extension if not exists "pgcrypto";

-- ============================================================
-- profiles
-- ============================================================
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  locale text default 'en' check (locale in ('en','he')),
  experience_level text check (experience_level in ('beginner','intermediate','experienced')),
  goals text[] default '{}',
  created_at timestamptz default now()
);

alter table profiles enable row level security;
create policy "profiles_owner_rw" on profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

-- ============================================================
-- species (shared reference data — readable by any authenticated
-- user, writable only by the service role / Edge Functions)
-- ============================================================
create table species (
  id uuid primary key default gen_random_uuid(),
  scientific_name text unique not null,
  common_name_en text,
  common_name_he text,
  created_at timestamptz default now()
);

alter table species enable row level security;
create policy "species_read_all" on species
  for select using (auth.role() = 'authenticated');
-- no insert/update/delete policy for authenticated users ->
-- only the service role (bypasses RLS) can write, i.e. Edge Functions.

-- ============================================================
-- care_guides (shared, keyed by species + language, cached)
-- ============================================================
create table care_guides (
  id uuid primary key default gen_random_uuid(),
  species_id uuid not null references species(id) on delete cascade,
  language text not null check (language in ('en','he')),
  data jsonb not null, -- schema in §12.1
  created_at timestamptz default now(),
  unique (species_id, language)
);

alter table care_guides enable row level security;
create policy "care_guides_read_all" on care_guides
  for select using (auth.role() = 'authenticated');

-- ============================================================
-- plants (user-owned)
-- ============================================================
create table plants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  species_id uuid references species(id),
  nickname text,
  photo_url text,
  health_status text not null default 'thriving'
    check (health_status in ('thriving','needs_care','dying')),
  location text,
  acquired_at date,
  watering_interval_days int,
  last_watered_at timestamptz,
  next_water_at timestamptz,
  created_at timestamptz default now()
);

alter table plants enable row level security;
create policy "plants_owner_rw" on plants
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================
-- identifications (user-owned, written by identify-plant fn)
-- ============================================================
create table identifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  photo_url text,
  result jsonb, -- §8.3
  chosen_species_id uuid references species(id),
  confidence numeric,
  created_at timestamptz default now()
);

alter table identifications enable row level security;
create policy "identifications_owner_rw" on identifications
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================
-- diagnoses (user-owned, written by diagnose-plant fn)
-- ============================================================
create table diagnoses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plant_id uuid references plants(id) on delete cascade,
  photo_url text,
  result jsonb, -- §9.3
  status_result text check (status_result in ('thriving','needs_care','dying')),
  created_at timestamptz default now()
);

alter table diagnoses enable row level security;
create policy "diagnoses_owner_rw" on diagnoses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================
-- journal_entries (user-owned)
-- ============================================================
create table journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plant_id uuid not null references plants(id) on delete cascade,
  type text not null check (type in ('note','photo','watered','fertilized','diagnosis')),
  note text,
  photo_url text,
  created_at timestamptz default now()
);

alter table journal_entries enable row level security;
create policy "journal_entries_owner_rw" on journal_entries
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================
-- reminders (user-owned)
-- ============================================================
create table reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plant_id uuid not null references plants(id) on delete cascade,
  type text not null check (type in ('water','fertilize')),
  interval_days int not null,
  next_due_at timestamptz,
  enabled boolean default true
);

alter table reminders enable row level security;
create policy "reminders_owner_rw" on reminders
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================
-- subscriptions (mirror of RevenueCat — written by webhook via
-- service role only; user can read their own row)
-- ============================================================
create table subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  entitlement text default 'premium',
  status text check (status in ('trial','active','expired','cancelled')),
  current_period_end timestamptz,
  updated_at timestamptz default now()
);

alter table subscriptions enable row level security;
create policy "subscriptions_owner_read" on subscriptions
  for select using (user_id = auth.uid());
-- no insert/update policy for regular users -> only service role
-- (revenuecat-webhook Edge Function) can write.

-- ============================================================
-- usage_log (user-owned, insert-only from Edge Functions;
-- user can read their own log for transparency)
-- ============================================================
create table usage_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('identify','diagnose','care_guide')),
  created_at timestamptz default now()
);

alter table usage_log enable row level security;
create policy "usage_log_owner_read" on usage_log
  for select using (user_id = auth.uid());

-- ============================================================
-- Storage: private bucket for plant photos, per-user access
-- ============================================================
insert into storage.buckets (id, name, public)
values ('plant-photos', 'plant-photos', false)
on conflict (id) do nothing;

-- Path convention: plant-photos/{user_id}/{uuid}.jpg
create policy "plant_photos_owner_rw" on storage.objects
  for all using (
    bucket_id = 'plant-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  ) with check (
    bucket_id = 'plant-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================
-- NOTE on account deletion (flagged in spec review):
-- Deleting the auth.users row cascades through all user-owned
-- tables above via `on delete cascade`. It does NOT delete the
-- user's Storage objects — write a `delete-account` Edge Function
-- that (a) lists + deletes storage.objects under {user_id}/ using
-- the service role, then (b) calls auth.admin.deleteUser(). Do not
-- rely on the client to do this; it must run server-side.
-- ============================================================
