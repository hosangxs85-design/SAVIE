import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Compass,
  FileUp,
  Library,
  Search,
  Sparkles,
} from 'lucide-react';
import { TAB_GROUPS } from '../../data/books';
import { useAuth } from '../../context/AuthContext';
import { resolvePublicDisplayName } from '../../lib/identity';
import { formatFileSize } from '../../lib/vietnamese';
import type { SavieBook, SavieReadingProgress } from '../../types/savie';
import type { CategoryFilterId } from '../shelf/LibraryShelf3D';
import { BookCoverCornerBadges } from '../common/BookStatusBadges';
import { SavieButton, SavieEmptyState } from '../common/SavieUI';

interface SavieHomeViewProps {
  publicBooks: SavieBook[];
  personalBooks: SavieBook[];
  progressMap: Record<string, SavieReadingProgress>;
  onEnterShelf: (opts?: { category?: CategoryFilterId; query?: string }) => void;
  onOpenDetail: (book: SavieBook) => void;
  onStartReading: (book: SavieBook) => void;
  onOpenUpload: () => void;
  onGoAccount: () => void;
}

const BookCoverCard: React.FC<{
  book: SavieBook;
  progress?: SavieReadingProgress;
  onOpenDetail: (book: SavieBook) => void;
}> = ({ book, progress, onOpenDetail }) => (
  <button
    type="button"
    onClick={() => onOpenDetail(book)}
    className="group text-left bg-[var(--savie-surface)] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 hover:border-blue-600/70 transition-all hover:-translate-y-0.5 flex flex-col"
  >
    <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden mb-3 shadow-sm bg-slate-100 dark:bg-slate-900">
      <BookCoverCornerBadges progress={progress} />
      {book.frontCoverUrl ? (
        <img
          src={book.frontCoverUrl}
          alt={`Bìa xuất bản ${book.title}`}
          loading="lazy"
          className="w-full h-full object-contain bg-slate-950/5 dark:bg-slate-950/40 group-hover:scale-[1.02] transition-transform duration-300"
        />
      ) : (
        <div
          className="w-full h-full p-4 flex flex-col justify-between text-center border border-dashed border-white/25"
          style={{ backgroundColor: book.primaryColor, color: book.secondaryColor }}
        >
          <span className="text-[10px] uppercase tracking-wider opacity-75">
            Chưa có bìa xác thực
          </span>
          <span className="font-savie-serif text-base font-semibold leading-snug line-clamp-3">
            {book.title}
          </span>
          <span className="text-[11px] opacity-80 truncate">{book.author}</span>
        </div>
      )}
      {progress && progress.progressPercent > 0 && (
        <div className="absolute inset-x-0 bottom-0 h-1 bg-black/25">
          <div
            className="h-full bg-blue-500"
            style={{ width: `${Math.min(100, progress.progressPercent)}%` }}
          />
        </div>
      )}
    </div>

    <h3 className="font-savie-serif text-sm font-semibold text-slate-900 dark:text-white line-clamp-1 group-hover:text-blue-700 dark:group-hover:text-blue-400">
      {book.title}
    </h3>
    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{book.author}</p>
    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 truncate">
      {book.canRead ? 'Toàn văn hợp pháp' : 'Thông tin thư mục'}
      {book.publishedYear ? ` · ${book.publishedYear}` : ''}
    </p>
  </button>
);

