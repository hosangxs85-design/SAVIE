# CHANGELOG — SAVIE

## [2.3.0] — Dữ liệu Sách Thật, Bìa Xuất Bản Thật & Nội Dung Nguyên Tác Hợp Pháp

### Dữ liệu thư mục, Work/Edition & Kiểm chứng
- Tạo migration không phá hủy `supabase/migrations/0004_savie_real_books_and_editions.sql` bổ sung bảng `works`, `book_editions`, `book_chapters`, `cover_assets` và cột trạng thái kiểm chứng mà vẫn bảo toàn dữ liệu người dùng hiện có.
- Xóa toàn bộ ảnh bìa AI (`src/assets/images/*`) và chương tóm tắt giả khỏi `src/data/books.ts`; thay bằng danh mục 16 tác phẩm chuẩn thư mục (Open Library Works & Project Gutenberg Public Domain) kèm trạng thái bản quyền trung thực.
- Xây dựng bộ đối chiếu `src/lib/bibliographicMatcher.ts` kiểm tra ISBN-10/ISBN-13, tiêu đề, tác giả, ngôn ngữ, nhà xuất bản và năm xuất bản trước khi chấp nhận bìa.

### Backend Proxy APIs (`server.ts`)
- Bổ sung `/api/books/search`, `/api/books/editions`, `/api/books/verify-cover`, `/api/books/cover-proxy`, `/api/books/gutenberg/search` và `/api/books/gutenberg/import` với cache 15 phút, kiểm tra domain an toàn chống SSRF và đọc `GOOGLE_BOOKS_API_KEY` hoàn toàn ở phía server.
- Tối ưu nhập toàn văn Project Gutenberg qua tệp RDF chính thức + HTML/TXT nguyên tác, tự động kiểm tra trạng thái `Public domain` và cắt bỏ boilerplate.

### Trình đọc, Chi tiết ấn bản & Quản trị thư viện
- Nâng cấp `BookDetailStudio.tsx` và `Showcase3DView.tsx` với bộ chuyển đổi ấn bản, nút tra cứu thêm ấn bản Open Library, thông số ISBN/kích thước thật và `VerificationBadgePanel.tsx`.
- Nâng cấp `SavieReader3D.tsx` hỗ trợ tải chương Project Gutenberg/Supabase theo nhu cầu, mục lục `Phần / Chương / Tiểu mục`, tìm kiếm toàn văn trong sách, hiển thị chú thích chân trang (`Footnotes`) và nút chuyển chương nhanh.
- Thêm `LibraryAdminView.tsx` (`Quản trị thư viện` trong menu tài khoản & trang Tài khoản) để kiểm toán sách thiếu bìa/trùng lặp, tra cứu API, kiểm tra bìa thật và nhập văn bản hợp pháp (`.epub`, `.html`, `.txt`, Project Gutenberg).

---

## [2.2.0] — Hệ thống Thư viện 3 Chế độ Hiển thị Sách & Trạng thái Cá nhân hóa

- Tách 3 chế độ hiển thị (`Library2DView`, `LibraryShelf3D`, `Showcase3DView`), thống nhất `SavieHeader` PC/Mobile, huy hiệu gáy 3D động (`★`, `●`, `✓`) và cài đặt hiển thị theo thiết bị.

---

## [2.1.0] — SAVIE V2.1 Security First, Unified Identity & Phase 3 Production Readiness

- Bảo vệ dữ liệu trước khi nâng cấp, thống nhất `@username` & `displayName`, cô lập lưu trữ theo tài khoản, xác thực magic bytes PDF/EPUB, tối ưu WebGL & Focus Mode.

---

## [2.0.0] — SAVIE V2.0 Core Experience Rebuild

- Thiết kế SAVIE Blue (`#1D4ED8`), Kệ sách 3D Three.js, `BookDetailStudio` và `SavieReader3D`.

---

## [0.1.0-audit] — Phase 0: Complete Source Code Audit & Architecture Foundation
- Kiểm toán toàn diện và thiết kế kiến trúc nền tảng.
