# SOURCE CODE AUDIT — SAVIE (Phase 0 Baseline)

- **Repository tham chiếu**: `https://github.com/hosangxs85-design/SAVIE` (nhánh `main`, tree SHA `b5462ea633cb82b14f05df03e531f690ff542230`)
- **Ngày kiểm toán**: Phase 0 Baseline Audit
- **Phạm vi**: Đọc trực tiếp 100% mã nguồn hiện tại trong workspace. Không chỉnh sửa mã nguồn, không thay đổi giao diện, không cài đặt thư viện và không tạo database trong giai đoạn này.

---

## 1. Kiểm toán cấu trúc thư mục & tệp (Source Code Inventory)

Tổng cộng có **33 tệp** trong repository hiện tại (không có thư mục `.git` cục bộ, đồng bộ 1:1 với GitHub `main`):

| Đường dẫn | Kích thước / Số dòng | Vai trò thực tế | Mức độ quan trọng |
|---|---|---|---|
| `/package.json` | 38 dòng | Khai báo scripts (`dev`, `build`, `preview`, `clean`, `lint`) và dependencies | Rất cao |
| `/bun.lock` | 72.987 bytes | Lockfile do Bun tạo ra | Trung bình |
| `/tsconfig.json` | 29 dòng | Cấu hình TypeScript (`ES2022`, `react-jsx`, `noEmit`, alias `@/*`) | Cao |
| `/vite.config.ts` | 51 dòng | Cấu hình Vite + React + Tailwind v4 + plugin copy `src/assets` khi build | Cao |
| `/index.html` | 25 dòng | HTML entry (`lang="vi"`, title/OG vẫn mang thương hiệu `Khoaverse`, nạp Google Fonts `Inter Tight` & `Newsreader`) | Cao |
| `/metadata.json` | 7 dòng | Metadata AI Studio (tên `Khoaverse`, có `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` nhưng chưa dùng) | Trung bình |
| `/.env.example` | 10 dòng | Mẫu biến môi trường (`GEMINI_API_KEY`, `APP_URL`) — chưa có biến Supabase | Cao |
| `/.gitignore` | 9 dòng | Bỏ qua `node_modules/`, `build/`, `dist/`, `.env*` | Thấp |
| `/src/main.tsx` | 6 dòng | Điểm mount React 19 (`createRoot`) | Cao |
| `/src/index.css` | 1.439 dòng | CSS biến chủ đề (`#1F3FB0`), 3D shelf geometry, 3D book spread reader, mobile overrides, modal glassmorphism | Rất cao |
| `/src/App.tsx` | 458 dòng | Root state coordinator: quản lý catalog, personal books, tabs, activeIndex, theme, lite mode, filter, modals | Rất cao |
| `/src/types/book.ts` | 88 dòng | Định nghĩa TypeScript interfaces (`Book`, `BookChapter`, `BookUserMeta`, `BookmarkItem`, `HighlightItem`, `RecentBookEntry`, `MusicTrack`, `BookRequestItem`, `ShelfFilterState`) | Rất cao |
| `/src/data/books.ts` | 1.115 dòng | 34 sách mẫu (`CATALOG_BOOKS`) chia 4 nhóm + `TAB_GROUPS` + 3 `BUILTIN_TRACKS` + đường dẫn ảnh bìa | Cao (dữ liệu mẫu) |
| `/src/utils/storage.ts` | 322 dòng | Toàn bộ lớp lưu trữ trình duyệt (`localStorage` + `IndexedDB` tên `khoaverse-personal-db`) | Rất cao |
| `/src/utils/epubExport.ts` | 138 dòng | Xuất `Book` sang file `.epub` (OPF 3.0, NCX, nav.xhtml) bằng `JSZip` | Trung bình |
| `/src/utils/ambientAudio.ts` | 108 dòng | Bộ tổng hợp âm thanh piano Web Audio API (3 preset) + trình phát HTML5 `Audio` cho MP3 tải lên | Trung bình |
| `/src/components/Shelf3D.tsx` | 528 dòng | Kệ sách 3D vô hạn dùng CSS 3D transforms, physics loop `requestAnimationFrame`, pointer/wheel, quick-peek, canvas hạt bụi | Rất cao |
| `/src/components/BookCoverArtwork.tsx` | 163 dòng | Hiển thị ảnh bìa (`book.coverImage`) hoặc bìa vector SVG procedural theo 8 `motif` | Cao |
| `/src/components/BookDetailModal.tsx` | 198 dòng | Màn hình chi tiết sách (circular clip-path reveal), trạng thái đọc, đánh giá sao, tải EPUB, mở đọc/nghe/xóa sách cá nhân | Cao |
| `/src/components/BookReader.tsx` | 764 dòng | Trình đọc sách 2 trang (desktop) / 1 trang (mobile), PDF canvas qua `pdfjs-dist`, chế độ chữ, bookmark, highlight, stats | Rất cao |
| `/src/components/PersonalLibrarySheet.tsx` | 241 dòng | Modal tải lên sách cá nhân (chỉ hỗ trợ `.pdf`, `.txt`, `.md`), render ảnh bìa PDF trang 1, trích xuất tối đa 120 trang text | Rất cao |
| `/src/components/BottomDock.tsx` | 642 dòng | Thanh dock dưới: tìm kiếm không dấu, dark/light, Lite/Full, sách nói, lịch sử 5 sách gần đây, bộ lọc, nhạc nền + upload MP3, form yêu cầu sách | Cao |
| `/src/components/AudiobookModal.tsx` | 258 dòng | Trình phát sách nói dùng `window.speechSynthesis`, chỉnh tốc độ, hẹn giờ ngủ, có nhãn tĩnh `Pre-order 2026` | Trung bình |
| `/src/components/KhoaKhoaBubble.tsx` | 223 dòng | Nút bong bóng kéo thả được, gợi ý/roll sách ngẫu nhiên theo 6 tâm trạng (`moods`) | Thấp |
| `/src/components/DonateModal.tsx` | 77 dòng | Modal chứa mã QR SVG tĩnh minh họa chữ `"KV"` | Thấp (stub UI) |
| `/src/assets/images/*` | 6 tệp `.jpg` | 5 ảnh bìa (`cover_mat_biec`, `cover_tuoi_tho`, `cover_hoang_tu_be`, `cover_rung_na_uy`, `cover_de_men`) + 1 avatar `khoakhoa_avatar` | Trung bình |

