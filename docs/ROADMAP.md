# ROADMAP — SAVIE Development Plan (Updated Phase 1)

## Giai đoạn 0: Kiểm toán & Nền tảng Kiến trúc ✅ HOÀN TẤT
- Kiểm toán toàn bộ codebase ban đầu, chốt định hướng **SAVIE (Blue)** + **Supabase** + **React/TS/Vite**, tạo bộ tài liệu `/docs/*`.

---

## Giai đoạn 1: Foundation & Platform Development ✅ HOÀN TẤT (Chờ cấu hình Supabase Live & Phê duyệt sang Giai đoạn 2)
- Tái cấu trúc thư mục theo module (`lib`, `types`, `services`, `context`, `hooks`, `layouts`, `pages`, `components`, `styles`).
- Thiết kế lại giao diện thương hiệu **SAVIE** (Blue + Trắng/Kem/Giấy) cho Desktop, Tablet và Mobile.
- Xây dựng đầy đủ Trang chủ, Khám phá, Đăng nhập/Đăng ký/Quên mật khẩu (kèm nút Google/Facebook mở rộng & thu gọn `···`), Hồ sơ cá nhân, Thư viện cá nhân và Chi tiết sách.
- Tạo Supabase SQL Migration (`0001_savie_phase1_foundation.sql`) với `profiles`, `books`, `user_books`, `user_preferences` và RLS chặt chẽ.
- Chuẩn bị hợp đồng TypeScript cho toàn bộ 10 module của Giai đoạn 2.

---

## Giai đoạn 2: Reading Engine, 3D Bookshelf, Book Effects & Personal Book Upload (TIẾP THEO)
1. **3D Bookshelf Engine & Book Effects Engine**:
   - Tích hợp `Shelf3D` nâng cấp (DOM virtualization) với **Book Effects Engine** (ánh sáng, ánh kim, holographic, dập nổi, vân chất liệu, hạt sáng fantasy, cấu hình theo từng cuốn và nút bật/tắt tối ưu hiệu năng).
2. **Reading Engine (PDF & EPUB)**:
   - Nâng cấp `BookReader` hỗ trợ PDF HiDPI (`ResizeObserver`), đọc EPUB thật (`JSZip` + sanitize HTML), hiển thị inline highlights, bookmarks và đồng bộ tiến độ đọc lên Supabase.
3. **Personal Book Upload System**:
   - Cho phép người dùng tải lên PDF & EPUB vào Supabase Private Storage (`private-personal-books/{owner_id}/...`), chỉ chủ sở hữu đọc trong V1, sẵn sàng mở rộng chia sẻ bằng mã sau này.

---

## Giai đoạn 3+: SAVIE Library & Chia sẻ có kiểm soát (TƯƠNG LAI)
- Mở rộng sang phân hệ **SAVIE Library** cho kho tài liệu số quy mô lớn.
- Triển khai tính năng chia sẻ sách cá nhân bằng mã (Share Code) qua RPC bảo mật và Signed URL có thời hạn.
