# DEPLOYMENT GUIDE — SAVIE V2.1 Production Checklist

## 1. Biến môi trường bắt buộc (Frontend / Vite)

Tạo tệp `.env.local` (hoặc cấu hình Environment Variables trên nền tảng triển khai):

```env
VITE_SUPABASE_URL="https://<your-project-ref>.supabase.co"
VITE_SUPABASE_ANON_KEY="<your-supabase-anon-or-publishable-key>"
```

### Lưu ý bảo mật quan trọng về Key
- **Tuyệt đối không** đưa khóa `sb_secret_*` hoặc `service_role` vào bất kỳ biến `VITE_*` nào.
- Client `src/lib/supabase.ts` kiểm tra chặt giao thức `http:`/`https:` và tự động từ chối `sb_secret_*` nhằm bảo vệ ứng dụng khỏi cấu hình nhầm khóa bí mật ra trình duyệt.
- Nếu môi trường trước đây từng gán nhầm `sb_secret_*` vào `VITE_SUPABASE_ANON_KEY` hoặc đảo ngược giá trị `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`, cần **xoay vòng (rotate) khóa bí mật trong Supabase Dashboard** trước khi phát hành production.

---

## 2. Khởi tạo & Nâng cấp Cơ sở dữ liệu Supabase (Non-Destructive)

Chạy tuần tự các migration SQL trong thư mục `supabase/migrations/`:

1. `supabase/migrations/0001_savie_v2_core.sql`
   - Tạo 7 bảng cốt lõi (`profiles`, `user_preferences`, `books`, `personal_books`, `reading_progress`, `bookmarks`, `highlights`), bật RLS cho tất cả và tạo bucket `private-personal-books` (`public = false`).
2. `supabase/migrations/0002_savie_v2_1_identity_and_security.sql`
   - Nâng cấp không phá hủy (additive): thêm cột `username`, backfill an toàn cho tài khoản cũ, tạo index duy nhất `idx_profiles_username_lower`, thêm trigger `trg_profiles_guard_sensitive_fields`, `trg_reading_progress_guard_owner`, hàm RPC `is_username_available` và bổ sung `WITH CHECK` cho Storage update policy.
3. *(Tùy chọn)* `supabase/seed.sql` để nạp dữ liệu danh mục sách công khai mẫu lên bảng `books`.

---

## 3. Cấu hình Auth & Storage trong Supabase Dashboard

- **Authentication → URL Configuration**:
  - Thêm `Site URL` (domain production của SAVIE) và `Redirect URLs` (`/`, `/?view=auth`).
- **Authentication → Providers**:
  - Bật Email/Password (khuyến nghị bật Email Confirmation).
  - Bật Google OAuth và Facebook OAuth (điền Client ID / Client Secret) nếu dùng đăng nhập mạng xã hội.
- **Storage**:
  - Kiểm tra bucket `private-personal-books` đang ở trạng thái **Private** (`public = false`), dung lượng tối đa 50 MB/tệp.

---

## 4. Lệnh kiểm tra & đóng gói Production

```bash
npm install
npm run lint        # Kiểm tra TypeScript (tsc --noEmit)
npx tsx scripts/verify_savie_v2_1.ts   # Chạy bộ kiểm thử tự động V2.1
npm run build       # Đóng gói production ra thư mục dist/
```

Sau khi build, thư mục `dist/` chứa đầy đủ bundle tối ưu, `favicon.svg`, `robots.txt`, `sitemap.xml` và tài sản ảnh bìa tại `dist/src/assets`.