---

## 2. Kiểm toán từng Component (Component Audit)

### 2.1 `src/App.tsx` (458 dòng)
- **Chức năng thực tế**: Giữ toàn bộ state cấp ứng dụng (`personalBooks`, `activeGroup`, `activeIndex`, `isDark`, `isLite`, `metaMap`, `recentBooks`, `filterState`, các state đóng/mở modal). Đồng bộ class `theme-dark` và `lite` lên `<html>`.
- **Vấn đề phát hiện**:
  1. **Thương hiệu cũ**: Hardcode `"Khoaverse — SINCE 2026"` ở header (dòng 254–255) và footer (dòng 369). Nút `"PRE-ORDER tài khoản sách nói"` ở góc phải (dòng 260–271) chỉ mở `AudiobookModal`.
  2. **Race condition nhẹ khi nhảy sách (`handleJumpToBook`, dòng 162–175)**: Nếu người dùng đang ở tab nhóm `1–5` và chọn một sách ở nhóm khác từ Search/Recent, `setActiveGroup(0)` và `setActiveIndex(idx)` chạy cùng lúc; nếu `activeIndex >= displayedBooks.length` (của nhóm cũ) trước khi re-render ổn định, `useEffect` kiểm tra biên `[displayedBooks.length, activeIndex]` ở dòng 87–91 có thể can thiệp reset `activeIndex` về `0` ngoài ý muốn.
  3. **Thiếu kiến trúc Auth & Routing/Shell cho SAVIE**: Chưa có context người dùng (`AuthContext`), chưa có khu vực Profile/Account, Preferences riêng, hoặc shell mở rộng sang **SAVIE Library**.

