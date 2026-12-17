# USER IDENTITY — Hệ thống Định danh Thống nhất SAVIE (V2.1)

## 1. Nguồn dữ liệu duy nhất (Single Source of Truth)

Mọi thông tin danh tính người dùng của SAVIE đi qua một mô hình thống nhất (`SavieUserProfile` / `public.profiles`) với các trường cốt lõi:

| Trường | Vai trò | Quy tắc |
| --- | --- | --- |
| `id` (`uuid`) | Định danh bất biến | Gắn khóa chính với `auth.users.id`; không thay đổi khi đổi `@username` hay `displayName`. Toàn bộ sách cá nhân, tiến độ, dấu trang, ghi chú liên kết qua `id`. |
| `username` (`text`) | Định danh công khai duy nhất | Chuẩn hóa lowercase: `^[a-z0-9][a-z0-9._-]{2,29}$`, duy nhất không phân biệt hoa/thường (`idx_profiles_username_lower`), chặn danh sách từ khóa hệ thống (`RESERVED_USERNAMES`). |
| `displayName` (`text`) | Tên hiển thị thống nhất | Được hiển thị đồng bộ ở Header, Menu tài khoản, Lời chào Trang chủ và Hồ sơ. Không bao giờ lấy tiền tố email làm tên hiển thị công khai mặc định. |
| `avatarUrl` (`text \| null`) | Ảnh đại diện | Kiểm tra giao thức an toàn qua `isSafeHttpUrl` trước khi render. |
| `email` (`text`) | Định danh đăng nhập riêng tư | Chỉ hiển thị cho chính chủ tài khoản tại màn hình Hồ sơ riêng (`AccountView`), ẩn hoàn toàn ở Header và menu công khai. |

---

## 2. Quy tắc chuẩn hóa & Kiểm tra tính duy nhất

- **Frontend (`src/lib/identity.ts`)**:
  - `normalizeUsername(raw)`: Chuyển về chữ thường, khử dấu tiếng Việt, giữ `[a-z0-9._-]`, loại ký tự đầu/cuối là dấu `.`, `_`, `-`, giới hạn 30 ký tự.
  - `validateUsername(raw)`: Kiểm tra độ dài (3–30 ký tự), khớp regex `USERNAME_REGEX`, và từ chối tên hệ thống (`admin`, `root`, `system`, `savie`, ...).
  - `resolvePublicDisplayName(identity)`: Trả về `displayName` -> `@username` -> `'Độc giả SAVIE'`.
- **Database (`supabase/migrations/0002_savie_v2_1_identity_and_security.sql`)**:
  - Ràng buộc bảng: `profiles_username_format_chk` và chỉ mục duy nhất `idx_profiles_username_lower` trên `lower(username)`.
  - Hàm RPC `public.is_username_available(candidate text)` (`SECURITY DEFINER`) cho phép kiểm tra `@username` khả dụng theo thời gian thực mà không mở quyền đọc bảng `profiles` cho người khác.
  - Trigger `trg_profiles_guard_sensitive_fields` ngăn người dùng tự nâng quyền `role` hoặc thay đổi `id`/`created_at`.

---

## 3. Luồng cập nhật & bảo toàn dữ liệu

- Người dùng có thể chỉnh sửa `username`, `displayName`, và `avatarUrl` trong `AccountView` mà không làm mất:
  - Sách cá nhân (`personal_books.owner_id -> user.id` và IndexedDB lọc theo `ownerId`)
  - Tiến độ đọc (`reading_progress.user_id -> user.id`)
  - Dấu trang & tô sáng (`bookmarks`, `highlights`)
  - Tùy chỉnh giao diện & không gian đọc (`user_preferences`).
- Khi đăng xuất hoặc chuyển đổi tài khoản trên cùng thiết bị, `localStorage` (`savie-progress-v2:<scope>`, `savie-prefs-v2:<scope>`) và IndexedDB (`loadLocalPersonalBooks(ownerId)`) đều được cô lập theo `u:<userId>` hoặc `guest`.
