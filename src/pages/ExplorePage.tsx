import React, { useMemo, useState } from 'react';
import { RefreshCw, Search, X } from 'lucide-react';
import { BookCardSkeleton } from '../components/common/BookCardSkeleton';
import { getCoverSourceLabel, SavieBookCover } from '../components/common/SavieBookCover';
import { filterCatalogBooks } from '../services/bookService';
import type { BookDataOrigin, CoverSourceType, SavieBook } from '../types/savie';

interface ExplorePageProps {
  books: SavieBook[];
  origin: BookDataOrigin;
  genres: string[];
  languages: string[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectBook: (book: SavieBook) => void;
}

export const ExplorePage: React.FC<ExplorePageProps> = ({
  books,
  origin,
  genres,
  languages,
  loading,
  error,
  onRetry,
  onSelectBook,
}) => {
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('all');
  const [language, setLanguage] = useState('all');
  const [coverSource, setCoverSource] = useState<'all' | CoverSourceType>('all');

  const filtered = useMemo(
    () => filterCatalogBooks(books, { query, genre, language, coverSource }),
    [books, coverSource, genre, language, query]
  );

  const hasFilters =
    query.trim() !== '' || genre !== 'all' || language !== 'all' || coverSource !== 'all';

  return (
    <div className="savie-page-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--savie-border)] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--savie-blue)]">
            Danh mục SAVIE Reading
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold mt-1">
            Khám phá kho sách
          </h1>
          <p className="text-sm text-[var(--savie-muted)] mt-1">
            {books.length} đầu sách · Nguồn dữ liệu:{' '}
            {origin === 'supabase' ? 'Supabase PostgreSQL' : 'Danh mục mẫu cục bộ'}
          </p>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <label className="md:col-span-5 relative flex items-center">
          <Search className="w-4 h-4 text-[var(--savie-muted)] absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên sách, tác giả, NXB hoặc ISBN..."
            className="w-full h-11 pl-10 pr-9 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-surface)] text-sm outline-none focus:border-[var(--savie-blue)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Xóa từ khóa"
              className="absolute right-2.5 p-1 text-[var(--savie-muted)] hover:text-[var(--savie-ink)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </label>

        <select
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          aria-label="Lọc theo thể loại"
          className="md:col-span-3 h-11 px-3 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-surface)] text-sm outline-none focus:border-[var(--savie-blue)]"
        >
          <option value="all">Tất cả thể loại</option>
          {genres.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        <select
          value={coverSource}
          onChange={(e) => setCoverSource(e.target.value as 'all' | CoverSourceType)}
          aria-label="Lọc theo nguồn bìa"
          className="md:col-span-2 h-11 px-3 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-surface)] text-sm outline-none focus:border-[var(--savie-blue)]"
        >
          <option value="all">Mọi loại bìa</option>
          <option value="published">Bìa xuất bản</option>
          <option value="user_uploaded">Bìa người dùng</option>
          <option value="illustrated">Bìa minh họa</option>
        </select>

        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          aria-label="Lọc theo ngôn ngữ"
          className="md:col-span-2 h-11 px-3 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-surface)] text-sm outline-none focus:border-[var(--savie-blue)]"
        >
          <option value="all">Mọi ngôn ngữ</option>
          {languages.map((lang) => (
            <option key={lang} value={lang}>
              {lang.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {hasFilters && (
        <div className="flex items-center justify-between text-xs text-[var(--savie-muted)]">
          <span className="tabular-nums">Hiển thị {filtered.length} kết quả phù hợp</span>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setGenre('all');
              setLanguage('all');
              setCoverSource('all');
            }}
            className="text-[var(--savie-blue)] font-semibold hover:underline"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      )}

      {loading ? (
        <BookCardSkeleton count={8} />
      ) : error ? (
        <div className="p-8 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] text-center space-y-3">
          <p className="text-sm text-[var(--savie-muted)]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--savie-blue)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Tải lại danh mục</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] text-center space-y-2">
          <p className="font-display text-lg font-medium">Không tìm thấy cuốn sách phù hợp</p>
          <p className="text-sm text-[var(--savie-muted)]">
            Thử đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc phía trên.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">
          {filtered.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => onSelectBook(book)}
              className="text-left group focus-visible:outline-2 focus-visible:outline-[var(--savie-blue)] rounded-xl"
            >
              <SavieBookCover book={book} interactive3D />
              <div className="mt-3 space-y-1">
                <p className="text-[11px] text-[var(--savie-muted)] truncate">
                  {book.genre} · {getCoverSourceLabel(book.cover.coverSource)}
                </p>
                <h2 className="font-display text-sm sm:text-base font-semibold leading-snug line-clamp-1 group-hover:text-[var(--savie-blue)] transition-colors">
                  {book.title}
                </h2>
                <p className="text-xs text-[var(--savie-muted)] truncate">{book.author}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
