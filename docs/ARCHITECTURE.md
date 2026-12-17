# ARCHITECTURE — SAVIE (Thư viện Mở Dữ liệu Sách Thật & 3 Chế độ Hiển thị)

- **Thương hiệu**: **SAVIE – Thư viện mở** (Màu chủ đạo: `#1D4ED8` SAVIE Blue, nền Trắng / Trắng kem / Giấy / Tối)
- **Frontend Stack**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Three.js (`three`)
- **Backend Server (`server.ts`)**: Express + Vite middleware (dev) / Static serving (prod), tích hợp Proxy an toàn tới **Google Books API**, **Open Library Search & Works/Editions API**, **Open Library Covers API**, **Project Gutenberg RDF/HTML/TXT** (kèm TTL cache 15 phút & danh sách domain cho phép cho `cover-proxy`). Biến môi trường `GOOGLE_BOOKS_API_KEY` được đọc hoàn toàn trên server, không lộ ra frontend.
- **PDF & EPUB Engines**: `pdfjs-dist` + `jszip` + `dompurify` + bộ phân giải chương nguyên tác `chapterParser.ts` (Part → Chapter → Subsection → Paragraphs → Footnotes → Estimated Pages).
- **Database & Security**: Supabase (Authentication, PostgreSQL, Private Storage `private-personal-books`, Row Level Security) kèm fallback cục bộ cô lập theo tài khoản (`IndexedDB` + `localStorage`).

---

## 1. Kiến trúc Dữ liệu Thật: Work vs Edition & Kiểm chứng Thư mục

1. **Tách biệt Tác phẩm (`SavieWork`) và Ấn bản (`SavieEdition`)**:
   - `SavieWork`: Thông tin tác phẩm gốc (`title`, `originalTitle`, `authors`, `genre`, `originalLanguage`, `compositionYear`, `openLibraryWorkKey`, `description`, `editions[]`).
   - `SavieEdition`: Từng ấn bản cụ thể (`editionLabel`, `isbn10`, `isbn13`, `publisher`, `publishedYear`, `language`, `pageCount`, `dimensions`, `frontCoverUrl`, `coverProvider`, `dataProvider`, `dataSourceUrl`, `verificationStatus`, `legalSourceUrl`, `gutenbergId`, `canRead`, `copyrightInfo`).
2. **Bìa sách xuất bản thật (Zero AI Covers)**:
   - Bìa được đối chiếu từ Open Library Covers API / Google Books API qua `bibliographicMatcher.ts` (so khớp tiêu đề, tác giả, ISBN, ngôn ngữ, nhà xuất bản, năm xuất bản), kiểm tra HTTP/MIME thực tế (`/api/books/verify-cover`) và tải qua `/api/books/cover-proxy`.
   - Cuốn sách chưa có bìa xác thực hiển thị nhãn trung thực `"Chưa có bìa xác thực"` trên khung giữ nguyên tỷ lệ khung bìa xuất bản.
3. **Nội dung nguyên tác & Bản quyền hợp pháp (Zero Summary Pseudo-Chapters)**:
   - Tác phẩm Public Domain (`gutenbergId`) tải toàn văn HTML/TXT hợp pháp từ Project Gutenberg, loại bỏ boilerplate đầu/cuối tự động.
   - Tác phẩm bảo hộ bản quyền đặt `canRead: false`, `contentDistributionKind: 'restricted_info_only'`, hiển thị đầy đủ metadata & liên kết nguồn chính thức, tuyệt đối không nạp bài tóm tắt làm chương sách.
4. **SAVIE Book Intelligence & Verification (`VerificationBadgePanel.tsx`, `bookIntelligenceService.ts`)**:
   - Theo dõi 6 trạng thái: `metadataStatus`, `coverStatus`, `editionStatus`, `tocStatus`, `contentStatus`, `copyrightStatus`, kèm `verificationSources[]` và `lastVerifiedAt`.

---

## 2. Hệ thống 3 Chế độ Hiển thị, Trình đọc & Quản trị Thư viện