### 2.2 `src/components/Shelf3D.tsx` (528 dòng)
- **Chức năng thực tế**: Dựng sân khấu 3D bằng CSS `perspective: 1500px` và `transform-style: preserve-3d`. Mỗi cuốn sách gồm 6 mặt DOM (`.sp` gáy, `.cv` bìa trước, `.bk` bìa sau, `.lf` mép trang trái, `.tp` mép trên, `.bt` mép dưới). Vòng lặp `requestAnimationFrame` tự tính lò xo quán tính (`p.s`, `p.vel`), độ nhô tiến ra (`p.pr`), nghiêng theo chuột (`p.tX`, `p.tY`), chuyển động camera (`p.camX`, `p.camY`), bóng tối (`--sh`) và dải lóa sáng (`--gx`, `--gl`).
- **Vấn đề phát hiện**:
  1. **Không ảo hóa DOM (No DOM Virtualization)**: `books.map(...)` (dòng 407) render toàn bộ sách vào DOM và chỉ set `tapeEl.style.display = 'none'` (dòng 271) khi ra khỏi viewport. Nếu danh mục lên tới 200–1000 sách (SAVIE Library), số lượng DOM nodes (7+ element/sách) và vòng lặp O(N) mỗi frame sẽ gây tụt FPS trên điện thoại.
  2. **Hardcode gap khi kéo (`onMove`, dòng 335)**: `p.T = p.T0 - dx / (ws + 14)` dùng hằng số `14` thay vì `gap = Math.max(8, ws * 0.3)` như trong `getDims()` (dòng 150), khiến tốc độ kéo không khớp kích thước sách trên màn hình nhỏ/lớn.
  3. **Reset vị trí khi `books` thay đổi (dòng 135–138)**: Khi thêm sách hoặc cập nhật `personalBooks`, `useEffect([books, ...])` đặt lại `p.T = activeBookIndex`, cắt ngang quán tính hiện tại.
  4. **Hiệu ứng `.dim` thiếu đồng bộ**: Khi lọc (`dimmed`), class `.dim` chỉ gắn vào `.sp` và `.cv` (dòng 454, 476), không gắn vào `.bk`, `.lf`, `.tp`, `.bt`.
  5. **Hạt bụi nền (`#bg`)**: Chỉ có 28 chấm tròn di chuyển đơn giản (dòng 90–118), chưa gắn kết với Book Effects Engine.

### 2.3 `src/components/BookCoverArtwork.tsx` (163 dòng)
- **Chức năng thực tế**: Nếu có `book.coverImage`, render thẻ `<img>` (`object-cover`, `loading="lazy"`) kèm gradient tối chân ảnh và text tác giả/tên sách đè lên (khi `!compact`). Nếu không có `coverImage`, render nền màu `book.colors[0]` với khung viền mỏng và 1 trong 8 SVG `MotifSvg`.
- **Vấn đề phát hiện**:
  1. **Thiếu hệ thống Real Book Cover**: Chỉ 5/34 sách catalog có ảnh bìa thật; 29 sách còn lại dùng hình học SVG tối giản. Sách cá nhân chỉ có ảnh chụp trang 1 của PDF (nếu file là TXT hoặc EPUB thì không có bìa ảnh).
  2. **Overlay chữ cố định trên `coverImage` (dòng 102–114)**: Nếu ảnh bìa thật (nhất là bìa sách xuất bản hoặc ảnh trang 1 PDF) đã có sẵn chữ tiêu đề, lớp text đè phía dưới có thể gây trùng chữ. Cần tùy chọn `hideOverlayText` hoặc metadata bìa thật.
  3. **Chưa hỗ trợ lớp phủ hiệu ứng (Book Effects Layers)**: Component hiện trả về cấu trúc phẳng, chưa có slot cho foil mask, holographic shimmer, emboss map hay particle overlay.

### 2.4 `src/components/BookDetailModal.tsx` (198 dòng)
- **Chức năng thực tế**: Hiển thị chi tiết sách bằng hiệu ứng `clip-path: circle()` từ CSS `.detail`, cho phép chuyển trạng thái (`Muốn đọc`, `Đang đọc`, `Đã đọc`), đánh giá 1–5 sao, tải EPUB (`exportBookToEpub`), mở đọc (`BookReader`), nghe sách nói (`AudiobookModal`), xóa sách cá nhân.
- **Vấn đề phát hiện**:
  1. Logo vẫn hiển thị `"Khoaverse / SINCE 2026"` (dòng 75–77).
  2. `useEffect` reset `epubState` (dòng 29–32) chỉ phụ thuộc `[book?.bookId]` — nếu 2 sách cá nhân ngẫu nhiên trùng `bookId` (do `9000 + Math.random()*90000`) hoặc đổi sang sách cùng `bookId`, state không reset; nên phụ thuộc `book?.personalId` cùng `book?.bookId`.
  3. Xóa sách cá nhân (dòng 125) thực thi ngay lập tức không có hộp thoại xác nhận, dễ bấm nhầm trên mobile.
  4. Chưa hiển thị thông số kỹ thuật sách (số trang, dung lượng, trạng thái đồng bộ cloud, hoặc nút tùy chỉnh hiệu ứng bìa sách).

