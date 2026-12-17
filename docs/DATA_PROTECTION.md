# DATA PROTECTION — SAVIE V2.1

Tài liệu quy chuẩn bảo vệ dữ liệu trước, trong và sau khi nâng cấp SAVIE V2.1.

---

## 1. Nguyên tắc Bảo vệ Dữ liệu Tuyệt đối

1. **Không phá hủy dữ liệu**: Không xóa bảng, không reset project Supabase, không xóa Storage bucket, không ghi đè dữ liệu người dùng bằng dữ liệu mẫu.
2. **Migration bổ sung có thể hoàn tác (Additive & Rollback-safe)**:
   - Mọi thay đổi schema (`0002_savie_v2_1_identity_and_security.sql`) đều dùng `add column if not exists`, backfill an toàn cho các hàng chưa có `username` mà **không chạm vào** `display_name` (nếu đã có), `avatar_url`, `email`, sách cá nhân, tiến độ đọc, dấu trang hay highlight.
   - Có sẵn khối `-- ROLLBACK PLAN` trong đầu tệp migration.
3. **Cô lập bộ nhớ cục bộ theo tài khoản**:
   - Người dùng khách dùng không gian khóa `guest`.
   - Người dùng đăng nhập dùng không gian khóa `user:<user_id>` trong `localStorage` và lọc `ownerId` trong `IndexedDB`, ngăn rò rỉ dữ liệu giữa các tài khoản dùng chung trình duyệt.
4. **Bảo vệ Storage riêng tư (`private-personal-books`)**:
   - Bucket luôn ở trạng thái `public = false`.
   - Giới hạn tệp tối đa `52,428,800 bytes` (50 MB) và chỉ cho phép MIME PDF, EPUB, JPEG, PNG, WebP.
   - Đường dẫn tệp luôn có tiền tố `{owner_id}/{book_id}/...` để khớp chính sách `(storage.foldername(name))[1] = auth.uid()::text`.
   - Kiểm tra cả magic bytes (`%PDF-` và `PK\x03\x04`) ở phía client trước khi upload.
5. **Không lộ khóa bí mật**:
   - Frontend chỉ đọc `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`.
   - Hàm `isValidAnonKey` chủ động từ chối mọi giá trị bắt đầu bằng `sb_secret_`.
