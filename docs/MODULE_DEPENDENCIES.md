# MODULE DEPENDENCIES — SAVIE

Tài liệu này mô tả cây phụ thuộc thực tế hiện tại trong mã nguồn và ranh giới phụ thuộc mục tiêu khi tách thành 11 module của hệ sinh thái SAVIE.

---

## 1. Đồ thị phụ thuộc hiện tại (Verified Imports)

```text
index.html
  └── src/main.tsx
        ├── src/index.css
        └── src/App.tsx
              ├── src/types/book.ts
              ├── src/data/books.ts ──────────────► src/types/book.ts
              ├── src/utils/storage.ts ───────────► src/types/book.ts
              ├── src/components/Shelf3D.tsx
              │     ├── src/types/book.ts
              │     ├── src/utils/storage.ts
              │     └── src/components/BookCoverArtwork.tsx ──► src/types/book.ts
              ├── src/components/BookDetailModal.tsx
              │     ├── lucide-react
              │     ├── src/types/book.ts
              │     ├── src/utils/epubExport.ts ──► jszip, src/types/book.ts
              │     └── src/components/BookCoverArtwork.tsx
              ├── src/components/BookReader.tsx
              │     ├── lucide-react
              │     ├── pdfjs-dist (worker: pdf.worker.min.mjs)
              │     ├── src/types/book.ts
              │     └── src/utils/storage.ts
              ├── src/components/PersonalLibrarySheet.tsx
              │     ├── lucide-react
              │     ├── pdfjs-dist (worker: pdf.worker.min.mjs)
              │     ├── src/types/book.ts
              │     └── src/utils/storage.ts
              ├── src/components/BottomDock.tsx
              │     ├── lucide-react
              │     ├── src/types/book.ts
              │     ├── src/data/books.ts (BUILTIN_TRACKS)
              │     ├── src/utils/ambientAudio.ts
              │     ├── src/utils/storage.ts
              │     └── src/components/BookCoverArtwork.tsx
              ├── src/components/AudiobookModal.tsx
              │     ├── lucide-react
              │     ├── src/types/book.ts
              │     └── src/components/BookCoverArtwork.tsx
              ├── src/components/KhoaKhoaBubble.tsx
              │     ├── src/data/books.ts (KHOAKHOA_AVATAR)
              │     ├── src/types/book.ts
              │     └── src/components/BookCoverArtwork.tsx
              └── src/components/DonateModal.tsx
                    └── lucide-react
```

### Nhận xét về phụ thuộc hiện tại
1. **Lặp cấu hình PDF.js worker**: Cả `BookReader.tsx` (dòng 30–33) và `PersonalLibrarySheet.tsx` (dòng 7–10) đều cấu hình `pdfjsLib.GlobalWorkerOptions.workerSrc` riêng lẻ. Nên gom vào một module duy nhất `src/engines/pdfWorker.ts`.
2. **`App.tsx` ôm toàn bộ trạng thái**: Tất cả modal, filter, đọc sách, sách cá nhân, theme, lite mode đều nằm tại `App.tsx`. Khi thêm Auth, Preferences và Book Effects, cần tách thành các React Context / Hooks chuyên biệt.
3. **Các gói npm không có bất kỳ phụ thuộc nào vào code (`Orphan Dependencies`)**:
   - `@google/genai`, `express`, `@types/express`, `dotenv`, `tsx`, `autoprefixer`.

---

## 2. Sơ đồ phụ thuộc Mục tiêu (11 Modules của SAVIE)

Nguyên tắc bất biến: **Luồng phụ thuộc đi từ trên xuống (`App -> Features/UI -> Hooks -> Engines/Services -> Types`)**. Các thành phần tầng dưới **không bao giờ** import tầng trên.

```text
[11. SAVIE Library (Future)] ──┐
                               ├──► [4. 3D Bookshelf Engine] ──► [5. Book Effects Engine]
[2. Book Management System] ───┤                                          ▲
                               ├──► [3. Real Book Cover System] ──────────┤
                               │                                          │
[8. Personal Book Upload] ─────┼──► [6. Book Detail System] ──────────────┤
                               │                                          │
                               └──► [7. Reading Engine] ◄─────────────────┤
                                           │                              │
                                           ▼                              │
[1. Authentication System] ────► [9. Reading Progress & Sync] ◄── [10. User Preferences]
                                           │
                                           ▼
                               [Supabase Client + Local Cache]
```

### Bảng ma trận phụ thuộc giữa các module

| Module | Phụ thuộc trực tiếp vào | Cung cấp dịch vụ cho |
|---|---|---|
| **1. Authentication System** | Supabase Auth, `types/auth.ts` | Personal Book Upload, Reading Progress & Sync, User Preferences, SAVIE Library |
| **2. Book Management System** | Supabase DB (`books`), `data/books.ts` (seed fallback) | 3D Bookshelf, Real Book Cover, Book Detail, Reading Engine |
| **3. Real Book Cover System** | `books` metadata, `book_covers`, Supabase Storage (`public-covers`) | 3D Bookshelf, Book Detail, Book Effects Engine |
| **4. 3D Bookshelf Engine** | Book Management, Real Book Cover, Book Effects Engine, User Preferences | SAVIE Reading, SAVIE Library |
| **5. Book Effects Engine** | User Preferences (`effects_quality`), `book_effects_configs` | 3D Bookshelf, Book Detail |
| **6. Book Detail System** | Book Management, Real Book Cover, Book Effects Engine, Progress & Sync | Reading Engine, Personal Book Upload (xóa/sửa) |
| **7. Reading Engine** | `pdfjs-dist`, EPUB engine (`jszip` + sanitizer), Progress & Sync, Preferences | SAVIE Reading (và sau này SAVIE Library) |
| **8. Personal Book Upload** | Auth (`owner_id`), PDF/EPUB validators, Supabase Private Storage, IndexedDB cache | Book Management (tủ cá nhân), Reading Engine |
| **9. Progress & Synchronization** | Auth, Supabase DB (`reading_progress`, `bookmarks`, `highlights`), Local Cache | Reading Engine, Book Detail, 3D Bookshelf (badge trạng thái) |
| **10. User Preferences** | Auth (nếu đăng nhập), `localStorage` cache, `user_preferences` | 3D Bookshelf, Book Effects Engine, Reading Engine, App Theme |
| **11. SAVIE Library (Future)** | Auth, Book Management, 3D Bookshelf, Personal Share-by-Code RPC | Mở rộng độc lập mà không sửa lõi Reading Engine |

---

## 3. Kế hoạch quản lý Thư viện (Package Plan — Thực hiện từ Giai đoạn 1)

| Hành động | Gói | Lý do |
|---|---|---|
| **Giữ nguyên** | `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `lucide-react`, `pdfjs-dist`, `jszip`, `typescript` | Nền tảng cốt lõi đã hoạt động ổn định. |
| **Thêm mới (Giai đoạn 1+)** | `@supabase/supabase-js` | Kết nối Supabase Auth, PostgreSQL, Storage. |
| **Thêm mới (Giai đoạn 3)** | `dompurify` + `@types/dompurify` (hoặc parser EPUB an toàn dựa trên `jszip`) | Làm sạch HTML/XHTML khi đọc file `.epub` người dùng tải lên, ngăn chặn XSS. |
| **Xem xét dọn dẹp** | `@google/genai`, `express`, `@types/express`, `dotenv`, `tsx`, `autoprefixer` | Hiện không sử dụng; rà soát dọn gọn khi chốt kiến trúc thuần SPA + Supabase (hoặc giữ `express` chỉ nếu sau này cần BFF). |