### 2.5 `src/components/BookReader.tsx` (764 dòng)
- **Chức năng thực tế**:
  - Phân trang động cho văn bản theo `charsPerPage` dựa trên `fontSize` (13–24px) và `isMobile` (`<768px`).
  - Render PDF bằng `pdfjs-dist` (`PdfCanvasPage`, dòng 106–150) ở chế độ xem PDF gốc hoặc chuyển sang `"Chế độ chữ"` (`pdfTextMode`).
  - Desktop hiển thị 2 trang (`two`), mobile hiển thị 1 trang (`one`), hỗ trợ vuốt ngang (`touchStartRef`) và phím mũi tên.
  - Lưu vị trí trang (`kv-prog-v1:`), ghi nhận 5 sách gần đây (`reader-recent-books-v1`), đếm giây đọc thực tế khi tab visible (`addDailyReadingSeconds`), tạo/xóa bookmark (`kv-bm-v1:`), tạo/xóa highlight (`kv-hl-v1:`), sao chép đoạn chọn, hiệu ứng đèn đọc chuột trong Dark mode (`--lamp-x`, `--lamp-y`).
- **Vấn đề & Lỗi thực tế được xác minh trong mã nguồn**:
  1. **Highlight KHÔNG hiển thị trên trang sách (`renderPageContent`, dòng 369–378)**: Khi người dùng bôi đen văn bản và chọn màu, highlight chỉ được lưu vào `localStorage` và hiển thị trong tab `Highlight` của Drawer (dòng 668–708). Khi render đoạn văn `<p>{para}</p>` (dòng 373–376), **không hề có logic tô màu nội tuyến** đoạn văn bản đã highlight!
  2. **Vấn đề `useEffect` lưu tiến độ (dòng 212–222)**: Dependency array gọi hàm `alignedIndexKey(safePageIdx, isMobile)` trực tiếp trong mảng deps (không chuẩn React/ESLint hooks) và thiếu `book`, `onProgressStatus`, `onRecordRecent`, `step`. Ngoài ra, nếu sách chỉ có 1 hoặc 2 trang (`aligned + step >= pages.length`), mở sách lên lập tức bị đánh dấu `done` (Đã đọc) ngay cả khi chưa đọc!
  3. **`PdfCanvasPage` không responsive khi resize cửa sổ (dòng 125–142)**: Chỉ đọc `canvas.parentElement?.clientWidth` khi `pdfDoc` hoặc `pageNum` đổi. Khi xoay màn hình điện thoại (portrait ↔ landscape) hoặc đổi kích thước cửa sổ PC, canvas PDF giữ nguyên kích thước cũ hoặc bị cắt/mờ (thiếu `devicePixelRatio` scaling cho màn hình Retina/mobile HiDPI).
  4. **Chưa hỗ trợ EPUB Reader thật**: Không có parser XHTML/CSS/ảnh cho file `.epub`.
  5. **Hết sách**: Hiện dòng chữ thương hiệu cũ `"Hết sách — Cảm ơn bạn đã đọc cùng Khoaverse."` (dòng 435).

### 2.6 `src/components/PersonalLibrarySheet.tsx` (241 dòng)
- **Chức năng thực tế**: Cho phép chọn tệp từ thiết bị, đọc PDF bằng `pdfjs-dist`, chụp trang 1 làm thumbnail JPEG (`quality 0.82`), trích xuất văn bản, lưu vào IndexedDB (`khoaverse-personal-db`).
- **Vấn đề & Lỗi thực tế được xác minh trong mã nguồn**:
  1. **KHÔNG hỗ trợ tải lên EPUB (dòng 205)**: Input chỉ `accept=".pdf,.txt,.md,application/pdf,text/plain"`. Nếu người dùng bỏ lọc file hệ thống và chọn `.epub`, code rơi vào nhánh `else` (dòng 128–129) và gọi `await file.text()` trên file ZIP nhị phân → tạo sách rác ký tự nhị phân!
  2. **Giới hạn cứng 120 trang khi trích text PDF (dòng 89)**: `const extractLimit = Math.min(pageCount, 120);` — mọi trang từ 121 trở đi không có nội dung trong `chapters[i]`, khiến `"Chế độ chữ"` và Sách nói TTS đều rỗng từ trang 121 trở đi.
  3. **Chụp bìa PDF trang 1 có thể lỗi với PDF lớn hoặc font nhúng thiếu, và lưu trực tiếp `ArrayBuffer` toàn bộ PDF vào IndexedDB** mà không kiểm tra dung lượng/quota trình duyệt (dễ crash Safari/mobile nếu file >50–100MB).
  4. **Chưa có khái niệm `owner_id` / quyền sở hữu / bảo mật / đồng bộ Supabase Storage**.