1. **Thanh điều hướng thống nhất (`SavieHeader.tsx`)**:
   - PC trái → phải: `Trang chủ` → `Thư viện` → `Đang đọc` | `Ngẫu nhiên` → `Tìm kiếm` → `Avatar` (menu thả xuống gồm `Hồ sơ cá nhân`, `Chỉnh sửa thông tin`, `Cài đặt quyền riêng tư`, `Cài đặt`, `Câu hỏi thường gặp`, `Quản trị thư viện`, `Đăng xuất`).
   - Mobile/PE: Thanh trên (`Ngẫu nhiên`, `Tìm kiếm`, `Avatar`) và thanh dưới cùng (`Trang chủ`, `Thư viện`, `Đang đọc`).
2. **3 Chế độ hiển thị thư viện**:
   - Chế độ 1: `Library2DView.tsx` (mặc định).
   - Chế độ 2: `LibraryShelf3D.tsx` (Tủ sách gỗ 3D, PC & Mobile).
   - Chế độ 3: `Showcase3DView.tsx` (Trưng bày 3D, chỉ PC, chuyển đổi trực tiếp giữa các ấn bản).
3. **Trình đọc nguyên tác (`SavieReader3D.tsx`)**:
   - Tải toàn văn theo chương theo nhu cầu từ Project Gutenberg / Supabase `book_chapters`, mục lục phân cấp `Phần / Chương / Tiểu mục`, **tìm kiếm toàn văn trong sách**, điều hướng `Ch. trước` / `Ch. sau`, hiển thị chú thích chân trang (`Footnotes`), dấu trang & tô sáng đồng bộ theo tài khoản.
4. **Khu vực Quản trị Thư viện (`LibraryAdminView.tsx`)**:
   - Kiểm tra độ đầy đủ dữ liệu, phát hiện sách thiếu bìa thật hoặc trùng lặp, tìm kiếm & ghép ấn bản từ Google Books / Open Library, kiểm tra ảnh bìa thật, nhập toàn văn Public Domain từ Project Gutenberg hoặc tải tệp hợp pháp (`.epub`, `.html`, `.txt`) và lưu bản ghi đã xác minh.

---

## 3. Cấu trúc Tệp Chính

```text
server.ts                                         # Backend API Proxy (/api/books/*) + Vite Dev / Static Prod Server
supabase/migrations/
├── 0001_savie_v2_core.sql                        # 7 bảng cốt lõi, RLS, bucket private-personal-books
├── 0002_savie_v2_1_identity_and_security.sql     # username duy nhất, trigger bảo vệ role & owner
├── 0003_savie_3mode_and_favorites.sql            # Additive: is_favorite, enhanced_display_enabled, display_mode
└── 0004_savie_real_books_and_editions.sql        # Additive: works, book_editions, book_chapters, cover_assets, verification JSON

src/
├── App.tsx                                       # Điều phối home/library/reading/detail/reader/account/admin/auth
├── data/books.ts                                 # Danh mục sách thư mục & Public Domain đã xác thực
├── lib/
│   ├── bibliographicMatcher.ts                   # Đối chiếu ISBN, tên sách, tác giả, ngôn ngữ, nhà xuất bản
│   ├── chapterParser.ts                          # Tách Phần / Chương / Tiểu mục / Đoạn / Footnotes & lọc boilerplate
│   └── bookHelpers.ts, supabase.ts, identity.ts, errors.ts, vietnamese.ts
├── services/
│   ├── bookIntelligenceService.ts                # Tìm API, tra cứu ấn bản, verify bìa, nhập Gutenberg & lưu Supabase
│   └── bookService.ts, progressService.ts, preferencesService.ts, personalBookService.ts, authService.ts, profileService.ts
└── components/
    ├── admin/LibraryAdminView.tsx                # Công cụ quản trị thư viện, kiểm toán & nhập nội dung hợp pháp
    ├── common/VerificationBadgePanel.tsx, BookStatusBadges.tsx, SavieUI.tsx, NotFoundView.tsx, AppErrorBoundary.tsx
    ├── layout/SavieLogo.tsx, SavieHeader.tsx
    ├── home/SavieHomeView.tsx
    ├── library/Library2DView.tsx, ReadingListView.tsx
    ├── shelf/LibraryShelf3D.tsx, Showcase3DView.tsx
    ├── detail/BookDetailStudio.tsx               # Bộ chuyển ấn bản, kiểm chứng nguồn, thông số xuất bản thật
    ├── reader/SavieReader3D.tsx                  # Tải chương on-demand, mục lục đa cấp, tìm kiếm trong sách, footnotes
    └── profile/AccountView.tsx
```
