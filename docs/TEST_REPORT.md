# TEST REPORT — SAVIE V2.0

Ngày kiểm tra: 2026-12-16

---

## 1. Kết quả kiểm tra tự động đã chạy thực tế

| Hạng mục kiểm tra | Công cụ / Lệnh | Kết quả | Chi tiết |
|---|---|---|---|
| **TypeScript Static Check** | `npm run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) | Phát hiện và đã sửa lỗi `PDFDocumentProxy.destroy` (chuyển sang `loadingTask.destroy()`) và type narrowing trong `personalBookService.ts`. |
| **Production Bundle Build** | `vite build` (`compile_applet`) | ✅ Đạt | Đóng gói sạch toàn bộ mã React 19, Three.js, pdfjs-dist worker, JSZip, DOMPurify và 5 ảnh bìa ES import. |
| **Kiểm tra lỗ hổng gói** | `bun audit` | ✅ Đạt (0 vulnerabilities) | Đã quét 300 gói phụ thuộc sau khi cài Three.js, Supabase SDK và DOMPurify. |
| **Kiểm thử logic thuần TS** | `npx tsx -e ...` | ✅ Đạt (`ALL_PURE_TS_ASSERTIONS_PASSED`) | Xác nhận `normalizeVietnamese`, `formatFileSize`, `formatShortDateVi`, `isSafeHttpUrl` (chặn `javascript:`), và `mapSupabaseError`. |
| **Dev Server HTTP** | `curl -sS -i http://127.0.0.1:3000` | ✅ HTTP 200 OK | Xác nhận máy chủ Vite phục vụ HTML tiếng Việt, meta SAVIE và font Google (`Fraunces`, `Lora`, `Plus Jakarta Sans`). |

---

## 2. Giới hạn môi trường kiểm thử & Hạng mục cần xác minh trên trình duyệt thật

- **Trình duyệt Headless (Chromium / Playwright)**: Môi trường container hiện tại không có sẵn `chromium` hoặc `playwright`, vì vậy thao tác WebGL trực quan (`LibraryShelf3D`, `BookDetailStudio`), kéo lật trang cảm ứng và render PDF canvas chưa được chạy tự động qua headless browser. Đã cài đặt guard `detectWebGLProfile()` và Software WebGL `fenceSync` để tương thích cả GPU phần cứng và trình duyệt dùng Software WebGL.
- **Tài khoản Supabase & OAuth (Google / Facebook)**: Chưa có tệp `.env` chứa `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` trong workspace, do đó luồng đăng nhập thật, đặt lại mật khẩu qua email và tải lên `private-personal-books` trên đám mây chưa được kiểm thử trực tiếp với máy chủ Supabase thật. Khi chưa cấu hình, hệ thống hiển thị thông báo rõ ràng và lưu sách cá nhân/tiến độ cục bộ qua IndexedDB & `localStorage`.
