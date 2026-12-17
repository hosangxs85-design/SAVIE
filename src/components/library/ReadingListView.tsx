import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Circle, Star } from 'lucide-react';
import { isBookActivelyReading, matchesBookQuery } from '../../lib/bookHelpers';
import { formatShortDateVi } from '../../lib/vietnamese';
import type { ReadingStatus, SavieBook, SavieReadingProgress } from '../../types/savie';
import { BookCoverCornerBadges, BookStatusControls } from '../common/BookStatusBadges';
import { SavieEmptyState } from '../common/SavieUI';

interface ReadingListViewProps {
  books: SavieBook[];
  progressMap: Record<string, SavieReadingProgress>;
  searchQuery: string;
  onOpenDetail: (book: SavieBook) => void;
  onStartReading: (book: SavieBook) => void;
  onUpdateProgressMeta: (
    book: SavieBook,
    patch: { status?: ReadingStatus; isFavorite?: boolean; rating?: number }
  ) => void;
  onGoLibrary: () => void;
}

type TrackerTab = 'reading' | 'favorite' | 'done';

export const ReadingListView: React.FC<ReadingListViewProps> = ({
  books,
  progressMap,
  searchQuery,
  onOpenDetail,
  onStartReading,
  onUpdateProgressMeta,
  onGoLibrary,
}) => {
  const [tab, setTab] = useState<TrackerTab>('reading');

  const baseBooks = useMemo(() => {
    if (!searchQuery.trim()) return books;
    return books.filter((b) => matchesBookQuery(b, searchQuery));
  }, [books, searchQuery]);

  const readingList = useMemo(
    () =>
      baseBooks
        .filter((b) => isBookActivelyReading(progressMap[b.bookKey]))
        .sort((a, b) => {
          const ta = new Date(progressMap[a.bookKey]?.lastReadAt || 0).getTime();
          const tb = new Date(progressMap[b.bookKey]?.lastReadAt || 0).getTime();
          return tb - ta;
        }),
    [baseBooks, progressMap]
  );

  const favoriteList = useMemo(
    () => baseBooks.filter((b) => Boolean(progressMap[b.bookKey]?.isFavorite)),
    [baseBooks, progressMap]
  );

  const doneList = useMemo(
    () => baseBooks.filter((b) => progressMap[b.bookKey]?.status === 'done'),
    [baseBooks, progressMap]
  );

  const activeList =
    tab === 'reading' ? readingList : tab === 'favorite' ? favoriteList : doneList;

  return (
    <main className="flex-1 pb-24 md:pb-16">
      <div className="max-w-5xl mx-auto px-4 md:px-6 pt-6 space-y-6">
        <section className="rounded-2xl bg-[var(--savie-surface)] border border-slate-200/90 dark:border-slate-800 p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Theo dõi tiến độ đọc cá nhân
            </p>
            <h1 className="font-savie-serif text-2xl md:text-3xl font-semibold text-slate-900 dark:text-white mt-1">
              Sách đang đọc &amp; Đánh dấu
            </h1>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setTab('reading')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                tab === 'reading'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Circle className="w-2.5 h-2.5 fill-yellow-400 text-yellow-400" />
              <span>Đang đọc ({readingList.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('favorite')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                tab === 'favorite'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
              <span>Yêu thích ({favoriteList.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('done')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                tab === 'done'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
              <span>Hoàn thành ({doneList.length})</span>
            </button>
          </div>
        </section>

        {activeList.length === 0 ? (
          <SavieEmptyState
            title={
              tab === 'reading'
                ? 'Bạn chưa có cuốn sách nào đang đọc'
                : tab === 'favorite'
                  ? 'Chưa có sách yêu thích nào'
                  : 'Chưa có sách đã hoàn thành'
            }
            description="Mở Thư viện để chọn sách, bắt đầu đọc hoặc đánh dấu Yêu thích, Đang đọc, Đã hoàn thành."
            action={
              <button
                type="button"
                onClick={onGoLibrary}
                className="h-10 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
              >
                Khám phá Thư viện
              </button>
            }
          />
        ) : (
          <div className="space-y-3.5">
            {activeList.map((book) => {
              const prog = progressMap[book.bookKey];
              return (
                <article
                  key={book.bookKey}
                  className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDetail(book)}
                    className="relative w-20 h-28 rounded-xl overflow-hidden shrink-0 shadow-sm border border-slate-200/80 dark:border-slate-700 self-start"
                  >
                    <BookCoverCornerBadges progress={prog} />
                    {book.frontCoverUrl ? (
                      <img
                        src={book.frontCoverUrl}
                        alt={book.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full p-2 flex items-center justify-center text-center text-[11px] font-semibold"
                        style={{ backgroundColor: book.primaryColor, color: book.secondaryColor }}
                      >
                        {book.title}
                      </div>
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(book)}
                        className="text-left font-savie-serif text-lg font-semibold text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400"
                      >
                        {book.title}
                      </button>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {book.author} · {book.genre}
                        {prog?.lastReadAt ? ` · Cập nhật ${formatShortDateVi(prog.lastReadAt)}` : ''}
                      </p>
                    </div>

                    {prog && prog.totalPages > 1 && (
                      <div className="max-w-md">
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

                    <BookStatusControls
                      book={book}
                      progress={prog}
                      onUpdateProgressMeta={onUpdateProgressMeta}
                      compact
                    />
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                    {book.canRead && (
                      <button
                        type="button"
                        onClick={() => onStartReading(book)}
                        className="min-h-[42px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <BookOpen className="w-4 h-4" />
                        <span>{prog && prog.currentPage > 1 ? 'Đọc tiếp' : 'Đọc sách'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenDetail(book)}
                      className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Chi tiết
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
};
