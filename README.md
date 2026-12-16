# SAVIE — Hệ sinh thái Đọc sách & Thư viện Số

**SAVIE** là nền tảng đọc sách và quản lý tài liệu số thiết kế tối giản theo tông **SAVIE Blue** kết hợp nền trắng, trắng kem và giấy thư viện, tối ưu trải nghiệm trên cả **PC, Tablet và Mobile**.

## Cấu trúc Hệ sinh thái
1. **SAVIE Reading**: Trang chủ giới thiệu, khám phá danh mục sách, chi tiết sách và chuẩn bị bộ đọc 3D/PDF/EPUB (Giai đoạn 2).
2. **SAVIE Core**: Hệ thống tài khoản Supabase Auth (Email, Google, Facebook), hồ sơ cá nhân, tùy chọn giao diện và thư viện người dùng bảo vệ bởi Row Level Security (RLS).
3. **SAVIE Library** *(định hướng tương lai)*: Kho tài liệu số mở rộng và chia sẻ có kiểm soát.

## Công nghệ sử dụng
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons.
- **Backend**: Supabase (`@supabase/supabase-js` — PostgreSQL, Auth, RLS, chuẩn bị Storage cho Giai đoạn 2).

## Cài đặt & Chạy thử cục bộ

1. Cài đặt dependencies:
   ```bash
   npm install
   ```
2. Tạo tệp `.env` từ `.env.example` và điền thông tin dự án Supabase của bạn:
   ```env
   VITE_SUPABASE_URL="https://your-project-id.supabase.co"
   VITE_SUPABASE_ANON_KEY="your-supabase-anon-key"
   ```
   *(Lưu ý bảo mật: Chỉ sử dụng `anon` key ở frontend, tuyệt đối không đưa `service_role` key vào biến `VITE_*`.)*
3. Áp dụng migration SQL trong thư mục `supabase/migrations/0001_savie_phase1_foundation.sql` (và tùy chọn `supabase/seed.sql`) trong **Supabase Dashboard → SQL Editor**.
4. Chạy môi trường phát triển:
   ```bash
   npm run dev
   ```
5. Kiểm tra TypeScript & Build production:
   ```bash
   npm run lint
   npm run build
   ```

## Cấu hình OAuth (Google & Facebook) trên Supabase
1. Mở **Supabase Dashboard → Authentication → URL Configuration**:
   - Đặt **Site URL** là URL ứng dụng của bạn (ví dụ `http://localhost:3000` hoặc URL production).
   - Thêm `<YOUR_APP_URL>/?view=auth` vào **Redirect URLs**.
2. **Google OAuth**:
   - Tạo OAuth 2.0 Client ID tại Google Cloud Console (Authorized redirect URI lấy từ Supabase Dashboard: `https://<project-ref>.supabase.co/auth/v1/callback`).
   - Nhập `Client ID` và `Client Secret` vào **Authentication → Providers → Google** trên Supabase.
3. **Facebook OAuth**:
   - Tạo App tại Meta for Developers (Facebook Login → Valid OAuth Redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback`).
   - Nhập `App ID` và `App Secret` vào **Authentication → Providers → Facebook** trên Supabase.

## Tài liệu Kiến trúc
- `docs/ARCHITECTURE.md` — Kiến trúc phân lớp & hợp đồng Giai đoạn 2
- `docs/DATABASE_DESIGN.md` — Thiết kế PostgreSQL, migrations & RLS
- `docs/IMPLEMENTATION_STATUS.md` — Trạng thái nghiệm thu thực tế từng tính năng
- `docs/ROADMAP.md` — Lộ trình các giai đoạn
- `docs/SOURCE_CODE_AUDIT.md` — Báo cáo kiểm toán Giai đoạn 0
- `docs/CHANGELOG.md` — Nhật ký thay đổi
