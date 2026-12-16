-- ============================================================================
-- SAVIE V2.0 — Core Foundation Migration (Auth, Books, Private Storage, RLS)
-- ============================================================================

create extension if not exists pgcrypto;

-- Shared updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  avatar_url text,
  role text not null default 'reader' check (role in ('reader', 'curator', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 2. USER PREFERENCES (Reading space, paper, typography, animation)
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme_mode text not null default 'light' check (theme_mode in ('light', 'paper', 'dark')),
  reader_space_bg text not null default 'savie-navy' check (reader_space_bg in ('savie-navy', 'studio-blue', 'warm-library', 'night-ink')),
  reader_paper_bg text not null default 'ivory' check (reader_paper_bg in ('ivory', 'white', 'sepia', 'charcoal')),
  reader_font_size integer not null default 17 check (reader_font_size between 13 and 24),
  reader_font_family text not null default 'lora' check (reader_font_family in ('lora', 'fraunces', 'sans')),
  reader_line_height numeric(3,2) not null default 1.70 check (reader_line_height between 1.35 and 2.20),
  reader_spread_mode text not null default 'auto' check (reader_spread_mode in ('auto', 'single', 'spread')),
  page_flip_animation boolean not null default true,
  reduce_motion boolean not null default false,
  effects_quality text not null default 'standard' check (effects_quality in ('lite', 'standard', 'high')),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- 3. PUBLIC CATALOG BOOKS
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  subtitle text not null default '',
  author text not null,
  genre text not null default '',
  publisher text not null default '',
  published_year text not null default '',
  synopsis text not null default '',
  language text not null default 'vi',
  page_count integer not null default 120,
  thickness_mm integer not null default 24,
  primary_color text not null default '#1D4ED8',
  secondary_color text not null default '#F8FAFC',
  paper_edge_color text not null default '#ECE3CF',
  cover_material text not null default 'linen' check (cover_material in ('linen', 'matte-paper', 'leather', 'glossy')),
  front_cover_url text,
  spine_url text,
  back_cover_url text,
  cover_source text not null default 'generated_auxiliary' check (cover_source in ('published', 'curated_illustration', 'user_uploaded', 'generated_auxiliary')),
  copyright_info text not null default '',
  content_format text not null default 'chapters' check (content_format in ('chapters', 'epub', 'pdf')),
  content_json jsonb not null default '[]'::jsonb,
  storage_file_path text,
  can_read boolean not null default true,
  can_download boolean not null default false,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_books_updated_at on public.books;
create trigger trg_books_updated_at
  before update on public.books
  for each row execute function public.set_updated_at();

-- 4. PRIVATE PERSONAL BOOKS (PDF & EPUB — Owner-only in V2)
create table if not exists public.personal_books (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  author text not null default 'Tài liệu cá nhân',
  genre text not null default 'Tài liệu cá nhân',
  publisher text not null default '',
  published_year text not null default '',
  description text not null default '',
  language text not null default 'vi',
  format text not null check (format in ('pdf', 'epub')),
  file_size_bytes bigint not null check (file_size_bytes > 0),
  page_count integer not null default 1,
  thickness_mm integer not null default 20,
  primary_color text not null default '#1D4ED8',
  secondary_color text not null default '#FFFFFF',
  paper_edge_color text not null default '#EDE4D0',
  cover_material text not null default 'matte-paper' check (cover_material in ('linen', 'matte-paper', 'leather', 'glossy')),
  storage_path text not null,
  cover_storage_path text,
  spine_storage_path text,
  back_storage_path text,
  cover_source text not null default 'user_uploaded' check (cover_source in ('user_uploaded', 'generated_auxiliary')),
  copyright_info text not null default 'Tài liệu cá nhân do người dùng tải lên',
  visibility text not null default 'private' check (visibility in ('private')),
  share_enabled boolean not null default false,
  can_read boolean not null default true,
  can_download boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_personal_books_owner on public.personal_books(owner_id, created_at desc);

drop trigger if exists trg_personal_books_updated_at on public.personal_books;
create trigger trg_personal_books_updated_at
  before update on public.personal_books
  for each row execute function public.set_updated_at();

-- 5. READING PROGRESS & STATUS
create table if not exists public.reading_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_key text not null,
  book_title text not null default '',
  book_author text not null default '',
  book_id uuid references public.books(id) on delete set null,
  personal_book_id uuid references public.personal_books(id) on delete cascade,
  status text not null default 'none' check (status in ('none', 'want', 'reading', 'done')),
  rating smallint not null default 0 check (rating between 0 and 5),
  current_page integer not null default 1 check (current_page >= 1),
  total_pages integer not null default 1 check (total_pages >= 1),
  locator text,
  progress_percent numeric(5,2) not null default 0,
  last_read_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, book_key)
);

create index if not exists idx_reading_progress_user_recent on public.reading_progress(user_id, last_read_at desc);

drop trigger if exists trg_reading_progress_updated_at on public.reading_progress;
create trigger trg_reading_progress_updated_at
  before update on public.reading_progress
  for each row execute function public.set_updated_at();

-- 6. BOOKMARKS & HIGHLIGHTS
create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_key text not null,
  page_number integer not null check (page_number >= 1),
  chapter_idx integer not null default 0,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_bookmarks_user_book on public.bookmarks(user_id, book_key);

create table if not exists public.highlights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_key text not null,
  page_number integer not null check (page_number >= 1),
  chapter_idx integer not null default 0,
  selected_text text not null,
  color text not null default 'amber' check (color in ('amber', 'sky', 'rose', 'mint')),
  created_at timestamptz not null default now()
);

