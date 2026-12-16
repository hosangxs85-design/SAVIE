import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Calendar,
  Download,
  FileUp,
  History,
  LogIn,
  LogOut,
  Mail,
  Save,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { isSafeHttpUrl } from '../../lib/errors';
import { formatFileSize, formatShortDateVi } from '../../lib/vietnamese';
import { downloadAuthorizedPersonalBook } from '../../services/personalBookService';
import type { SavieBook, SavieReadingProgress } from '../../types/savie';

interface AccountViewProps {
  allBooks: SavieBook[];
  personalBooks: SavieBook[];
  progressMap: Record<string, SavieReadingProgress>;
  onBackToLibrary: () => void;
  onGoAuth: () => void;
  onOpenUpload: () => void;
  onOpenDetail: (book: SavieBook) => void;
  onStartReading: (book: SavieBook) => void;
  onDeletePersonalBook: (book: SavieBook) => Promise<void>;
}

const STATUS_VI: Record<SavieReadingProgress['status'], string> = {
  none: 'Chưa đánh dấu',
  want: 'Muốn đọc',
  reading: 'Đang đọc',
  done: 'Đã đọc xong',
};

export const AccountView: React.FC<AccountViewProps> = ({
  allBooks,
  personalBooks,
  progressMap,
  onBackToLibrary,
  onGoAuth,
  onOpenUpload,
  onOpenDetail,
  onStartReading,
  onDeletePersonalBook,
}) => {
  const { user, profile, updateProfile, signOut, isConfigured } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  React.useEffect(() => {
    setDisplayName(profile?.displayName || '');
    setAvatarUrl(profile?.avatarUrl || '');
  }, [profile?.avatarUrl, profile?.displayName]);

  const bookLookup = useMemo(() => {
    const map = new Map<string, SavieBook>();
    for (const b of allBooks) map.set(b.bookKey, b);
    return map;
  }, [allBooks]);

  const progressEntries = useMemo(() => {
    return Object.values(progressMap).sort(
      (a, b) => new Date(b.lastReadAt).getTime() - new Date(a.lastReadAt).getTime()
    );
  }, [progressMap]);

  const currentlyReading = useMemo(() => {
    return progressEntries.filter(
      (p) => p.status === 'reading' || (p.currentPage > 1 && p.status !== 'done')
    );
  }, [progressEntries]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (displayName.trim().length < 2) {
      showToast('Tên hiển thị cần tối thiểu 2 ký tự.', 'error');
      return;
    }
    if (avatarUrl.trim() && !isSafeHttpUrl(avatarUrl.trim())) {
      showToast('URL ảnh đại diện phải sử dụng giao thức http/https hợp lệ.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        displayName: displayName.trim(),
        avatarUrl: avatarUrl.trim() || null,
      });
      showToast('Đã cập nhật hồ sơ tài khoản.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể lưu hồ sơ.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async (book: SavieBook) => {
    try {
      await downloadAuthorizedPersonalBook(book);
      showToast('Đang tải xuống bản sao cá nhân.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể tải xuống tệp.', 'error');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-24 md:pb-14 px-4 md:px-8 py-6 md:py-10 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={onBackToLibrary}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại không gian thư viện 3D</span>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--savie-surface)] text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileUp className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <span>Tải sách PDF / EPUB</span>
          </button>

          {user && (
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-950/40"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất</span>
            </button>
          )}
        </div>
      </div>

      {/* Profile Header Card */}
      <section className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 mb-8">
        {user && profile ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 flex items-start gap-4">
              {profile.avatarUrl && isSafeHttpUrl(profile.avatarUrl) ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  className="w-18 h-18 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-18 h-18 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0">
                  <UserIcon className="w-8 h-8 text-blue-700 dark:text-blue-400" />
                </div>
              )}
              <div className="min-w-0">
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Tài khoản đã xác thực
                </span>
                <h1 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                  {profile.displayName}
                </h1>
                <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  <p className="flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{profile.email}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>Ngày tạo: {formatShortDateVi(profile.createdAt)}</span>
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5"
            >
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Tên hiển thị
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-avatar"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  URL ảnh đại diện (tùy chọn)
                </label>
                <input
                  id="profile-avatar"
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Đang lưu…' : 'Cập nhật hồ sơ'}</span>
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Chế độ khách trên thiết bị
              </span>
              <h1 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white mt-0.5">
                Hồ sơ đọc sách cục bộ
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
                {isConfigured
                  ? 'Đăng nhập bằng Email, Google hoặc Facebook để đồng bộ sách cá nhân riêng tư, vị trí trang và tùy chỉnh đọc lên đám mây.'
                  : 'Tiến độ đọc và sách PDF/EPUB bạn tải lên đang được lưu cục bộ trên trình duyệt này. Khi cấu hình Supabase, bạn có thể đăng nhập để đồng bộ nhiều thiết bị.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onGoAuth}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Đăng nhập / Đăng ký</span>
            </button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Currently Reading */}
        <section className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-savie-serif text-lg font-semibold flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              <span>Sách đang đọc</span>
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {currentlyReading.length} cuốn
            </span>
          </div>

          {currentlyReading.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Chưa có sách nào đang đọc dở. Hãy chọn một cuốn trên kệ 3D để bắt đầu.
            </p>
          ) : (
            <div className="space-y-3">
              {currentlyReading.map((entry) => {
                const matched = bookLookup.get(entry.bookKey);
                return (
                  <div
                    key={entry.bookKey}
                    className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {entry.bookTitle}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {entry.bookAuthor} · Trang {entry.currentPage}/{entry.totalPages} ·{' '}
                        {entry.progressPercent}%
                      </p>
                      <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-blue-700 dark:bg-blue-500 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(4, entry.progressPercent))}%` }}
                        />
                      </div>
                    </div>
                    {matched && (
                      <button
                        type="button"
                        onClick={() => onStartReading(matched)}
                        className="shrink-0 h-9 px-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium"
                      >
                        Đọc tiếp
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Personal Books */}
        <section className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-savie-serif text-lg font-semibold flex items-center gap-2">
              <BookMarked className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              <span>Sách cá nhân (PDF / EPUB)</span>
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {personalBooks.length} cuốn
            </span>
          </div>

          {personalBooks.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                Bạn chưa tải lên tệp PDF hoặc EPUB cá nhân nào.
              </p>
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold"
              >
                <FileUp className="w-4 h-4" />
                <span>Tải sách đầu tiên</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {personalBooks.map((book) => (
                <div
                  key={book.bookKey}
                  className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {book.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {book.format.toUpperCase()} · {book.pageCount || '—'} trang ·{' '}
                      {formatFileSize(book.fileSizeBytes)} ·{' '}
                      {book.dataSource === 'supabase_db' ? 'Riêng tư trên đám mây' : 'Lưu trên thiết bị'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onStartReading(book)}
                      className="h-8 px-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium"
                    >
                      Đọc
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(book)}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Chi tiết
                    </button>
                    {book.canDownload && (
                      <button
                        type="button"
                        onClick={() => void handleDownload(book)}
                        className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        title="Tải xuống bản sao cá nhân"
                        aria-label={`Tải xuống ${book.title}`}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {confirmDeleteKey === book.bookKey ? (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteKey(null);
                          void onDeletePersonalBook(book);
                        }}
                        className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-xs font-medium"
                      >
                        Xác nhận xóa
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(book.bookKey)}
                        className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        title="Xóa sách cá nhân"
                        aria-label={`Xóa ${book.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Reading History */}
        <section className="lg:col-span-2 bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-savie-serif text-lg font-semibold flex items-center gap-2">
              <History className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              <span>Lịch sử đọc &amp; Đánh giá</span>
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {progressEntries.length} mục đã ghi nhận
            </span>
          </div>

          {progressEntries.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
              Lịch sử đọc sẽ tự động cập nhật khi bạn mở sách hoặc đánh dấu trạng thái đọc.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {progressEntries.map((entry) => {
                const matched = bookLookup.get(entry.bookKey);
                return (
                  <div
                    key={entry.bookKey}
                    className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {entry.bookTitle}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {STATUS_VI[entry.status]} · {entry.progressPercent}% ·{' '}
                        {entry.rating > 0 ? `${entry.rating}/5 ★ · ` : ''}
                        {formatShortDateVi(entry.lastReadAt)}
                      </p>
                    </div>
                    {matched && (
                      <button
                        type="button"
                        onClick={() => onOpenDetail(matched)}
                        className="shrink-0 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Mở sách
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