### 2.7 `src/components/BottomDock.tsx` (642 dòng)
- **Chức năng thực tế**: Thanh dock nổi chứa: ô tìm kiếm chuẩn hóa tiếng Việt (`normalizeVi`), nút đổi theme, nút Lite/Full, mở Audiobook, lịch sử 5 sách gần đây, bộ lọc (trạng thái, số sao tối thiểu, tác giả, chọn ngẫu nhiên), trình phát nhạc nền + thêm MP3, nút `"＋ Yêu cầu sách"`.
- **Vấn đề phát hiện**:
  1. **Rò rỉ bộ nhớ ObjectURL (dòng 122)**: `handleMp3Upload` gọi `URL.createObjectURL(f)` nhưng không bao giờ gọi `URL.revokeObjectURL(...)` khi đổi danh sách hoặc unmount. Nhạc custom MP3 cũng biến mất sau khi F5 vì không lưu trữ.
  2. **Form `"Yêu cầu thêm sách"` chỉ lưu cục bộ (`localStorage`, dòng 175–184)**: Không có API backend nào nhận yêu cầu từ người dùng; thông báo ghi rõ `"trên thiết bị này"`.
  3. **Bộ lọc (`filterState`) chỉ làm mờ (`.dim`) trên kệ 3D**, không thu gọn kệ hoặc sắp xếp theo tiêu chí.

### 2.8 `src/components/AudiobookModal.tsx` (258 dòng)
- **Chức năng thực tế**: Sử dụng `window.speechSynthesis` của trình duyệt để đọc text từng chương, hỗ trợ tốc độ `0.85x–1.3x` và hẹn giờ tắt `15/30/60` phút.
- **Vấn đề phát hiện**:
  1. **Phụ thuộc hoàn toàn Web Speech API của OS/trình duyệt**: Nhiều thiết bị Android/desktop/iOS webview không có sẵn voice `vi-VN` hoặc phát âm sai; `getVoices()` thường trả về mảng rỗng ở lần gọi đầu trên Chrome nếu chưa lắng nghe sự kiện `voiceschanged`.
  2. **Nút/nhãn `"PRE-ORDER tài khoản sách nói"` & `"Pre-order 2026"` (dòng 250–253)**: Chỉ là văn bản tĩnh không có chức năng đặt trước hay tích hợp AI studio voice thật.
  3. **Trùng `bookId` tiềm ẩn**: Selector `<select value={activeBook.bookId}>` (dòng 149) dùng `bookId` số nguyên; nếu 2 sách cá nhân trùng `bookId` ngẫu nhiên hoặc sách có 0 trang text, chọn nhầm.

### 2.9 `src/components/KhoaKhoaBubble.tsx` (223 dòng)
- **Chức năng thực tế**: Bong bóng mascot kéo thả được (có phân biệt drag vs click), cho phép chọn 1 trong 6 tâm trạng để chạy hiệu ứng roll ngẫu nhiên và đề xuất 1 cuốn sách công khai khớp `moods`.
- **Vấn đề phát hiện**: Mang thương hiệu và ảnh avatar `KhoaKhoa` (`Khoaverse`), chỉ lọc trên tập `CATALOG_BOOKS` (34 sách mẫu).

### 2.10 `src/components/DonateModal.tsx` (77 dòng)
- **Chức năng thực tế**: Mở modal glassmorphism khi bấm `"Ủng hộ web phát triển"`.
- **Vấn đề phát hiện**: **Hoàn toàn là UI minh họa (Stub)**. Mã QR trong SVG (dòng 38–67) là các khối hình chữ nhật vẽ tay tĩnh có chữ `"KV"` ở giữa, **không thể quét để chuyển khoản** vì không mã hóa chuẩn VietQR/EMVCo nào.

---

## 3. Kiểm toán hệ thống đọc sách (Reading System Audit)