export const SavieHomeView: React.FC<SavieHomeViewProps> = ({
  publicBooks,
  personalBooks,
  progressMap,
  onEnterShelf,
  onOpenDetail,
  onStartReading,
  onOpenUpload,
  onGoAccount,
}) => {
  const { user, profile } = useAuth();
  const [searchInput, setSearchInput] = useState('');

  const allBooks = useMemo(
    () => [...publicBooks, ...personalBooks],
    [personalBooks, publicBooks]
  );

  const bookLookup = useMemo(() => {
    const map = new Map<string, SavieBook>();
    for (const b of allBooks) map.set(b.bookKey, b);
    return map;
  }, [allBooks]);

  const currentlyReading = useMemo(() => {
    return Object.values(progressMap)
      .filter((p) => p.status === 'reading' || (p.currentPage > 1 && p.status !== 'done'))
      .sort((a, b) => new Date(b.lastReadAt).getTime() - new Date(a.lastReadAt).getTime())
      .slice(0, 4);
  }, [progressMap]);

  const featuredBooks = useMemo(() => {
    const withCover = publicBooks.filter((b) => Boolean(b.frontCoverUrl));
    const others = publicBooks.filter((b) => !b.frontCoverUrl);
    return [...withCover, ...others].slice(0, 10);
  }, [publicBooks]);

  const displayName = user && profile ? resolvePublicDisplayName(profile) : 'Độc giả SAVIE';
  const usernameHandle = user && profile?.username ? `@${profile.username}` : null;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onEnterShelf({ category: 0, query: searchInput.trim() });
  };

  return (
    <main className="flex-1 pb-24 md:pb-16">
      {/* Editorial Hero Section */}
      <section className="px-4 md:px-8 pt-6 md:pt-10 pb-8 max-w-6xl mx-auto">
        <div className="rounded-3xl bg-gradient-to-br from-[#0F2654] via-[#183B82] to-[#1D4ED8] text-white p-6 md:p-10 shadow-xl overflow-hidden relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-100">
                <Sparkles className="w-4 h-4 text-blue-200" />
                <span>
                  Xin chào, <strong className="text-white">{displayName}</strong>
                  {usernameHandle ? ` (${usernameHandle})` : ''}
                </span>
              </div>

              <h1 className="font-savie-serif text-3xl sm:text-4xl md:text-[42px] font-semibold leading-[1.15] tracking-tight">
                SAVIE – Thư viện mở
              </h1>

              <p className="text-sm sm:text-base text-blue-100/90 max-w-xl leading-relaxed">
                Một kho sách thống nhất hỗ trợ đọc 2D gọn gàng, tủ sách 3D tương tác và không gian
                trưng bày sách 3D trực quan, lưu tiến độ và tải lên PDF / EPUB riêng tư.
              </p>

              {/* Search Direct-to-Library */}
              <form
                onSubmit={handleSearchSubmit}
                className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-1"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Tìm tên sách, tác giả, thể loại…"
                    aria-label="Tìm kiếm sách SAVIE"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                  />
                </div>
                <button
                  type="submit"
                  className="h-11 px-5 rounded-xl bg-blue-950 hover:bg-slate-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer"
                >
                  <span>Tìm trong thư viện</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onEnterShelf({ category: 0 })}
                  className="min-h-[44px] px-5 rounded-xl bg-white text-blue-900 hover:bg-blue-50 text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  <span>Khám phá Thư viện</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="min-h-[44px] px-5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <FileUp className="w-4 h-4" />
                  <span>Tải PDF / EPUB cá nhân</span>
                </button>
              </div>
            </div>

            {/* Interactive Shelf Preview Stack */}
            <div className="lg:col-span-5 flex flex-col items-center lg:items-end justify-center">
              <div className="w-full max-w-sm rounded-2xl bg-slate-950/35 border border-white/15 p-5">
                <div className="flex items-center justify-between text-xs text-blue-100 mb-4">
                  <span className="font-semibold flex items-center gap-1.5">
                    <Library className="w-4 h-4" />
                    <span>Thư viện SAVIE</span>
                  </span>
                  <span>{allBooks.length} đầu sách sẵn sàng</span>
                </div>

                {/* Tactile Spine Mini-Shelf Showcase */}
                <div
                  onClick={() => onEnterShelf({ category: 0 })}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onEnterShelf({ category: 0 });
                  }}
                  aria-label="Mở thư viện SAVIE"
                  className="h-44 px-3 pt-4 pb-2 rounded-xl bg-gradient-to-b from-slate-900/60 to-slate-950/80 border-b-8 border-[#7C5438] flex items-end justify-center gap-1.5 cursor-pointer group"
                >
                  {publicBooks.slice(0, 9).map((b, idx) => (
                    <div
                      key={b.bookKey}
                      className="rounded-t-sm shadow-md transition-transform duration-200 group-hover:translate-y-[-3px] flex items-center justify-center px-1 overflow-hidden"
                      style={{
                        width: `${22 + (idx % 3) * 5}px`,
                        height: `${112 + (idx % 4) * 10}px`,
                        backgroundColor: b.primaryColor,
                        color: b.secondaryColor,
                      }}
                      title={`${b.title} — ${b.author}`}
                    >
                      <span className="[writing-mode:vertical-rl] rotate-180 text-[9px] font-medium truncate max-h-24 opacity-90">
                        {b.title}
                      </span>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-blue-100/80 text-center mt-3">
                  Hỗ trợ 2D tiêu chuẩn · Tủ sách 3D · Trưng bày sách 3D (PC)
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Category Shelves */}
      <section className="px-4 md:px-8 pb-8 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-savie-serif text-lg font-semibold text-slate-900 dark:text-white">
            Danh mục thư viện
          </h2>
          <button
            type="button"
            onClick={() => onEnterShelf({ category: 0 })}
            className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
          >
            <span>Mở toàn bộ thư viện</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {TAB_GROUPS.map((tab) => {
            const count =
              tab.id === 0
                ? allBooks.length
                : tab.id === 5
                  ? personalBooks.length
                  : publicBooks.filter((b) => b.categoryGroup === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onEnterShelf({ category: tab.id })}
                className="text-left p-3.5 rounded-2xl bg-[var(--savie-surface)] border border-slate-200/80 dark:border-slate-800 hover:border-blue-600 transition-colors"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {tab.label}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {count} tác phẩm
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Currently Reading Section */}
      {currentlyReading.length > 0 && (
        <section className="px-4 md:px-8 pb-10 max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              <span>Đang đọc gần đây</span>
            </h2>
            <button
              type="button"
              onClick={onGoAccount}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
            >
              Xem lịch sử đọc
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {currentlyReading.map((entry) => {
              const matched = bookLookup.get(entry.bookKey);
              return (
                <div
                  key={entry.bookKey}
                  className="p-4 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-savie-serif text-base font-semibold text-slate-900 dark:text-white truncate">
                      {entry.bookTitle}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {entry.bookAuthor} · Trang {entry.currentPage}/{entry.totalPages} (
                      {entry.progressPercent}%)
                    </p>
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-700 dark:bg-blue-500 rounded-full"
                        style={{ width: `${Math.min(100, Math.max(4, entry.progressPercent))}%` }}
                      />
                    </div>
                  </div>
                  {matched && (
                    <SavieButton size="sm" onClick={() => onStartReading(matched)}>
                      Đọc tiếp
                    </SavieButton>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured & Curated Shelf Grid */}
      <section className="px-4 md:px-8 pb-10 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white">
              Tuyển chọn nổi bật trên SAVIE
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chọn bất kỳ tác phẩm nào để xoay 6 mặt bìa 3D hoặc bắt đầu đọc ngay.
            </p>
          </div>
          <SavieButton variant="secondary" size="sm" onClick={() => onEnterShelf({ category: 0 })}>
            Mở Thư viện
          </SavieButton>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {featuredBooks.map((book) => (
            <BookCoverCard
              key={book.bookKey}
              book={book}
              progress={progressMap[book.bookKey]}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </div>
      </section>

      {/* Personal Private Library Section */}
      <section className="px-4 md:px-8 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <BookMarked className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              <span>Tủ sách PDF / EPUB cá nhân</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chỉ bạn mới có quyền xem và đọc các tệp sách riêng tư của mình.
            </p>
          </div>
          <SavieButton size="sm" onClick={onOpenUpload}>
            <FileUp className="w-4 h-4" />
            <span>Tải sách lên</span>
          </SavieButton>
        </div>

        {personalBooks.length === 0 ? (
          <SavieEmptyState
            title="Tủ sách cá nhân của bạn đang trống"
            description="Tải lên tệp PDF hoặc EPUB để tự động tạo mô hình sách 3D đặt lên kệ riêng và đọc ở chế độ mở trang."
            action={
              <SavieButton size="sm" onClick={onOpenUpload}>
                <FileUp className="w-4 h-4" />
                <span>Thêm PDF / EPUB đầu tiên</span>
              </SavieButton>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {personalBooks.slice(0, 6).map((book) => (
              <div
                key={book.bookKey}
                className="p-4 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
              >
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    {book.format.toUpperCase()} · {book.dataSource === 'supabase_db' ? 'Riêng tư đám mây' : 'Lưu cục bộ'}
                  </span>
                  <h3 className="font-savie-serif text-base font-semibold text-slate-900 dark:text-white mt-1 line-clamp-1">
                    {book.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {book.author} · {book.pageCount || '—'} trang · {formatFileSize(book.fileSizeBytes)}
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <SavieButton size="sm" onClick={() => onStartReading(book)}>
                    Đọc ngay
                  </SavieButton>
                  <SavieButton variant="secondary" size="sm" onClick={() => onOpenDetail(book)}>
                    Xem 3D
                  </SavieButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};
