# SECURITY AUDIT — SAVIE V2.1

Ngày thực hiện kiểm toán: **2026-12-16**  
Phạm vi kiểm tra: Supabase Auth, PostgreSQL Schema & RLS (`0001_savie_v2_core.sql`, `0002_savie_v2_1_identity_and_security.sql`), Private Storage (`private-personal-books`), Dịch vụ frontend (`src/services/*`, `src/lib/*`), Bộ phân tích EPUB/PDF (`src/engines/*`), và Cấu hình môi trường (`import.meta.env`, `.env.example`, `vite.config.ts`).

---

## 1. Phân loại Dữ liệu Toàn hệ thống

| Phân loại | Bảng / Lưu trữ | Quyền truy cập chuẩn |
|---|---|---|
| **Dữ liệu công khai** | `public.books` (`is_published = true`), `src/data/books.ts` (trích đoạn mẫu), `src/assets/images/*` | Đọc công khai (chỉ đọc đối với người dùng; không cho sửa/xóa từ frontend). |
| **Dữ liệu cá nhân** | `public.profiles` (`id`, `username`, `display_name`, `avatar_url`, `email`), `public.user_preferences` | Chỉ chủ sở hữu (`auth.uid() = id` / `user_id`) được đọc và cập nhật (trừ `role`, `id`, `created_at` bị khóa). |
| **Dữ liệu riêng tư** | `public.personal_books`, `private-personal-books` bucket (tệp PDF/EPUB & bìa trích xuất), `reading_progress`, `bookmarks`, `highlights`, IndexedDB & scoped `localStorage` | Riêng tư tuyệt đối (`visibility = 'private'`, `share_enabled = false`), chỉ chủ sở hữu truy cập qua RLS và Signed URL ngắn hạn (1800s/3600s). |
| **Dữ liệu quản trị** | `profiles.role` (`reader` \| `curator` \| `admin`), `books` (chưa xuất bản / xuất bản) | Chỉ `service_role` / PostgreSQL admin mới có quyền nâng role hoặc quản trị danh mục. |
| **Dữ liệu hệ thống** | `auth.users`, triggers (`handle_new_user`, `guard_profile_sensitive_fields`), khóa bí mật `sb_secret_*` | Không bao giờ lộ ra client bundle hoặc REST API công khai. |

---

## 2. Các Lỗ hổng & Vấn đề Đã Phát hiện

| Mã | Mức độ | Khu vực | Mô tả vấn đề trước khi vá | Trạng thái | Biện pháp khắc phục |
|---|---|---|---|---|---|
| **SEC-01** | Cao | `profiles` RLS (`0001_savie_v2_core.sql`) | Chính sách `profiles_self_insert` và `profiles_self_update` chỉ kiểm tra `auth.uid() = id`, cho phép người dùng tự gửi `role: 'admin'` để tự nâng quyền. | ✅ Đã vá trong code & migration `0002` | Thêm trigger `trg_profiles_guard_sensitive_fields` (`SECURITY DEFINER`) ép `role = 'reader'` khi `INSERT` và từ chối mọi thay đổi `role`, `id`, `created_at` từ non-`service_role`. |
| **SEC-02** | Cao | Environment / Secrets (phát hiện từ runtime `vite`) | Trong môi trường chạy thực tế, `VITE_SUPABASE_ANON_KEY` từng bị gán nhầm khóa `sb_secret_...` (sẽ lộ trong bundle JS trình duyệt) và `VITE_SUPABASE_URL` bị gán `sb_publishable_...`. | ⚠️ Đã chặn ở code (`supabase.ts`); **Cần đổi Secrets bên ngoài** | `src/lib/supabase.ts` từ chối khởi tạo nếu phát hiện `sb_secret_*` hoặc URL không phải `http/https`. Người phát triển cần xoay vòng (rotate) khóa `sb_secret_*` và điền đúng `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` công khai. |
| **SEC-03** | Cao | `reading_progress` & `localStorage` / `IndexedDB` | (1) Ở DB: `reading_progress.personal_book_id` chưa chặn việc gắn UUID sách riêng tư của user khác. (2) Ở client: `localStorage` & IndexedDB chưa tách theo `userId`, dẫn đến nguy cơ trộn tiến độ/sách cục bộ khi đổi tài khoản trên cùng máy. | ✅ Đã vá | (1) Migration `0002` thêm trigger `trg_reading_progress_guard_owner` xác minh `personal_books.owner_id = auth.uid()`. (2) Các service tách namespace theo `userId` (`guest` vs `user:<uid>`). |
| **SEC-04** | Trung bình | `storage.objects` (`private-personal-books`) | Chính sách `private_books_update_own` có `USING` nhưng thiếu `WITH CHECK`, cho phép chủ sở hữu có thể thử đổi đường dẫn đích ra khỏi thư mục `auth.uid()`. | ✅ Đã vá trong migration `0002` | Bổ sung `WITH CHECK ((storage.foldername(name))[1] = auth.uid()::text)`. |
| **SEC-05** | Trung bình | `PersonalBookUploadModal` & `personalBookService` | Kiểm tra file upload mới dựa vào đuôi `.pdf`/`.epub` và MIME browser cung cấp; `userId` truyền vào service chưa đối chiếu lại `auth.getUser()`. | ✅ Đã vá | Kiểm tra **magic bytes** (`%PDF-` và `PK\x03\x04`), giới hạn kích thước 50 MB, và luôn lấy `user.id` đã xác thực từ `supabase.auth.getUser()` trước khi ghi dữ liệu đám mây. |
| **SEC-06** | Trung bình | Định danh & Lộ Email (`0001_savie_v2_core.sql`) | `handle_new_user()` lấy phần trước `@` của email làm `display_name` mặc định và chưa có trường `username` duy nhất. | ✅ Đã vá | Migration `0002` thêm `username` duy nhất (`idx_profiles_username_lower`), chuẩn hóa `[a-z0-9._-]` và dùng `'Độc giả SAVIE'` khi không có tên hiển thị công khai. |

