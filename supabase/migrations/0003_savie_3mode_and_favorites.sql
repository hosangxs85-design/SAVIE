-- SAVIE V2.2 — Additive Migration: 3-Mode Library Display & Independent Favorite Status
-- Safe, non-destructive migration: preserves all existing rows, buckets, and policies.

alter table if exists public.reading_progress
  add column if not exists is_favorite boolean not null default false;

alter table if exists public.user_preferences
  add column if not exists enhanced_display_enabled boolean not null default false,
  add column if not exists display_mode text not null default '2d'
    check (display_mode in ('2d', 'shelf3d', 'showcase3d'));

alter table if exists public.books
  add column if not exists topics text[],
  add column if not exists keywords text[],
  add column if not exists publish_status text;

create index if not exists idx_reading_progress_user_fav
  on public.reading_progress (user_id, is_favorite)
  where is_favorite = true;
