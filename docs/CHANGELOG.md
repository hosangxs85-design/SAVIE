# CHANGELOG — SAVIE

## [2.0.0] — SAVIE V2.0 Core Experience Rebuild

### Tái xây dựng cốt lõi (Core Rebuild)
- **Kiến trúc & Giao diện SAVIE Blue**: Thay thế hoàn toàn giao diện Khoaverse cũ bằng thiết kế SAVIE (`SavieHeader`, `SavieLogo`, token `#1D4ED8`, 3 chế độ giao diện `Sáng` / `Giấy` / `Tối`).
- **Hệ thống tài khoản Supabase thật**: Triển khai `authService.ts`, `profileService.ts`, `AuthView.tsx`, `SocialAuthButtons.tsx`, `AccountView.tsx` hỗ trợ Email/Password, Google & Facebook OAuth, xác minh email, quên/đặt lại mật khẩu, hồ sơ và đồng bộ sách/tiến độ.
- **Kệ sách 3D Three.js chân thực (`LibraryShelf3D.tsx`)**: Xây dựng kệ sách WebGL 3D đa tầng, mô hình sách 6+ mặt có gáy/bìa/khối giấy/headband, hover nổi nhẹ, rút sách ra vùng tiền cảnh kèm hiệu ứng dạt sách bên cạnh, xoay 360°, thu phóng và trả sách về đúng khe kệ.
- **Book Detail Studio (`BookDetailStudio.tsx`)**: Thiết kế trang chi tiết 2 cột với bộ soi sách 3D 6 mặt tương tác, preset góc nhìn (`Bìa trước`, `Gáy sách`, `Bìa sau`, `Cạnh giấy`), minh bạch nguồn gốc bìa, trạng thái đọc, đánh giá sao và nút tải xuống có kiểm soát quyền.
- **Trình đọc sách mở 3D SAVIE (`SavieReader3D.tsx`)**: Xây dựng không gian đọc mở từ bìa 3D, lật trang 2 mặt trên PC và 1 mặt trên di động, hỗ trợ kéo mép lật trang trực tiếp; tách riêng `pdfEngine.ts` (hiển thị nguyên bản đúng tỷ lệ kèm LRU cache) và `epubEngine.ts` (giải nén OPF/Spine + DOMPurify).

### Loại bỏ từ phiên bản cũ
- Xóa `DonateModal.tsx`, `AudiobookModal.tsx`, `KhoaKhoaBubble.tsx`, `BottomDock.tsx`, `ambientAudio.ts`, `Shelf3D.tsx`, `BookCoverArtwork.tsx`, `BookDetailModal.tsx`, `BookReader.tsx`, `PersonalLibrarySheet.tsx`, `storage.ts`, `epubExport.ts`.

---

## [0.1.0-audit] — Phase 0: Complete Source Code Audit & Architecture Foundation
- Hoàn tất kiểm toán source code Khoaverse baseline và thiết kế kiến trúc Supabase/SAVIE ban đầu.
