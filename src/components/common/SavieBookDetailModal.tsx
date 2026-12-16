import React, { useEffect } from 'react';
import { BookmarkCheck, BookmarkPlus, BookOpen, Layers, X } from 'lucide-react';
import type { SavieBook } from '../../types/savie';
import { getCoverSourceLabel, SavieBookCover } from './SavieBookCover';

interface SavieBookDetailModalProps {
  book: SavieBook | null;
  inLibrary: boolean;
  busy?: boolean;
  onClose: () => void;
  onSaveToLibrary: (book: SavieBook) => Promise<void>;
  onNavigateAuth: () => void;
  isAuthenticated: boolean;
}

export const SavieBookDetailModal: React.FC<SavieBookDetailModalProps> = ({
  book,
  inLibrary,
  busy = false,
  onClose,
  onSaveToLibrary,
  onNavigateAuth,
  isAuthenticated,
}) => {
  useEffect(() => {
    if (!book) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [book, onClose]);

  if (!book) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Thông tin sách ${book.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="savie-modal-enter relative w-full max-w-3xl rounded-2xl bg-[var(--savie-surface)] text-[var(--savie-ink)] border border-[var(--savie-border)] shadow-2xl overflow-hidden">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng chi tiết sách"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full grid place-items-center bg-[var(--savie-paper)] hover:opacity-80 transition-opacity"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 p-6 md:p-8 items-start">
          <div className="w-44 md:w-full mx-auto">
            <SavieBookCover book={book} size="lg" interactive3D />
          </div>

          <div className="space-y-4 min-w-0">
            <div>
              <p className="text-xs text-[var(--savie-muted)]">
                {book.genre} · {getCoverSourceLabel(book.cover.coverSource)}
                {book.dataOrigin === 'local_sample' ? ' · Dữ liệu mẫu' : ''}
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-semibold leading-tight mt-1"
                style={{ textWrap: 'balance' }}
              >
                {book.title}
              </h2>
              <p className="text-sm font-medium text-[var(--savie-blue)] mt-1">{book.author}</p>
            </div>

            <p className="text-sm leading-relaxed text-[var(--savie-muted)]">{book.description}</p>

            {/* Structured Accession / Book Metadata Grid */}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-3 border-t border-[var(--savie-border)] text-xs">
              <div>
                <dt className="text-[var(--savie-muted)]">Nhà xuất bản</dt>
                <dd className="font-medium mt-0.5 truncate">{book.publisher || 'Chưa cập nhật'}</dd>
              </div>
              <div>
                <dt className="text-[var(--savie-muted)]">ISBN</dt>
                <dd className="font-medium mt-0.5 tabular-nums">{book.isbn || 'Chưa có mã'}</dd>
              </div>
              <div>
                <dt className="text-[var(--savie-muted)]">Ngôn ngữ</dt>
                <dd className="font-medium mt-0.5 uppercase">{book.language}</dd>
              </div>
              <div>
                <dt className="text-[var(--savie-muted)]">Loại sách / Năm</dt>
                <dd className="font-medium mt-0.5 tabular-nums">
                  {book.bookType} {book.publishedYear ? `· ${book.publishedYear}` : ''}
                </dd>
              </div>
            </dl>

            {/* Phase 2 3D Cover Readiness Summary */}
            <div className="p-3 rounded-xl bg-[var(--savie-paper)] border border-[var(--savie-border)] text-xs text-[var(--savie-muted)] flex items-start gap-2.5">
              <Layers className="w-4 h-4 text-[var(--savie-blue)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium text-[var(--savie-ink)]">
                  Cấu trúc bìa 3D &amp; bộ đọc Giai đoạn 2
                </p>
                <p>
                  Mặt trước: {book.cover.frontUrl ? 'Đã có ảnh' : 'Dựng vector'} · Gáy:{' '}
                  {book.cover.spineUrl ? 'Ảnh riêng' : 'Tự động'} · Mặt sau:{' '}
                  {book.cover.backUrl ? 'Ảnh riêng' : 'Tự động'}.
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isAuthenticated ? (
                <button
                  type="button"
                  disabled={busy || inLibrary}
                  onClick={() => void onSaveToLibrary(book)}
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                    inLibrary
                      ? 'bg-[var(--savie-paper)] text-[var(--savie-ink)] border border-[var(--savie-border)]'
                      : 'bg-[var(--savie-blue)] hover:bg-[var(--savie-blue-hover)] text-white'
                  } disabled:opacity-70`}
                >
                  {inLibrary ? (
                    <>
                      <BookmarkCheck className="w-4 h-4 text-[var(--savie-blue)]" />
                      <span>Đã lưu trong Thư viện</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-4 h-4" />
                      <span>{busy ? 'Đang lưu...' : 'Lưu vào Thư viện cá nhân'}</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateAuth();
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--savie-blue)] hover:bg-[var(--savie-blue-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Đăng nhập để lưu sách</span>
                </button>
              )}

              <span className="text-xs text-[var(--savie-muted)]">
                Bộ đọc 3D &amp; lật trang toàn văn sẽ kích hoạt ở Giai đoạn 2.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
