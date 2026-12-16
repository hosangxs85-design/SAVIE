import React, { useMemo, useState } from 'react';
import { BookMarked, Lock, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { BookCardSkeleton } from '../components/common/BookCardSkeleton';
import { SavieBookCover } from '../components/common/SavieBookCover';
import { useAuth } from '../context/AuthContext';
import { normalizeVietnamese } from '../services/bookService';
import type { SavieBook, SavieRoute, UserBookEntry } from '../types/savie';

interface PersonalLibraryPageProps {
  entries: UserBookEntry[];
  loading: boolean;
  error: string | null;
  onReload: () => void;
  onRemoveBook: (userBookId: string) => Promise<boolean>;
  onSelectBook: (book: SavieBook) => void;
  onNavigate: (route: SavieRoute) => void;
}

export const PersonalLibraryPage: React.FC<PersonalLibraryPageProps> = ({
  entries,
  loading,
  error,
  onReload,
  onRemoveBook,
  onSelectBook,
  onNavigate,
}) => {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | UserBookEntry['source']>('all');
  const [removingId, setRemovingId] = useState<string | null>(null);

  const filteredEntries = useMemo(() => {
    const q = normalizeVietnamese(query.trim());
    return entries.filter((item) => {
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        normalizeVietnamese(item.book.title).includes(q) ||
        normalizeVietnamese(item.book.author).includes(q)
      );
    });
  }, [entries, query, sourceFilter]);

  if (!user) {
    return (
      <div className="savie-page-enter max-w-3xl mx-auto px-4 py-12 space-y-6">
        <div className="p-8 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] text-center space-y-4">
          <BookMarked className="w-8 h-8 text-[var(--savie-blue)] mx-auto" />
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">Thư viện cá nhân SAVIE</h1>
          <p className="text-sm text-[var(--savie-muted)] max-w-lg mx-auto leading-relaxed">
            Đăng nhập để lưu sách yêu thích vào tài khoản của bạn với quyền riêng tư được bảo vệ bởi
            Supabase Row Level Security.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[var(--savie-blue)] hover:bg-[var(--savie-blue-hover)] text-white text-sm font-semibold"
            >
              Đăng nhập ngay
            </button>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[var(--savie-border)] text-sm font-semibold"
            >
              Duyệt kho sách
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="savie-page-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--savie-border)] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--savie-blue)]">
            Không gian riêng tư
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold mt-1">
            Thư viện cá nhân
          </h1>
          <p className="text-sm text-[var(--savie-muted)] mt-1 tabular-nums">
            {entries.length} cuốn sách đã lưu trong tài khoản của bạn.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--savie-blue)] hover:bg-[var(--savie-blue-hover)] text-white text-sm font-semibold self-start md:self-auto"
        >
          Thêm từ danh mục
        </button>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <label className="relative flex-1 flex items-center">
          <Search className="w-4 h-4 text-[var(--savie-muted)] absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm trong thư viện cá nhân..."
            className="w-full h-11 pl-10 pr-9 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-surface)] text-sm outline-none focus:border-[var(--savie-blue)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Xóa tìm kiếm"
              className="absolute right-2.5 p-1 text-[var(--savie-muted)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </label>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as 'all' | UserBookEntry['source'])}
          aria-label="Lọc nguồn sách"
          className="h-11 px-3.5 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-surface)] text-sm outline-none focus:border-[var(--savie-blue)]"
        >
          <option value="all">Tất cả nguồn</option>
          <option value="catalog">Từ danh mục SAVIE</option>
          <option value="personal_pdf">PDF cá nhân (Giai đoạn 2)</option>
          <option value="personal_epub">EPUB cá nhân (Giai đoạn 2)</option>
        </select>
      </div>

      {/* Saved Books List */}
      {loading ? (
        <BookCardSkeleton count={4} />
      ) : error ? (
        <div className="p-6 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] flex items-center justify-between gap-4">
          <p className="text-sm text-[var(--savie-muted)]">{error}</p>
          <button
            type="button"
            onClick={onReload}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--savie-blue)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] text-center space-y-3">
          <p className="font-display text-lg font-medium">
            {entries.length === 0
              ? 'Thư viện cá nhân của bạn đang trống'
              : 'Không tìm thấy sách khớp bộ lọc'}
          </p>
          <p className="text-sm text-[var(--savie-muted)]">
            {entries.length === 0
              ? 'Hãy khám phá danh mục sách để lưu những cuốn bạn quan tâm.'
              : 'Thử xóa từ khóa hoặc đổi bộ lọc nguồn sách.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEntries.map((entry) => (
            <div
              key={entry.id}
              className="p-4 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] flex gap-4 items-start"
            >
              <button
                type="button"
                onClick={() => onSelectBook(entry.book)}
                className="w-20 shrink-0 text-left"
              >
                <SavieBookCover book={entry.book} size="sm" interactive3D={false} />
              </button>

              <div className="flex-1 min-w-0 space-y-1.5">
                <p className="text-[11px] text-[var(--savie-muted)]">
                  {entry.book.genre} · Đã lưu{' '}
                  {new Date(entry.addedAt).toLocaleDateString('vi-VN')}
                </p>
                <button
                  type="button"
                  onClick={() => onSelectBook(entry.book)}
                  className="text-left block w-full"
                >
                  <h2 className="font-display text-base font-semibold line-clamp-2 hover:text-[var(--savie-blue)] transition-colors">
                    {entry.book.title}
                  </h2>
                </button>
                <p className="text-xs text-[var(--savie-muted)] truncate">{entry.book.author}</p>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectBook(entry.book)}
                    className="text-xs font-semibold text-[var(--savie-blue)] hover:underline"
                  >
                    Chi tiết
                  </button>
                  <button
                    type="button"
                    disabled={removingId === entry.id}
                    onClick={async () => {
                      setRemovingId(entry.id);
                      await onRemoveBook(entry.id);
                      setRemovingId(null);
                    }}
                    className="text-xs text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Gỡ</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Phase 2 Personal Book Upload Data Structure Notice (Honest, no fake upload) */}
      <section className="p-6 rounded-2xl bg-[var(--savie-paper)] border border-[var(--savie-border)] flex flex-col sm:flex-row items-start gap-4">
        <Lock className="w-5 h-5 text-[var(--savie-blue)] shrink-0 mt-0.5" />
        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-semibold">
            Khu vực sách cá nhân PDF &amp; EPUB (Sẵn sàng cho Giai đoạn 2)
          </h2>
          <p className="text-sm text-[var(--savie-muted)] leading-relaxed">
            Cấu trúc dữ liệu <code className="font-mono text-xs">user_books</code> và hợp đồng{' '}
            <code className="font-mono text-xs">PersonalBookUploadContract</code> đã được thiết lập
            theo nguyên tắc mỗi sách có <code className="font-mono text-xs">owner_id</code>, lưu tệp
            riêng tư trong Supabase Storage và chỉ chủ sở hữu được đọc ở phiên bản đầu (sẵn sàng mở
            rộng chia sẻ bằng mã sau này). Tính năng tải tệp và trình đọc toàn văn sẽ được kích
            hoạt ở Giai đoạn 2.
          </p>
        </div>
      </section>
    </div>
  );
};
