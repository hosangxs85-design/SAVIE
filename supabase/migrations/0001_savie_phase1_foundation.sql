-- ============================================================================
-- SAVIE V1.0 — PHASE 1 FOUNDATION MIGRATION
-- Backend: Supabase (PostgreSQL + Auth + Row Level Security)
-- Note: Strictly scoped for Phase 1. No multi-user sharing tables yet.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Helper trigger for updated_at
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Table: public.profiles
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Table: public.books (Public Catalog + Cover & 3D Metadata Readiness)
-- ----------------------------------------------------------------------------
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) > 0),
  author text not null check (char_length(trim(author)) > 0),
  description text not null default '',
  publisher text not null default '',
  isbn text,
  language text not null default 'vi',
  cover_url text,
  book_type text not null default 'catalog' check (
    book_type in ('catalog', 'ebook', 'audiobook', 'reference', 'personal')
  ),
  -- metadata holds genre, published_year, cover_source ('published'|'user_uploaded'|'illustrated'),
  -- 3D cover faces (front_url, spine_url, back_url, colors), and Phase 2 effects_config.
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_books_title_author on public.books (title, author);
create index if not exists idx_books_book_type on public.books (book_type);
create index if not exists idx_books_language on public.books (language);

drop trigger if exists trg_books_updated_at on public.books;
create trigger trg_books_updated_at
  before update on public.books
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Table: public.user_books (Personal Library Entries per User)
-- ----------------------------------------------------------------------------
create table if not exists public.user_books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  source text not null default 'catalog' check (
    source in ('catalog', 'personal_pdf', 'personal_epub', 'imported')
  ),
  added_at timestamptz not null default now(),
  unique (user_id, book_id)
);

create index if not exists idx_user_books_user_id on public.user_books (user_id, added_at desc);

-- ----------------------------------------------------------------------------
-- 5. Table: public.user_preferences
-- ----------------------------------------------------------------------------
create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  theme text not null default 'light' check (theme in ('light', 'paper', 'dark')),
  reading_preferences jsonb not null default '{
    "fontSize": 17,
    "fontFamily": "serif",
    "lineHeight": 1.7,
    "reduceMotion": false,
    "effectsQuality": "standard"
  }'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Auto-provision profile & preferences on new auth.users signup
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_avatar text;
begin
  v_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, 'Bạn đọc SAVIE'), '@', 1)
  );
  v_avatar := coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture'
  );

  insert into public.profiles (id, display_name, avatar_url)
  values (new.id, v_name, v_avatar)
  on conflict (id) do update
    set display_name = case
      when public.profiles.display_name = '' then excluded.display_name
      else public.profiles.display_name
    end,
    avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url);

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.user_books enable row level security;
alter table public.user_preferences enable row level security;

-- profiles: strictly owner read/insert/update
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- books: public library books readable by all; personal books strictly owner-only
drop policy if exists "books_select_public_or_own" on public.books;
create policy "books_select_public_or_own"
  on public.books for select
  using (
    book_type <> 'personal'
    or (metadata ->> 'owner_id') = auth.uid()::text
  );

drop policy if exists "books_insert_own_personal" on public.books;
create policy "books_insert_own_personal"
  on public.books for insert
  with check (
    auth.uid() is not null
    and book_type = 'personal'
    and (metadata ->> 'owner_id') = auth.uid()::text
  );

drop policy if exists "books_update_own_personal" on public.books;
create policy "books_update_own_personal"
  on public.books for update
  using (
    book_type = 'personal'
    and (metadata ->> 'owner_id') = auth.uid()::text
  )
  with check (
    book_type = 'personal'
    and (metadata ->> 'owner_id') = auth.uid()::text
  );

drop policy if exists "books_delete_own_personal" on public.books;
create policy "books_delete_own_personal"
  on public.books for delete
  using (
    book_type = 'personal'
    and (metadata ->> 'owner_id') = auth.uid()::text
  );

-- user_books: strictly owner-only
drop policy if exists "user_books_select_own" on public.user_books;
create policy "user_books_select_own"
  on public.user_books for select
  using (auth.uid() = user_id);

drop policy if exists "user_books_insert_own" on public.user_books;
create policy "user_books_insert_own"
  on public.user_books for insert
  with check (auth.uid() = user_id);

drop policy if exists "user_books_delete_own" on public.user_books;
create policy "user_books_delete_own"
  on public.user_books for delete
  using (auth.uid() = user_id);

-- user_preferences: strictly owner-only
drop policy if exists "user_preferences_select_own" on public.user_preferences;
create policy "user_preferences_select_own"
  on public.user_preferences for select
  using (auth.uid() = user_id);

drop policy if exists "user_preferences_insert_own" on public.user_preferences;
create policy "user_preferences_insert_own"
  on public.user_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists "user_preferences_update_own" on public.user_preferences;
create policy "user_preferences_update_own"
  on public.user_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
