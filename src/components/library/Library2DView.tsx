import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileUp,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
} from 'lucide-react';
import { isBookActivelyReading, matchesBookQuery } from '../../lib/bookHelpers';
import type {
  SavieBook,
  SavieReadingProgress,
} from '../../types/savie';
import { BookCoverCornerBadges } from '../common/BookStatusBadges';
import { SavieEmptyState } from '../common/SavieUI';

interface Library2DViewProps {
  books: SavieBook[];
  progressMap: Record<string, SavieReadingProgress>;
  searchQuery: string;
  onClearSearch: () => void;
  onOpenDetail: (book: SavieBook) => void;
  onStartReading: (book: SavieBook) => void;
  onOpenUpload: () => void;
  onOpenDisplaySettings: () => void;
}

const Book2DCard: React.FC<{
  book: SavieBook;
  progress?: SavieReadingProgress;
  onOpenDetail: (book: SavieBook) => void;
}> = ({ book, progress, onOpenDetail }) => (
  <button
    type="button"
    onClick={() => onOpenDetail(book)}
    className="group text-left bg-[var(--savie-surface)] border border-slate-200/85 dark:border-slate-800 rounded-2xl p-2.5 sm:p-3 hover:border-blue-600/80 transition-all hover:-translate-y-0.5 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
  >
    <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden mb-2.5 shadow-sm bg-slate-100 dark:bg-slate-900">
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
          className="w-full h-full p-3.5 flex flex-col justify-between text-center border border-dashed border-white/25"
          style={{ backgroundColor: book.primaryColor, color: book.secondaryColor }}
        >
          <span className="text-[10px] uppercase tracking-wider opacity-75 truncate">
            Chưa có bìa xác thực
          </span>
          <span className="font-savie-serif text-sm sm:text-base font-semibold leading-snug line-clamp-3">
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

export const Library2DView: React.FC<Library2DViewProps> = ({
  books,
  progressMap,
  searchQuery,
  onClearSearch,
  onOpenDetail,
  onStartReading,
  onOpenUpload,
  onOpenDisplaySettings,
}) => {
  const [selectedGenre, setSelectedGenre] = useState<string>('Tất cả');

  const genres = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.genre) set.add(b.genre);
    });
    return ['Tất cả', ...Array.from(set)];
  }, [books]);

  const trimmedQuery = searchQuery.trim();
  const filteredResults = useMemo(() => {
    if (!trimmedQuery) return [];
    return books.filter((b) => matchesBookQuery(b, trimmedQuery));
  }, [books, trimmedQuery]);

  const readingBooks = useMemo(() => {
    return books
      .filter((b) => isBookActivelyReading(progressMap[b.bookKey]))
      .sort((a, b) => {
        const ta = new Date(progressMap[a.bookKey]?.lastReadAt || 0).getTime();
        const tb = new Date(progressMap[b.bookKey]?.lastReadAt || 0).getTime();
        return tb - ta;
      });
  }, [books, progressMap]);

  const favoriteBooks = useMemo(
    () => books.filter((b) => Boolean(progressMap[b.bookKey]?.isFavorite)),
    [books, progressMap]
  );

  const featuredBooks = useMemo(() => {
    const withCover = books.filter((b) => b.origin === 'public_catalog' && Boolean(b.frontCoverUrl));
    const rest = books.filter((b) => b.origin === 'public_catalog' && !b.frontCoverUrl);
    return [...withCover, ...rest].slice(0, 10);
  }, [books]);

  const recentUpdatedBooks = useMemo(() => {
    return [...books]
      .filter((b) => b.origin === 'public_catalog')
      .sort((a, b) => {
        const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return tb - ta;
      })
      .slice(0, 10);
  }, [books]);

  const genreBooks = useMemo(() => {
    if (selectedGenre === 'Tất cả') return books.slice(0, 15);
    return books.filter((b) => b.genre === selectedGenre);
  }, [books, selectedGenre]);

  const recommendedBooks = useMemo(() => {
    return books
      .filter((b) => {
        const p = progressMap[b.bookKey];
        return p?.status !== 'done';
      })
      .slice(0, 10);
  }, [books, progressMap]);

  const personalBooks = useMemo(
    () => books.filter((b) => b.origin === 'personal_private'),
    [books]
  );

  return (
    <main className="flex-1 pb-24 md:pb-16">
      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-6 space-y-10">
        {/* Editorial Header Band */}
        <section className="rounded-2xl bg-[var(--savie-surface)] border border-slate-200/90 dark:border-slate-800 p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              <span>Thư viện SAVIE · Chế độ 2D tiêu chuẩn</span>
            </div>
            <h1 className="font-savie-serif text-2xl md:text-3xl font-semibold text-slate-900 dark:text-white mt-1">
              Kho sách &amp; Tài liệu mở
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Chọn một cuốn sách để xem chi tiết, đánh dấu yêu thích hoặc mở trình đọc 3D thống nhất.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenDisplaySettings}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-400 inline-flex items-center gap-1.5 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span>Cài đặt hiển thị</span>
            </button>

            <button
              type="button"
              onClick={onOpenUpload}
              className="min-h-[42px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <FileUp className="w-4 h-4" />
              <span>Thêm PDF / EPUB</span>
            </button>
          </div>
        </section>

        {/* Active Search Results Section */}
        {trimmedQuery.length > 0 && (
          <section aria-label="Kết quả tìm kiếm">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white">
                  Kết quả cho “{trimmedQuery}” ({filteredResults.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={onClearSearch}
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
              >
                Xóa bộ lọc
              </button>
            </div>

            {filteredResults.length === 0 ? (
              <SavieEmptyState
                title="Không tìm thấy cuốn sách phù hợp"
                description="Thử tìm theo tên tác phẩm, tác giả, thể loại hoặc từ khóa khác."
                action={
                  <button
                    type="button"
                    onClick={onClearSearch}
                    className="h-10 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
                  >
                    Xem toàn bộ thư viện
                  </button>
                }
              />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {filteredResults.map((b) => (
                  <Book2DCard
                    key={b.bookKey}
                    book={b}
                    progress={progressMap[b.bookKey]}
                    onOpenDetail={onOpenDetail}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Section 1: Sách đang đọc */}
        {readingBooks.length > 0 && (
          <section>
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white">
                Sách đang đọc ({readingBooks.length})
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {readingBooks.slice(0, 4).map((book) => {
                const prog = progressMap[book.bookKey];
                return (
                  <div
                    key={book.bookKey}
                    className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDetail(book)}
                      className="w-16 h-24 rounded-lg shrink-0 overflow-hidden shadow-sm border border-slate-200/70 dark:border-slate-700"
                    >
                      {book.frontCoverUrl ? (
                        <img
                          src={book.frontCoverUrl}
                          alt={book.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center p-1.5 text-[10px] font-semibold text-center"
                          style={{ backgroundColor: book.primaryColor, color: book.secondaryColor }}
                        >
                          {book.title}
                        </div>
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(book)}
                        className="text-left font-savie-serif text-base font-semibold text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 truncate block w-full"
                      >
                        {book.title}
                      </button>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {book.author}
                      </p>
                      {prog && (
                        <div className="mt-2">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                            <span>
                              Trang {prog.currentPage}/{prog.totalPages}
                            </span>
                            <span className="font-semibold text-blue-700 dark:text-blue-400">
                              {prog.progressPercent}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-blue-700 dark:bg-blue-500"
                              style={{ width: `${Math.min(100, prog.progressPercent)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {book.canRead && (
                      <button
                        type="button"
                        onClick={() => onStartReading(book)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Đọc tiếp</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Section 2: Sách yêu thích */}
        {favoriteBooks.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Star className="w-4 h-4 fill-yellow-400 text-yellow-500" />
              <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white">
                Sách yêu thích ({favoriteBooks.length})
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {favoriteBooks.map((b) => (
                <Book2DCard
                  key={b.bookKey}
                  book={b}
                  progress={progressMap[b.bookKey]}
                  onOpenDetail={onOpenDetail}
                />
              ))}
            </div>
          </section>
        )}

        {/* Section 3: Sách nổi bật */}
        <section>
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white">
                Sách nổi bật
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {featuredBooks.map((b) => (
              <Book2DCard
                key={b.bookKey}
                book={b}
                progress={progressMap[b.bookKey]}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </div>
        </section>

        {/* Section 4: Sách mới cập nhật */}
        <section>
          <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white mb-4">
            Sách mới cập nhật
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {recentUpdatedBooks.map((b) => (
              <Book2DCard
                key={b.bookKey}
                book={b}
                progress={progressMap[b.bookKey]}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </div>
        </section>

        {/* Section 5: Sách theo thể loại */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white">
              Sách theo thể loại
            </h2>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {genres.map((genre) => {
                const active = selectedGenre === genre;
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => setSelectedGenre(genre)}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-blue-700 border-blue-700 text-white'
                        : 'bg-[var(--savie-surface)] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-600'
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {genreBooks.map((b) => (
              <Book2DCard
                key={b.bookKey}
                book={b}
                progress={progressMap[b.bookKey]}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </div>
        </section>

        {/* Section 6: Gợi ý sách */}
        {recommendedBooks.length > 0 && (
          <section>
            <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white mb-4">
              Gợi ý dành cho bạn
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {recommendedBooks.map((b) => (
                <Book2DCard
                  key={b.bookKey}
                  book={b}
                  progress={progressMap[b.bookKey]}
                  onOpenDetail={onOpenDetail}
                />
              ))}
            </div>
          </section>
        )}

        {/* Section 7: Tủ sách cá nhân */}
        <section>
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white">
              Tủ sách cá nhân ({personalBooks.length})
            </h2>
            <button
              type="button"
              onClick={onOpenUpload}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 inline-flex items-center gap-1 hover:underline"
            >
              <span>Tải PDF / EPUB</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {personalBooks.length === 0 ? (
            <SavieEmptyState
              title="Chưa có tài liệu cá nhân nào"
              description="Tải lên tệp PDF hoặc EPUB của riêng bạn để quản lý cùng thư viện và đọc ở mọi chế độ hiển thị."
              action={
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="h-10 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
                >
                  Tải sách lên ngay
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {personalBooks.map((b) => (
                <Book2DCard
                  key={b.bookKey}
                  book={b}
                  progress={progressMap[b.bookKey]}
                  onOpenDetail={onOpenDetail}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