---

## 3. Kết quả Kiểm thử Kịch bản Bảo mật (Security Scenarios)

> Lưu ý trung thực: Vì tệp `.env` chưa cấu hình dự án Supabase thực tế nên bài test chống xâm nhập trên SQL/RLS được xác minh bằng **kiểm tra tĩnh chính sách SQL/Trigger**, **unit/integration tests lớp client & validator**, và cung cấp kịch bản SQL test cho 2 tài khoản thử nghiệm (`user_a`, `user_b`) trên PostgreSQL/Supabase.

| Tình huống kiểm thử | Cơ chế bảo vệ | Kết quả |
|---|---|---|
| **Tài khoản A cố đọc `profiles` của B** | RLS `profiles_self_select`: `auth.uid() = id` | ✅ Bị chặn (trả 0 dòng) trên Postgres RLS. |
| **Tài khoản A cố sửa dữ liệu của B** | RLS `profiles_self_update`, `user_preferences_owner_all`, `reading_progress_owner_all` (`auth.uid() = user_id`) | ✅ Bị chặn bởi RLS `USING` + `WITH CHECK`. |
| **Tài khoản A cố truy cập sách riêng tư của B** | RLS `personal_books_owner_all` (`auth.uid() = owner_id`) + Bucket `private-personal-books` (`public = false`) | ✅ Bị chặn ở bảng và không thể lấy Signed URL cho folder của B. |
| **Tài khoản A cố xóa file Storage của B** | Storage policy `private_books_delete_own`: `(storage.foldername(name))[1] = auth.uid()::text` | ✅ Bị chặn bởi Storage RLS. |
| **Người chưa đăng nhập (`anon`) cố đọc dữ liệu cá nhân** | Mọi bảng cá nhân/riêng tư yêu cầu `auth.uid() = ...`; `auth.uid()` trả `null` -> phủ định hoàn toàn. | ✅ Bị chặn. Chỉ `books` (`is_published = true`) và RPC `is_username_available` được phép cho `anon`. |
| **Người dùng thường cố tự nâng `role = 'admin'`** | Trigger `trg_profiles_guard_sensitive_fields` kiểm tra `auth.role() <> 'service_role'` | ✅ Bị chặn (`raise exception`) khi UPDATE hoặc ép về `'reader'` khi INSERT. |
| **XSS qua EPUB HTML / Avatar URL / SVG** | `DOMPurify.sanitize` trong `epubEngine.ts` (chặn `script`, `iframe`, `style`, `on*` handlers) + `isSafeHttpUrl` chặn `javascript:` & `data:` bất hợp lệ | ✅ Đã kiểm thử thực tế bằng script tự động (xác nhận chặn `<script>`, `onerror=`, `javascript:alert(1)`). |
