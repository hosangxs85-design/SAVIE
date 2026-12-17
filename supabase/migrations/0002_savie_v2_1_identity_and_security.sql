-- ============================================================================
-- SAVIE V2.1 — Additive Security Hardening & Unified Username Migration
-- Non-destructive migration: preserves all existing profiles, books, progress,
-- bookmarks, highlights, preferences, and storage objects.
--
-- ROLLBACK PLAN (if needed):
--   drop trigger if exists trg_profiles_guard_sensitive_fields on public.profiles;
--   drop function if exists public.guard_profile_sensitive_fields();
--   drop trigger if exists trg_reading_progress_guard_owner on public.reading_progress;
--   drop function if exists public.guard_reading_progress_owner();
--   drop function if exists public.is_username_available(text);
--   drop index if exists idx_profiles_username_lower;
--   -- Keep username column nullable or drop only after confirming no dependencies:
--   -- alter table public.profiles drop column if exists username;
-- ============================================================================

-- 1. ADD UNIFIED `username` COLUMN TO `public.profiles` NON-DESTRUCTIVELY
alter table public.profiles
  add column if not exists username text;

-- Helper to normalize candidate usernames into [a-z0-9._-], 3..30 chars
create or replace function public.normalize_savie_username(raw_input text)
returns text
language plpgsql
immutable
as $$
declare
  cleaned text;
begin
  cleaned := lower(coalesce(trim(raw_input), ''));
  cleaned := regexp_replace(cleaned, '[^a-z0-9._-]+', '', 'g');
  cleaned := regexp_replace(cleaned, '^[._-]+|[._-]+$', '', 'g');
  if length(cleaned) < 3 then
    cleaned := 'docgia';
  end if;
  return left(cleaned, 24);
end;
$$;

-- Backfill any existing profile rows that have NULL/empty username safely
do $$
declare
  rec record;
  base_slug text;
  candidate text;
  suffix int;
begin
  for rec in
    select id, display_name, email
    from public.profiles
    where username is null or trim(username) = ''
    order by created_at asc, id asc
  loop
    base_slug := public.normalize_savie_username(
      coalesce(nullif(trim(rec.display_name), ''), split_part(coalesce(rec.email, ''), '@', 1), 'docgia')
    );
    candidate := base_slug;
    suffix := 1;

    while exists (
      select 1 from public.profiles p
      where lower(p.username) = lower(candidate)
        and p.id <> rec.id
    ) loop
      suffix := suffix + 1;
      candidate := left(base_slug, 24) || suffix::text;
    end loop;

    update public.profiles
    set username = candidate,
        display_name = case
          when trim(coalesce(display_name, '')) = '' then 'Độc giả SAVIE'
          else display_name
        end
    where id = rec.id;
  end loop;
end;
$$;

-- Enforce uniqueness (case-insensitive) & format validation without dropping existing columns
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_username_format_chk'
  ) then
    alter table public.profiles
      add constraint profiles_username_format_chk
      check (username ~ '^[a-z0-9][a-z0-9._-]{2,29}$');
  end if;
end;
$$;

alter table public.profiles
  alter column username set not null;

create unique index if not exists idx_profiles_username_lower
  on public.profiles (lower(username));

-- 2. PREVENT PRIVILEGE ESCALATION & IDENTITY TAMPERING ON `public.profiles`
create or replace function public.guard_profile_sensitive_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Normal authenticated API callers cannot set/change privileged role or immutable timestamps
  if coalesce(auth.role(), '') <> 'service_role' and current_user not in ('postgres', 'supabase_admin') then
    if tg_op = 'INSERT' then
      new.role := 'reader';
    elsif tg_op = 'UPDATE' then
      if new.role is distinct from old.role then
        raise exception 'Không được phép tự thay đổi vai trò tài khoản.';
      end if;
      if new.id is distinct from old.id then
        raise exception 'Không được phép thay đổi ID tài khoản.';
      end if;
      new.created_at := old.created_at;
    end if;
  end if;

  if new.username is not null then
    new.username := lower(trim(new.username));
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_guard_sensitive_fields on public.profiles;
create trigger trg_profiles_guard_sensitive_fields
  before insert or update on public.profiles
  for each row execute function public.guard_profile_sensitive_fields();

-- 3. UPDATE `handle_new_user()` TO GENERATE UNIQUE USERNAME & NON-EMAIL DISPLAY NAME
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  initial_display_name text;
  base_username text;
  candidate_username text;
  suffix int := 1;
  initial_avatar text;
begin
  initial_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    'Độc giả SAVIE'
  );

  base_username := public.normalize_savie_username(
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(coalesce(new.email, ''), '@', 1),
      'docgia'
    )
  );
  candidate_username := base_username;

  while exists (
    select 1 from public.profiles where lower(username) = lower(candidate_username)
  ) loop
    suffix := suffix + 1;
    candidate_username := left(base_username, 24) || suffix::text;
  end loop;

  initial_avatar := nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '');

  insert into public.profiles (id, username, email, display_name, avatar_url, role)
  values (new.id, candidate_username, coalesce(new.email, ''), initial_display_name, initial_avatar, 'reader')
  on conflict (id) do update
    set email = excluded.email;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- 4. SAFE USERNAME AVAILABILITY RPC (Does NOT expose user rows, PII, or emails)
create or replace function public.is_username_available(candidate text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  norm text;
begin
  norm := lower(trim(coalesce(candidate, '')));
  if norm !~ '^[a-z0-9][a-z0-9._-]{2,29}$' then
    return false;
  end if;

  return not exists (
    select 1
    from public.profiles p
    where lower(p.username) = norm
      and (auth.uid() is null or p.id <> auth.uid())
  );
end;
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

-- 5. PREVENT CROSS-USER `personal_book_id` LINKAGE IN `reading_progress`
create or replace function public.guard_reading_progress_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  book_owner uuid;
begin
  if new.personal_book_id is not null then
    select owner_id into book_owner
    from public.personal_books
    where id = new.personal_book_id;

    if book_owner is null or book_owner <> new.user_id then
      raise exception 'Không có quyền liên kết tiến độ với sách riêng tư của tài khoản khác.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_reading_progress_guard_owner on public.reading_progress;
create trigger trg_reading_progress_guard_owner
  before insert or update on public.reading_progress
  for each row execute function public.guard_reading_progress_owner();

-- 6. HARDEN STORAGE UPDATE POLICY WITH EXPLICIT `WITH CHECK` CLAUSE
drop policy if exists "private_books_update_own" on storage.objects;
create policy "private_books_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'private-personal-books'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'private-personal-books'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
