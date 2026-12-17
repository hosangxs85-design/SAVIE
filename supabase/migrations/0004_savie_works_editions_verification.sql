-- ============================================================================
-- SAVIE V2.3 — Real Bibliographic Works, Editions, Chapters & Verification
-- Non-destructive additive migration. Preserves all existing tables & user data.
-- ============================================================================
-- ROLLBACK PLAN:
--   drop table if exists public.book_chapters cascade;
--   drop table if exists public.editions cascade;
--   drop table if exists public.works cascade;
--   alter table if exists public.books
--     drop column if exists work_id,
--     drop column if exists edition_id,
--     drop column if exists isbn_10,
--     drop column if exists isbn_13,
--     drop column if exists dimensions,
--     drop column if exists cover_source_url,
--     drop column if exists cover_provider,
--     drop column if exists data_source_url,
--     drop column if exists metadata_status,
--     drop column if exists cover_status,
--     drop column if exists edition_status,
--     drop column if exists toc_status,
--     drop column if exists content_status,
--     drop column if exists copyright_status,
--     drop column if exists verification_sources,
--     drop column if exists last_verified_at;

-- 1. WORKS (Tác phẩm chung)
create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  original_title text not null default '',
  authors text[] not null default '{}',
  genre text not null default '',
  original_language text not null default 'vi',
  composition_year text not null default '',
  description text not null default '',
  summary text not null default '',
  topics text[] not null default '{}',
  keywords text[] not null default '{}',
  open_library_work_key text,
  default_edition_id uuid,
  metadata_status text not null default 'pending'
    check (metadata_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  cover_status text not null default 'unverified'
    check (cover_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  edition_status text not null default 'pending'
    check (edition_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  toc_status text not null default 'pending'
    check (toc_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  content_status text not null default 'restricted'
    check (content_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  copyright_status text not null default 'restricted'
    check (copyright_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  verification_sources jsonb not null default '[]'::jsonb,
  last_verified_at timestamptz,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_works_updated_at on public.works;
create trigger trg_works_updated_at
  before update on public.works
  for each row execute function public.set_updated_at();

-- 2. EDITIONS (Ấn bản xuất bản cụ thể — không gộp chung các ấn bản)
create table if not exists public.editions (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  edition_label text not null default '',
  isbn_10 text not null default '',
  isbn_13 text not null default '',
  publisher text not null default '',
  published_year text not null default '',
  language text not null default 'vi',
  page_count integer,
  dimensions text not null default '',
  front_cover_url text,
  spine_url text,
  back_cover_url text,
  cover_source_url text,
  cover_provider text not null default '',
  data_provider text not null default '',
  data_source_url text,
  cover_verified boolean not null default false,
  verification_status text not null default 'pending'
    check (verification_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  has_emboss_or_foil boolean not null default false,
  content_format text not null default 'chapters'
    check (content_format in ('chapters', 'epub', 'pdf', 'html', 'info_only')),
  legal_source_url text,
  gutenberg_id integer,
  can_read boolean not null default false,
  can_download boolean not null default false,
  copyright_info text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_editions_work on public.editions(work_id);
create index if not exists idx_editions_isbn13 on public.editions(isbn_13) where isbn_13 <> '';

drop trigger if exists trg_editions_updated_at on public.editions;
create trigger trg_editions_updated_at
  before update on public.editions
  for each row execute function public.set_updated_at();

-- 3. BOOK CHAPTERS (Phần / Chương / Mục nhỏ / Ghi chú thực tế)
create table if not exists public.book_chapters (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  edition_id uuid not null references public.editions(id) on delete cascade,
  chapter_order integer not null,
  part_title text not null default '',
  title text not null,
  subsections jsonb not null default '[]'::jsonb,
  content text[] not null default '{}',
  html text,
  footnotes jsonb not null default '[]'::jsonb,
  page_start integer,
  page_end integer,
  source_type text not null default 'licensed_source'
    check (source_type in ('gutenberg', 'licensed_epub', 'licensed_html', 'licensed_pdf', 'publisher_feed', 'public_domain')),
  source_url text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (edition_id, chapter_order)
);

create index if not exists idx_book_chapters_edition on public.book_chapters(edition_id, chapter_order);

drop trigger if exists trg_book_chapters_updated_at on public.book_chapters;
create trigger trg_book_chapters_updated_at
  before update on public.book_chapters
  for each row execute function public.set_updated_at();

-- 4. ADDITIVE LINK COLUMNS ON LEGACY public.books (Preserves all existing reading_progress links)
alter table if exists public.books
  add column if not exists work_id uuid references public.works(id) on delete set null,
  add column if not exists edition_id uuid references public.editions(id) on delete set null,
  add column if not exists isbn_10 text not null default '',
  add column if not exists isbn_13 text not null default '',
  add column if not exists dimensions text not null default '',
  add column if not exists cover_source_url text,
  add column if not exists cover_provider text not null default '',
  add column if not exists data_source_url text,
  add column if not exists metadata_status text not null default 'pending'
    check (metadata_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  add column if not exists cover_status text not null default 'unverified'
    check (cover_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  add column if not exists edition_status text not null default 'pending'
    check (edition_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  add column if not exists toc_status text not null default 'pending'
    check (toc_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  add column if not exists content_status text not null default 'restricted'
    check (content_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  add column if not exists copyright_status text not null default 'restricted'
    check (copyright_status in ('verified', 'partially_verified', 'pending', 'unverified', 'restricted')),
  add column if not exists verification_sources jsonb not null default '[]'::jsonb,
  add column if not exists last_verified_at timestamptz;

-- 5. RLS POLICIES FOR NEW TABLES
alter table public.works enable row level security;
alter table public.editions enable row level security;
alter table public.book_chapters enable row level security;

drop policy if exists "works_public_read" on public.works;
create policy "works_public_read" on public.works
  for select using (is_published = true);

drop policy if exists "works_curator_write" on public.works;
create policy "works_curator_write" on public.works
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('curator', 'admin')
    )
  );

drop policy if exists "editions_public_read" on public.editions;
create policy "editions_public_read" on public.editions
  for select using (
    exists (select 1 from public.works w where w.id = work_id and w.is_published = true)
  );

drop policy if exists "editions_curator_write" on public.editions;
create policy "editions_curator_write" on public.editions
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('curator', 'admin')
    )
  );

-- Restrict chapter reads strictly to editions marked can_read = true (or curators/admins)
drop policy if exists "chapters_authorized_read" on public.book_chapters;
create policy "chapters_authorized_read" on public.book_chapters
  for select using (
    exists (
      select 1 from public.editions e
      join public.works w on w.id = e.work_id
      where e.id = edition_id and w.is_published = true and e.can_read = true
    )
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('curator', 'admin')
    )
  );

drop policy if exists "chapters_curator_write" on public.book_chapters;
create policy "chapters_curator_write" on public.book_chapters
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('curator', 'admin')
    )
  );