create index if not exists idx_highlights_user_book on public.highlights(user_id, book_key);

-- 7. AUTO-CREATE PROFILE & PREFERENCES ON SIGNUP
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  initial_name text;
  initial_avatar text;
begin
  initial_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, ''), '@', 1),
    'Độc giả SAVIE'
  );
  initial_avatar := nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '');

  insert into public.profiles (id, email, display_name, avatar_url)
  values (new.id, coalesce(new.email, ''), initial_name, initial_avatar)
  on conflict (id) do update
    set email = excluded.email;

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

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
drop policy if exists "profiles_self_select" on public.profiles;
create policy "profiles_self_select" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "profiles_self_insert" on public.profiles;
create policy "profiles_self_insert" on public.profiles
  for insert with check (auth.uid() = id);
drop policy if exists "profiles_self_update" on public.profiles;
create policy "profiles_self_update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

alter table public.user_preferences enable row level security;
drop policy if exists "user_preferences_owner_all" on public.user_preferences;
create policy "user_preferences_owner_all" on public.user_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.books enable row level security;
drop policy if exists "books_public_read" on public.books;
create policy "books_public_read" on public.books
  for select using (is_published = true);

alter table public.personal_books enable row level security;
drop policy if exists "personal_books_owner_all" on public.personal_books;
create policy "personal_books_owner_all" on public.personal_books
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

alter table public.reading_progress enable row level security;
drop policy if exists "reading_progress_owner_all" on public.reading_progress;
create policy "reading_progress_owner_all" on public.reading_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.bookmarks enable row level security;
drop policy if exists "bookmarks_owner_all" on public.bookmarks;
create policy "bookmarks_owner_all" on public.bookmarks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.highlights enable row level security;
drop policy if exists "highlights_owner_all" on public.highlights;
create policy "highlights_owner_all" on public.highlights
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- PRIVATE STORAGE BUCKET FOR PERSONAL BOOKS & COVERS
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-personal-books',
  'private-personal-books',
  false,
  52428800,
  array['application/pdf', 'application/epub+zip', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 52428800;

drop policy if exists "private_books_select_own" on storage.objects;
create policy "private_books_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'private-personal-books'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "private_books_insert_own" on storage.objects;
create policy "private_books_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'private-personal-books'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "private_books_update_own" on storage.objects;
create policy "private_books_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'private-personal-books'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "private_books_delete_own" on storage.objects;
create policy "private_books_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'private-personal-books'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
