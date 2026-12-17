# TEST REPORT — SAVIE Real Bibliographic Data, Covers & Full-Text Upgrade (V2.3)

## 1. Tổng hợp kết quả kiểm thử tự động đã chạy thực tế

| Hạng mục kiểm tra | Lệnh / Công cụ | Kết quả | Chi tiết |
| --- | --- | --- | --- |
| Kiểm thử dữ liệu sách thật & API trực tiếp | `npx tsx scripts/verify_savie_real_books.ts` | **PASS (5/5)** | Kiểm toán danh mục không còn ảnh AI/chương giả, chuyển đổi Work/Edition, đối chiếu ISBN/metadata, parser HTML/TXT & kiểm thử HTTP trực tiếp `/api/health`, `/api/books/search`, `/api/books/editions`, `/api/books/gutenberg/search`, `/api/books/gutenberg/import`, `/api/books/cover-proxy`. |
| Kiểm thử hệ thống 3 chế độ hiển thị | `npx tsx scripts/verify_savie_3mode.ts` | **PASS (6/6)** | Quy tắc PC vs Mobile, metadata trung thực, tìm kiếm không dấu/ngẫu nhiên, Yêu thích độc lập, backward compatibility, migration `0003`. |
| Kiểm thử bảo mật & định danh V2.1 | `npx tsx scripts/verify_savie_v2_1.ts` | **PASS (10/10)** | `@username`, lọc URL an toàn, magic bytes PDF/EPUB, RLS & bucket privacy, cô lập dữ liệu tài khoản. |
| Kiểm thử khởi chạy Production (`node server.ts`) | `NODE_ENV=production node server.ts` | **PASS (HTTP 200)** | Khởi chạy trực tiếp bằng Node 22 strip-types, `/api/health` trả `200 {"ok":true}`. |
| Kiểm tra kiểu TypeScript (`npm run lint`) | `tsc --noEmit` | **PASS (0 lỗi)** | Kiểm tra toàn bộ mã nguồn frontend & server. |
| Đóng gói Production (`npm run build`) | `vite build` | **PASS** | Đóng gói `dist/` thành công. |

---

## 2. Chi tiết kiểm thử Real Books & Legal Content (`scripts/verify_savie_real_books.ts`)

1. **Audited catalog works (0 AI covers, 0 fake chapters)** — **PASS**: Xác nhận 16 tác phẩm trong `src/data/books.ts` không import thư mục ảnh AI; tác phẩm thiếu bìa giữ `coverStatus: 'unverified'`; tác phẩm bảo hộ bản quyền có `canRead: false` và `chapters.length === 0`.
2. **Work vs Edition separation & switching** — **PASS**: Chuyển đổi qua lại giữa các ấn bản của cùng một Work cập nhật chính xác `publisher`, `isbn13`, `dimensions`, `frontCoverUrl` thông qua `/api/books/cover-proxy`.
3. **Bibliographic matcher & ISBN validation** — **PASS**: Kiểm tra checksum ISBN-10/ISBN-13 hợp lệ, chấm điểm chấp nhận ấn bản khớp và loại bỏ ấn bản lệch tên sách/tác giả.
4. **Legal HTML & TXT chapter parser** — **PASS**: Cắt bỏ chính xác header/footer boilerplate của Project Gutenberg; bóc tách phân cấp `Part`, `Chapter`, `Subsection`, `Paragraphs` và `Footnotes`.
5. **Live Express API verification** — **PASS**:
   - `/api/books/search?title=The+Secret+Garden&author=Frances+Hodgson+Burnett` → HTTP 200, trả kết quả thật từ Open Library / Google Books.
   - `/api/books/editions?workKey=/works/OL69612W` → HTTP 200, trả danh sách ấn bản thật.
   - `/api/books/gutenberg/import` (`gutenbergId: 11`) → HTTP 200 (`Alice's Adventures in Wonderland`, 13 chương, >20.000 từ thật, `strippedBoilerplate: true`).
   - `/api/books/cover-proxy` → HTTP 200 với bìa Open Library hợp lệ và chặn HTTP 400 đối với URL nội bộ `http://127.0.0.1:3000`.

---

## 3. Lưu ý môi trường & Cấu hình tùy chọn

- **Google Books API Key (`GOOGLE_BOOKS_API_KEY`)**: Môi trường hoạt động cả khi chưa đặt key (truy vấn công khai kèm Open Library fallback), nhưng nên cấu hình biến môi trường server `GOOGLE_BOOKS_API_KEY` trong sản xuất để tăng hạn mức truy vấn Google Books API.
- **Supabase Live Migrations**: Khi kết nối project Supabase thực, chạy lần lượt các file trong `supabase/migrations/0001...` → `0004...` để bật đồng bộ `works`, `book_editions`, `book_chapters` trên đám mây.
- **Kiểm thử trình duyệt WebGL trực quan**: Tương tác chuột trực tiếp trên Three.js (`LibraryShelf3D`, `Showcase3DView`, lật trang `SavieReader3D`) nên được kiểm tra thêm trên trình duyệt desktop/mobile thật do container không cài Chromium headless.
