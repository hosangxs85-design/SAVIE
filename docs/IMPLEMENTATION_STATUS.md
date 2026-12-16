# IMPLEMENTATION STATUS — SAVIE V2.0

Tài liệu phân tách trung thực các chức năng đã hoàn thành trong mã nguồn, các chức năng phụ thuộc cấu hình Supabase bên ngoài và các hạng mục cũ đã loại bỏ.

---

## 1. Trạng thái các thành phần cốt lõi

| Hạng mục | Trạng thái | Chi tiết thực tế trong mã nguồn |
|---|---|---|
| **Loại bỏ tính năng thừa V0/V1** | ✅ Hoàn thành | Đã xóa Donate QR giả, Audiobook TTS phụ thuộc OS, Khoakhoa bubble, BottomDock, trình phát nhạc nền. |
| **Database Schema & RLS** | ✅ Có sẵn SQL migration | `supabase/migrations/0001_savie_v2_core.sql` định nghĩa đầy đủ 7 bảng, trigger `handle_new_user`, bucket riêng tư `private-personal-books` và RLS theo `auth.uid()`. |
| **Xác thực Email / Quên & Đặt lại mật khẩu** | ⚠️ Chờ cấu hình Supabase | UI & SDK (`AuthView.tsx`, `authService.ts`) đã hoàn chỉnh 100%, hiển thị thông báo rõ khi thiếu `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`. |
| **Google & Facebook OAuth** | ⚠️ Chờ cấu hình Supabase | Nút kích hoạt `supabase.auth.signInWithOAuth` thật (`SocialAuthButtons.tsx`), cần bật Provider trên Supabase Dashboard để đăng nhập thật. |
| **Hồ sơ tài khoản & Lịch sử đọc** | ✅ Hoạt động | `AccountView.tsx` hiển thị avatar, tên hiển thị, email, ngày tạo, sách cá nhân, sách đang đọc và lịch sử đọc; lưu local khi chưa đăng nhập và sync Supabase khi đăng nhập. |
| **Kệ sách 3D Three.js & Rút sách trực tiếp** | ✅ Hoạt động | `LibraryShelf3D.tsx` + `bookMeshBuilder.ts` + `bookCoverTextures.ts` dựng mô hình sách 6+ mặt, hover nâng nhẹ, rút ra vùng xem tiền cảnh, sách lân cận dạt chỗ, xoay 360°, thu phóng, đổi cuốn và trả về khe cũ. |
| **Trang Chi tiết Sách 3D (Detail Studio)** | ✅ Hoạt động | `BookDetailStudio.tsx` bố cục 2 cột: soi 3D 6 mặt bên trái + metadata, minh bạch nguồn bìa/bìa phụ trợ, trạng thái đọc, đánh giá sao, nút Đọc sách, Quay lại kệ, Xem chi tiết, Tải xuống (chỉ khi `canDownload = true`). |
| **Upload Sách cá nhân (PDF & EPUB)** | ✅ Hoạt động | `PersonalBookUploadModal.tsx` phân tích PDF (`pdfEngine.ts`) và EPUB (`epubEngine.ts`), tự lấy tiêu đề/tác giả/số trang/bìa, lưu riêng tư lên Supabase Storage (khi đăng nhập) hoặc IndexedDB (khi dùng cục bộ). |
| **Trình đọc sách mở 3D SAVIE** | ✅ Hoạt động | `SavieReader3D.tsx` mở từ bìa 3D, bố cục 2 trang PC / 1 trang mobile, kéo mép trang để lật, phím mũi tên/vuốt, PDF canvas đúng tỷ lệ + cache LRU 14 trang, EPUB tùy biến font/cỡ chữ/giãn dòng, tô sáng, dấu trang, tùy chỉnh màu nền & màu giấy. |

---

## 2. Cấu hình cần nhà phát triển bổ sung để chạy Cloud đầy đủ

1. Tạo tệp `.env` từ `.env.example` và điền `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
2. Chạy migration `supabase/migrations/0001_savie_v2_core.sql` (và tùy chọn `supabase/seed.sql`) trong dự án Supabase.
3. Bật Email Verification, Password Recovery redirect URL và kích hoạt Google / Facebook OAuth providers trong **Supabase Authentication -> Providers**.