| Thành phần | Trạng thái thực tế | Chi tiết kỹ thuật & Giới hạn |
|---|---|---|
| **PDF.js (`pdfjs-dist` v6.5.438)** | **Hoạt động** | Render canvas PDF theo trang (`PdfCanvasPage`), cấu hình worker đúng chuẩn Vite (`new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)`). Thiếu HiDPI `devicePixelRatio` và chưa re-render khi resize. |
| **Hỗ trợ đọc & tải EPUB** | **Chỉ xuất (Export), KHÔNG hỗ trợ tải lên/đọc** | `epubExport.ts` dùng `JSZip` đóng gói văn bản thành `.epub` tải về được. Tuy nhiên `PersonalLibrarySheet.tsx` chưa đọc/giải nén `.epub` và `BookReader.tsx` chưa parse XHTML/spine của EPUB. |
| **Lật trang & Điều hướng** | **Hoạt động** | 2 trang trên desktop, 1 trang trên mobile (`<768px`), animation CSS `flip-anim-next`/`prev`, vuốt cảm ứng mobile, phím mũi tên `←/→`, `Esc` thoát, thanh tiến độ trên cùng, mục lục nhảy trang. |
| **Bookmarks (Dấu trang)** | **Hoạt động (Local)** | Lưu theo sách vào `localStorage` (`kv-bm-v1:{bookKey}`), thêm/xóa và nhảy thẳng đến trang đã đánh dấu. |
| **Highlights (Tô sáng)** | **Hoạt động một phần (Lỗi hiển thị)** | Lưu được đoạn text bôi đen kèm màu (`amber`, `sky`, `rose`, `mint`) vào `localStorage` (`kv-hl-v1:{bookKey}`) và xem/xóa trong Drawer. **Chưa render highlight trực tiếp lên nội dung đoạn văn khi đọc**, và chưa hoạt động trên PDF canvas gốc (chỉ hoạt động ở chế độ text/catalog). |
| **Tiến độ & Thống kê đọc** | **Hoạt động (Local)** | Lưu vị trí trang (`kv-prog-v1:`), lịch sử 5 sách gần đây (`reader-recent-books-v1`), đếm giây đọc hàng ngày & chuỗi ngày liên tục (`tk-read-daily-v1`). Chưa đồng bộ cloud/Supabase. |
| **Nội dung sách thật** | **Chỉ là dữ liệu mẫu / trích đoạn ngắn** | 34 sách trong `CATALOG_BOOKS` đều dùng `makeLiteraryChapters()` với 1–3 chương trích đoạn ngắn (mỗi chương vài đoạn văn giới thiệu), **không phải toàn văn sách thật**. Chỉ sách người dùng tự tải PDF/TXT mới chứa nội dung đầy đủ. |

---

## 4. Kiểm toán 3D Engine & Khả năng mở rộng Book Effects Engine

- **Cấu trúc sách 3D (`Shelf3D.tsx` + `index.css`)**:
  - Sách 3D là khối hộp CSS 3D 6 mặt (`sp`, `cv`, `bk`, `lf`, `tp`, `bt`) với tỷ lệ `H`, độ dày gáy `ws = max(26, H * 0.145)`, chiều rộng bìa `d = H * 0.68`.
  - **Phối cảnh**: `.shelf` dùng `perspective: 1500px`, `.stage` xoay theo con trỏ chuột (`rotateX`, `rotateY`).
  - **Cover rendering & Texture**: Chỉ có màu nền phẳng `--c1`, ảnh bìa hoặc SVG motif, gradient bóng gáy tĩnh và lớp gloss trượt `--gx`/`--gl` trên `.cv::before`.
  - **Hover / Drag / Selection / Rotation / Animation**:
    - Hover làm sách nhô lên (`p.lift[v]`) và hiện thẻ `#kv-peek` trên desktop (`>=768px`).
    - Drag con trỏ / cảm ứng và lăn chuột cập nhật `p.T` rồi snap về số nguyên (`Math.round(p.T)`).
    - Sách đang chọn ở tâm (`p.pr[v] -> 1`) tự xoay `-90deg` quanh trục Y để lộ mặt bìa `.cv` kèm nghiêng nhẹ `-4.2deg` trục Z và phản hồi nghiêng 3D theo chuột (`p.tX`, `p.tY`).
