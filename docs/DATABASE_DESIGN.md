# DATABASE DESIGN — SAVIE Supabase Architecture (Updated Phase 1)

Giai đoạn 1 đã hiện thực hóa phần lõi Supabase PostgreSQL qua file migration quản lý bằng Git:
- `/supabase/migrations/0001_savie_phase1_foundation.sql`
- `/supabase/seed.sql` *(dữ liệu mẫu tùy chọn cho `public.books`)*

---

## 1. Bảng PostgreSQL Đã Triển Khai (Phase 1)

### 1.1 `public.profiles`
- `id uuid primary key references auth.users(id) on delete cascade`
- `display_name text not null default ''`
- `avatar_url text`
- `created_at timestamptz`, `updated_at timestamptz`
- Tự động tạo/đồng bộ khi đăng ký mới qua trigger `on_auth_user_created` (`public.handle_new_user()`), hỗ trợ lấy `full_name`/`name` và `avatar_url`/`picture` từ Google & Facebook OAuth.

### 1.2 `public.books`
- `id uuid primary key default gen_random_uuid()`
- `title text not null`, `author text not null`, `description text`, `publisher text`, `isbn text`, `language text default 'vi'`, `cover_url text`, `book_type text check ('catalog'|'ebook'|'audiobook'|'reference'|'personal')`, `metadata jsonb`, `created_at`, `updated_at`.
- `metadata` lưu chuẩn hóa: `genre`, `publishedYear`, `coverSource` (`published` | `user_uploaded` | `illustrated`), `hasEmbeddedTypography`, `spineUrl`, `backUrl`, `colors`, `motif`, và sẵn sàng trường `effectsConfig` cho Giai đoạn 2.
- Phân tách rạch ròi sách công cộng (`book_type <> 'personal'`) với sách cá nhân (`book_type = 'personal'` gắn `metadata->>'owner_id' = auth.uid()::text`).

### 1.3 `public.user_books`
- `id uuid primary key default gen_random_uuid()`
- `user_id uuid not null references auth.users(id) on delete cascade`
- `book_id uuid not null references public.books(id) on delete cascade`
- `source text not null default 'catalog' check (source in ('catalog','personal_pdf','personal_epub','imported'))`
- `added_at timestamptz not null default now()`
- Ràng buộc `unique (user_id, book_id)`.

### 1.4 `public.user_preferences`
- `id uuid primary key default gen_random_uuid()`
- `user_id uuid not null unique references auth.users(id) on delete cascade`
- `theme text not null default 'light' check (theme in ('light','paper','dark'))`
- `reading_preferences jsonb` (`fontSize`, `fontFamily`, `lineHeight`, `reduceMotion`, `effectsQuality`)
- `created_at`, `updated_at`.

---

## 2. Chính sách Row Level Security (Phase 1)
- **RLS bật trên cả 4 bảng**: `profiles`, `books`, `user_books`, `user_preferences`.
- `profiles`, `user_books`, `user_preferences`: Chỉ chính chủ (`auth.uid() = id` hoặc `auth.uid() = user_id`) mới có quyền `SELECT`, `INSERT`, `UPDATE`, `DELETE`.
- `books`: Người dùng mọi vai trò được `SELECT` các sách công cộng (`book_type <> 'personal'`). Sách có `book_type = 'personal'` chỉ đọc/sửa/xóa được khi `(metadata ->> 'owner_id') = auth.uid()::text`.
- **Chưa tạo bảng chia sẻ sách nhiều người** trong Giai đoạn 1 theo đúng nguyên tắc bảo mật.

---

## 3. Kế hoạch mở rộng Database Giai đoạn 2 (Chưa chạy migration)
- Bổ sung Supabase Storage bucket riêng tư `private-personal-books` với Storage RLS `(storage.foldername(name))[1] = auth.uid()::text` cho tệp `.pdf` / `.epub`.
- Bổ sung bảng `reading_progress`, `bookmarks`, `highlights`, `book_effects_configs` và (ở Giai đoạn sau nữa) bảng chia sẻ theo mã `personal_book_shares`.
