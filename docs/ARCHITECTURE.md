# ARCHITECTURE — SAVIE V2.0 (Core Experience Rebuild)

- **Thương hiệu**: **SAVIE** (Màu chủ đạo: `#1D4ED8` SAVIE Blue, nền Trắng / Trắng kem / Giấy / Tối)
- **Frontend Stack**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Three.js (`three`)
- **PDF & EPUB Engines**: `pdfjs-dist` (Web Worker + HiDPI proportional canvas) + `jszip` + `dompurify`
- **Backend Architecture**: Supabase (Authentication, PostgreSQL, Private Storage `private-personal-books`, Row Level Security) kèm fallback cục bộ trung thực (IndexedDB + `localStorage`) khi chưa cấu hình biến môi trường Supabase.

---

## 1. Cấu trúc Dự án Thực tế (`src/` & `supabase/`)

```text
supabase/
├── migrations/0001_savie_v2_core.sql   # profiles, user_preferences, books, personal_books,
│                                       # reading_progress, bookmarks, highlights, RLS & Storage bucket
└── seed.sql                            # Dữ liệu mẫu tùy chọn cho bảng books

src/
├── App.tsx                             # App shell & điều hướng 5 màn hình lõi (library, detail, reader, account, auth)
├── index.css & styles/savie.css        # Design tokens SAVIE Blue, theme-paper, theme-dark, 3D flip keyframes
├── types/
│   ├── database.ts                     # Kiểu dữ liệu bảng Supabase
│   ├── savie.ts                        # Domain models (SavieBook, SavieReadingProgress, SaviePreferences, ...)
│   └── book.ts                         # Kiểu tối giản cho tập dữ liệu trích đoạn mẫu
├── lib/
│   ├── supabase.ts                     # Khởi tạo client an toàn qua VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY
│   ├── errors.ts                       # Ánh xạ lỗi Supabase tiếng Việt & kiểm tra URL an toàn (isSafeHttpUrl)
│   └── vietnamese.ts                   # Chuẩn hóa tìm kiếm tiếng Việt không dấu, định dạng dung lượng & ngày
├── services/
│   ├── authService.ts                  # Đăng ký/đăng nhập Email, OAuth Google/Facebook, xác minh email, quên/đặt lại mật khẩu
│   ├── profileService.ts               # Đồng bộ & cập nhật hồ sơ profiles
│   ├── bookService.ts                  # Tải catalog từ Supabase hoặc fallback bản trích đoạn mẫu (local_sample)
│   ├── personalBookService.ts          # Upload PDF/EPUB riêng tư (Supabase Storage + IndexedDB), Signed URL, Download/Delete
│   ├── progressService.ts              # Sync tiến độ đọc, trạng thái, rating, bookmarks, highlights
│   └── preferencesService.ts           # Sync tùy chỉnh giao diện & không gian đọc
├── context/
│   ├── ToastContext.tsx
│   ├── AuthContext.tsx
│   └── PreferencesContext.tsx
├── engines/
│   ├── webglSupport.ts                 # Phát hiện Software WebGL (SwiftShader/llvmpipe), PMREM RoomEnvironment, fenceSync
│   ├── bookCoverTextures.ts            # Sinh CanvasTexture 6 mặt sách (bìa trước, bìa sau, gáy, cạnh giấy, bump map chất liệu)
│   ├── bookMeshBuilder.ts              # Dựng mô hình sách 3D đa thành phần (2 bìa cứng, gáy, khối ruột giấy lùi mép, headband)
│   ├── pdfEngine.ts                    # PDF.js worker, render đúng tỷ lệ khung trang HiDPI, LRU page cache (14 trang)
│   └── epubEngine.ts                   # Giải nén EPUB (OPF/Spine/Cover) + DOMPurify sanitize HTML
└── components/
    ├── layout/SavieLogo.tsx & SavieHeader.tsx
    ├── auth/SocialAuthButtons.tsx & AuthView.tsx
    ├── profile/AccountView.tsx
    ├── shelf/LibraryShelf3D.tsx        # Kệ sách 3D Three.js, kéo/chọn rút sách, dạt hàng xóm, xoay 360° & thu phóng
    ├── detail/BookDetailStudio.tsx     # Không gian chi tiết 2 cột với bộ soi sách 3D 6 mặt + metadata & provenance
    ├── upload/PersonalBookUploadModal.tsx # Nhập PDF/EPUB, tự trích xuất metadata & ảnh bìa
    └── reader/SavieReader3D.tsx        # Trình đọc sách mở 3D (mở bìa, 2 trang / 1 trang, kéo lật trang, PDF & EPUB)
```

---

## 2. Ba trụ cột cốt lõi SAVIE V2.0

1. **Hệ thống tài khoản người dùng (`authService`, `AuthView`, `AccountView`)**:
   - Email/Mật khẩu, Google & Facebook OAuth qua Supabase, xác minh email, quên & đặt lại mật khẩu (`PASSWORD_RECOVERY`), quản lý hồ sơ, danh sách sách cá nhân, sách đang đọc và lịch sử đọc.
2. **Không gian thư viện sách 3D & chọn sách trực tiếp (`LibraryShelf3D`, `BookDetailStudio`)**:
   - Không gian WebGL Three.js có chiếu sáng tự nhiên, kệ gỗ kiến trúc, mô hình sách 6+ mặt có độ dày thực theo số trang.
   - Rê chuột nâng sách nhẹ; nhấn hoặc kéo sách để rút ra vùng tiền cảnh trong khi sách bên cạnh dạt nhẹ chừa chỗ; xoay 360°, thu phóng, đổi cuốn khác mượt mà và trả sách về đúng khe kệ.
3. **Trải nghiệm đọc sách mở 3D riêng của SAVIE (`SavieReader3D`, `pdfEngine`, `epubEngine`)**:
   - Bắt đầu từ bìa đóng 3D mở ra bên trong; hỗ trợ 2 trang (PC) / 1 trang thích ứng (Mobile), gáy giữa có đổ bóng, kéo mép trang lật theo tay, phím mũi tên và vuốt cảm ứng.
   - Tùy biến trực tiếp màu không gian nền, màu giấy, font chữ/cỡ chữ/giãn dòng (EPUB) và giữ nguyên tỷ lệ bố cục trang gốc (PDF) không dùng trình xem PDF mặc định của trình duyệt.