- **Đánh giá khả năng mở rộng thành Book Effects Engine của SAVIE**:
  - **Điểm mạnh**: Kiến trúc CSS 3D + vòng lặp `requestAnimationFrame` sẵn có biến điều khiển liên tục theo góc nghiêng chuột (`p.tX`, `p.tY`, `p.TT`, `o` = mức độ mở sách) — rất thuận lợi để truyền CSS custom properties (`--tilt-x`, `--tilt-y`, `--pointer-u`, `--pointer-v`, `--time`, `--active-ratio`) xuống từng cuốn sách mà không cần re-render React.
  - **Điểm hạn chế cần nâng cấp trong tương lai**:
    1. Thiếu lớp phủ chuyên biệt (`EffectLayerStack`) bên trong `.cv` và `.sp` cho ánh kim (metallic foil), holographic dispersion (`mix-blend-mode: color-dodge` + conic/linear spectrum), dập nổi (emboss/bevel highlight), vân giấy/vải/da (paper/linen/leather noise texture) và hệ thống hạt sáng/fantasy particles.
    2. Hiện chưa có schema cấu hình hiệu ứng theo từng cuốn sách (`BookEffectsConfig`).
    3. Cần bổ sung **DOM Virtualization** (chỉ mount sách trong cửa sổ hiển thị ±k cuốn) và hệ thống **Quality Tier (`off` | `lite` | `standard` | `ultra`)** để đảm bảo GPU mobile không quá tải khi bật đồng thời nhiều hiệu ứng.

---

## 5. Kiểm toán dữ liệu (Data Audit)

| Nguồn lưu trữ | Khóa / Bảng | Phân loại dữ liệu | Ghi chú |
|---|---|---|---|
| **Static Bundle** (`src/data/books.ts`) | `CATALOG_BOOKS` (34 cuốn), `BUILTIN_TRACKS` (3 bài) | **Dữ liệu mẫu (Sample/Seed)** | Cần đánh dấu rõ là dữ liệu catalog mẫu hoặc chuyển sang bảng `books` trên Supabase khi triển khai thật. |
| **LocalStorage** | `kv-book-meta-v1` | **Dữ liệu người dùng (Local)** | Trạng thái đọc (`want`/`reading`/`done`) & rating sao theo `bookKey`. |
| **LocalStorage** | `kv-prog-v1:{bookKey}` | **Dữ liệu người dùng (Local)** | Chỉ số trang đang đọc dở. |
| **LocalStorage** | `kv-bm-v1:{bookKey}`, `kv-hl-v1:{bookKey}` | **Dữ liệu người dùng (Local)** | Mảng bookmark và highlight theo từng sách. |
| **LocalStorage** | `reader-recent-books-v1`, `tk-read-daily-v1` | **Dữ liệu người dùng (Local)** | Tối đa 5 sách gần đây; tổng số giây đọc theo ngày `YYYY-MM-DD`. |
| **LocalStorage** | `kv-book-requests-v1` | **Dữ liệu cục bộ (Chưa có server)** | Lịch sử form yêu cầu thêm sách — không gửi đi đâu. |
| **LocalStorage** | `library-color-mode-v1`, `kv-lite-v1`, `kv-reader-font-v1` | **Tùy chọn giao diện (Preferences)** | Theme sáng/tối, chế độ Lite, cỡ chữ đọc (13–24px). |
| **IndexedDB** | DB `khoaverse-personal-db`, Store `personal-books` | **Dữ liệu tệp người dùng (Local)** | Lưu metadata, `chapters`, `coverDataUrl` (base64 JPEG) và `pdfBuffer` (`ArrayBuffer`). Hoàn toàn mất nếu xóa dữ liệu trình duyệt, không có `owner_id`, không đồng bộ đa thiết bị. |

---

## 6. Kiểm toán thư viện phụ thuộc (Dependency Audit — `package.json`)

