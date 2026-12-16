import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Compass, RefreshCw, ShieldCheck } from 'lucide-react';
import { BookCardSkeleton } from '../components/common/BookCardSkeleton';
import { getCoverSourceLabel, SavieBookCover } from '../components/common/SavieBookCover';
import type { BookDataOrigin, SavieBook, SavieRoute } from '../types/savie';

interface HomePageProps {
  books: SavieBook[];
  origin: BookDataOrigin;
  notice: string | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectBook: (book: SavieBook) => void;
  onNavigate: (route: SavieRoute) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  books,
  origin,
  notice,
  loading,
  error,
  onRetry,
  onSelectBook,
  onNavigate,
}) => {
  const [selectedGenre, setSelectedGenre] = useState<string>('all');

  const featuredBooks = useMemo(() => {
    const flagged = books.filter((b) => b.isFeatured);
    return (flagged.length >= 4 ? flagged : books).slice(0, 4);
  }, [books]);

  const heroShowcaseBooks = useMemo(() => books.slice(0, 3), [books]);

  const genres = useMemo(() => {
    const list = Array.from(new Set(books.map((b) => b.genre).filter(Boolean)));
    return list.slice(0, 5);
  }, [books]);

  const libraryPreview = useMemo(() => {
    const filtered =
      selectedGenre === 'all' ? books : books.filter((b) => b.genre === selectedGenre);
    return filtered.slice(0, 8);
  }, [books, selectedGenre]);

  return (
    <div className="savie-page-enter">
      {/* 1. Khu vực giới thiệu (Hero Editorial + 3D Book Showcase) */}
      <section className="border-b border-[var(--savie-border)] bg-[var(--savie-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold tracking-widest uppercase text-[var(--savie-blue)]">
              SAVIE Reading · Nền tảng đọc sách số
            </p>
            <h1
              className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-[1.12] text-[var(--savie-ink)]"
              style={{ textWrap: 'balance' }}
            >
              Không gian đọc sách tĩnh tại, đồng bộ thư viện của riêng bạn.
            </h1>
            <p className="text-base sm:text-lg text-[var(--savie-muted)] leading-relaxed max-w-2xl">
              SAVIE kết hợp cảm hứng kệ sách 3D có chiều sâu với kiến trúc lưu trữ hiện đại, giúp
              bạn quản lý đầu sách, lưu giữ thư viện cá nhân và sẵn sàng cho trải nghiệm đọc sách
              toàn văn trên mọi thiết bị.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[var(--savie-blue)] hover:bg-[var(--savie-blue-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Khám phá thư viện</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-bg)] hover:border-[var(--savie-blue)] text-[var(--savie-ink)] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-[var(--savie-blue)]" />
                <span>Thư viện cá nhân</span>
              </button>
            </div>

            {origin === 'local_sample' && notice && (
              <p className="text-xs text-[var(--savie-muted)] pt-2">
                Trạng thái dữ liệu: {notice}
              </p>
            )}
          </div>

          {/* Right: Interactive 3D Tactile Book Showcase */}
          <div className="lg:col-span-5 rounded-2xl bg-[var(--savie-paper)] border border-[var(--savie-border)] p-6 sm:p-8 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-[var(--savie-muted)] mb-6">
              <span className="font-medium text-[var(--savie-ink)]">Kệ sách chọn lọc</span>
              <span>Chạm để xem chi tiết</span>
            </div>

            {loading ? (
              <div className="grid grid-cols-3 gap-4 items-end py-4">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="aspect-[5/8] rounded-xl bg-[var(--savie-surface)] animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-4 items-end py-2">
                {heroShowcaseBooks.map((book, idx) => (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => onSelectBook(book)}
                    className={`text-left group focus-visible:outline-2 focus-visible:outline-[var(--savie-blue)] rounded-xl ${
                      idx === 1 ? '-translate-y-3' : ''
                    }`}
                  >
                    <SavieBookCover book={book} size="sm" interactive3D />
                    <p className="mt-2.5 text-xs font-semibold truncate group-hover:text-[var(--savie-blue)] transition-colors">
                      {book.title}
                    </p>
                    <p className="text-[11px] text-[var(--savie-muted)] truncate">{book.author}</p>
                  </button>
                ))}
              </div>
            )}

            <p className="text-xs text-[var(--savie-muted)] mt-6 pt-4 border-t border-[var(--savie-border)]">
              Hỗ trợ bìa xuất bản thực tế, bìa cá nhân và nền tảng hiệu ứng 3D SAVIE ở Giai đoạn 2.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Khu vực sách nổi bật */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold">Sách nổi bật</h2>
            <p className="text-sm text-[var(--savie-muted)] mt-1">
              Những tác phẩm được biên mục với đầy đủ thông tin xuất bản và cấu trúc bìa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="text-sm font-semibold text-[var(--savie-blue)] hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <BookCardSkeleton count={4} />
        ) : error ? (
          <div className="p-6 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <p className="text-sm text-[var(--savie-muted)]">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--savie-blue)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Thử lại</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {featuredBooks.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => onSelectBook(book)}
                className="text-left group focus-visible:outline-2 focus-visible:outline-[var(--savie-blue)] rounded-xl"
              >
                <SavieBookCover book={book} interactive3D />
                <div className="mt-3 space-y-1">
                  <p className="text-xs text-[var(--savie-muted)] truncate">
                    {book.genre} · {getCoverSourceLabel(book.cover.coverSource)}
                  </p>
                  <h3 className="font-display text-base font-semibold leading-snug line-clamp-1 group-hover:text-[var(--savie-blue)] transition-colors">
                    {book.title}
                  </h3>
                  <p className="text-xs text-[var(--savie-muted)] truncate">{book.author}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 3. Khu vực thư viện sách */}
      <section className="border-y border-[var(--savie-border)] bg-[var(--savie-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold">Thư viện sách</h2>
              <p className="text-sm text-[var(--savie-muted)] mt-1">
                Lọc nhanh theo thể loại hoặc mở chế độ tìm kiếm đầy đủ.
              </p>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedGenre('all')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedGenre === 'all'
                    ? 'bg-[var(--savie-blue)] text-white'
                    : 'bg-[var(--savie-paper)] text-[var(--savie-muted)] hover:text-[var(--savie-ink)]'
                }`}
              >
                Tất cả
              </button>
              {genres.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSelectedGenre(g)}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    selectedGenre === g
                      ? 'bg-[var(--savie-blue)] text-white'
                      : 'bg-[var(--savie-paper)] text-[var(--savie-muted)] hover:text-[var(--savie-ink)]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <BookCardSkeleton count={8} />
          ) : libraryPreview.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--savie-muted)]">
              Chưa có đầu sách thuộc thể loại này.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">
              {libraryPreview.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => onSelectBook(book)}
                  className="text-left group focus-visible:outline-2 focus-visible:outline-[var(--savie-blue)] rounded-xl"
                >
                  <SavieBookCover book={book} interactive3D />
                  <div className="mt-3 space-y-1">
                    <h3 className="font-display text-sm sm:text-base font-semibold leading-snug line-clamp-1 group-hover:text-[var(--savie-blue)] transition-colors">
                      {book.title}
                    </h3>
                    <p className="text-xs text-[var(--savie-muted)] truncate">
                      {book.author}
                      {book.publishedYear ? ` · ${book.publishedYear}` : ''}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Khu vực khám phá & Kiến trúc hệ sinh thái SAVIE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <div className="mb-8 max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold">Khám phá hệ sinh thái SAVIE</h2>
          <p className="text-sm text-[var(--savie-muted)] mt-1.5 leading-relaxed">
            Ba trụ cột nền tảng được thiết kế tách bạch để phục vụ đọc sách tập trung hiện tại và
            mở rộng thư viện tài liệu số trong tương lai.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] space-y-3">
            <BookOpen className="w-5 h-5 text-[var(--savie-blue)]" />
            <h3 className="font-display text-lg font-semibold">SAVIE Reading</h3>
            <p className="text-sm text-[var(--savie-muted)] leading-relaxed">
              Quản lý đầu sách, lưu thư viện cá nhân và chuẩn bị đồng bộ cho bộ đọc sách 3D, PDF &amp;
              EPUB ở Giai đoạn 2.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="text-xs font-semibold text-[var(--savie-blue)] hover:underline inline-flex items-center gap-1 pt-1"
            >
              <span>Mở danh mục sách</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-6 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] space-y-3">
            <ShieldCheck className="w-5 h-5 text-[var(--savie-blue)]" />
            <h3 className="font-display text-lg font-semibold">SAVIE Core</h3>
            <p className="text-sm text-[var(--savie-muted)] leading-relaxed">
              Hệ thống tài khoản, hồ sơ và tùy chọn đọc bảo mật bằng Supabase Auth và Row Level
              Security.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="text-xs font-semibold text-[var(--savie-blue)] hover:underline inline-flex items-center gap-1 pt-1"
            >
              <span>Quản lý tài khoản</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-6 rounded-2xl bg-[var(--savie-paper)] border border-[var(--savie-border)] space-y-3">
            <Compass className="w-5 h-5 text-[var(--savie-blue)]" />
            <h3 className="font-display text-lg font-semibold">SAVIE Library</h3>
            <p className="text-sm text-[var(--savie-muted)] leading-relaxed">
              Phân hệ tài liệu số mở rộng trong giai đoạn tiếp theo, hỗ trợ tải lên tài liệu riêng
              tư và chia sẻ theo mã có kiểm soát.
            </p>
            <span className="inline-block text-xs text-[var(--savie-muted)] pt-1">
              Định hướng mở rộng sau Giai đoạn 1
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