| Gói | Phiên bản khai báo | Tình trạng sử dụng thực tế | Đánh giá & Rủi ro |
|---|---|---|---|
| `react`, `react-dom` | `^19.0.1` | Đang dùng | Phiên bản React 19 mới nhất; giữ nguyên theo định hướng. |
| `vite`, `@vitejs/plugin-react` | `^8.3.0`, `^6.1.1` | Đang dùng | Vite 8 là bản rất mới (major mới), cần kiểm tra tương thích khi cài thêm plugin PWA hoặc thư viện EPUB cũ. |
| `typescript` | `^7.0.2` | Đang dùng (`npm run lint`) | TypeScript 7 (`^7.0.2`), cần lưu ý các breaking changes hoặc độ ổn định IDE/plugin khi mở rộng. |
| `@tailwindcss/vite`, `tailwindcss` | `^4.3.3` | Đang dùng | Tailwind CSS v4 cấu hình chuẩn `@import "tailwindcss";`. |
| `autoprefixer` | `^10.4.21` (devDep) | **Dư thừa** | `@tailwindcss/vite` v4 tự xử lý vendor prefix qua Lightning CSS; không có `postcss.config`. |
| `lucide-react` | `^0.546.0` | Đang dùng | Bộ icon chuẩn, nhẹ, tree-shakeable. |
| `pdfjs-dist` | `^6.5.438` | Đang dùng | PDF.js v6 mới nhất; cần chú ý hỗ trợ iOS Safari/Android WebView cũ (ESM worker & top-level await / Promise.withResolvers). |
| `jszip` | `^3.10.2` | Đang dùng (`epubExport.ts`) | Có thể tái sử dụng để đọc cấu trúc `.epub` hoặc kết hợp thư viện EPUB chuyên dụng. |
| `@google/genai` | `^2.4.0` | **Không sử dụng (Unused)** | Chưa có import nào trong `src/`. Nằm trong `dependencies` do template AI Studio mặc định. |
| `express`, `@types/express`, `dotenv`, `tsx` | `^4.21.2`, `^17.2.3`, `^4.21.0` | **Không sử dụng (Unused)** | Không có file `server.ts` nào trong dự án. Hiện tại là SPA thuần client. |
| `esbuild` | `^0.25.0` (devDep) | Phụ thuộc nền Vite | Không gọi trực tiếp. |
| **Thiếu cho mục tiêu SAVIE** | — | Chưa cài đặt | `@supabase/supabase-js` (Supabase Auth/DB/Storage), thư viện đọc EPUB (ví dụ `epubjs` hoặc bộ parse OPF/XHTML trên `jszip` + `DOMPurify` để chống XSS từ XHTML trong file EPUB lạ!). |

---

## 7. Đề xuất sửa chữa các lỗi hiện có (Ghi nhận cho các giai đoạn sau — chưa thực hiện)

1. **Sửa hiển thị Highlight nội tuyến trong `BookReader.tsx`**: Tách đoạn văn theo vị trí/chuỗi khớp của `highlights` thuộc trang/chương hiện tại để bọc `<mark>` đúng màu.
2. **Sửa lỗi nhận nhầm file `.epub` thành text và bỏ giới hạn cứng 120 trang trong `PersonalLibrarySheet.tsx`**: Chỉ chấp nhận định dạng hợp lệ theo phần mở rộng & magic bytes; xử lý trích xuất text theo batch/lười (lazy per-page) thay vì cắt ở trang 120; kiểm tra giới hạn dung lượng tệp trước khi nạp vào RAM/IndexedDB.
3. **Sửa `PdfCanvasPage` responsive & HiDPI**: Dùng `ResizeObserver` và nhân `window.devicePixelRatio` lên canvas backing store để nét trên điện thoại màn hình mật độ điểm ảnh cao.
4. **Sửa logic đánh dấu `done` ở `BookReader.tsx`**: Không tự động đánh dấu `done` ngay khi mở sách ít trang; chỉ đánh dấu khi người dùng thực sự chuyển tới trang cuối hoặc cuộn hết trang. Fix dependency array của `useEffect` bằng biến `alignedIdx`.
5. **Sửa `handleMp3Upload` rò rỉ bộ nhớ & `handleJumpToBook` race condition**: Thu hồi `URL.revokeObjectURL` khi gỡ track/unmount; giải quyết jump index qua effect đồng bộ an toàn.
6. **Thay thế `DonateModal` QR giả & nhãn `Pre-order 2026` tĩnh**: Gỡ bỏ hoặc thay bằng tính năng thực tế thuộc hệ sinh thái **SAVIE** ở các giai đoạn sau.
7. **Làm sạch dependencies & chuẩn hóa tên thương hiệu sang SAVIE**: Dọn bỏ các gói backend/AI thừa nếu chưa cần server Express, chuẩn hóa prefix lưu trữ từ `kv-`/`khoaverse-` sang `savie-` (kèm migration dữ liệu cũ nếu cần).
