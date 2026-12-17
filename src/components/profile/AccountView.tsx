import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  AtSign,
  BookMarked,
  BookOpen,
  Calendar,
  Download,
  Edit3,
  FileUp,
  HelpCircle,
  History,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Monitor,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { useToast } from '../../context/ToastContext';
import { isSafeHttpUrl } from '../../lib/errors';
import { normalizeUsername, resolvePublicDisplayName, validateUsername } from '../../lib/identity';
import { formatFileSize, formatShortDateVi } from '../../lib/vietnamese';
import { downloadAuthorizedPersonalBook } from '../../services/personalBookService';
import { checkUsernameAvailable } from '../../services/profileService';
import type {
  EffectsQuality,
  SavieAccountTab,
  SavieBook,
  SavieReadingProgress,
  ThemeMode,
} from '../../types/savie';
import { SavieEmptyState } from '../common/SavieUI';

interface AccountViewProps {
  activeTab: SavieAccountTab;
  onTabChange: (tab: SavieAccountTab) => void;
  isMobile: boolean;
  allBooks: SavieBook[];
  personalBooks: SavieBook[];
  progressMap: Record<string, SavieReadingProgress>;
  onBackToLibrary: () => void;
  onGoAuth: () => void;
  onOpenUpload: () => void;
  onOpenAdmin?: () => void;
  onOpenDetail: (book: SavieBook) => void;
  onStartReading: (book: SavieBook) => void;
  onDeletePersonalBook: (book: SavieBook) => Promise<void>;
}

const STATUS_VI: Record<SavieReadingProgress['status'], string> = {
  none: 'Chưa đánh dấu',
  want: 'Muốn đọc',
  reading: 'Đang đọc',
  done: 'Đã hoàn thành',
};

const TAB_ITEMS: { id: SavieAccountTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'profile', label: 'Hồ sơ cá nhân', icon: UserIcon },
  { id: 'edit', label: 'Chỉnh sửa thông tin', icon: Edit3 },
  { id: 'privacy', label: 'Quyền riêng tư', icon: Shield },
  { id: 'settings', label: 'Cài đặt', icon: Settings },
  { id: 'faq', label: 'Câu hỏi thường gặp', icon: HelpCircle },
];

export const AccountView: React.FC<AccountViewProps> = ({
  activeTab,
  onTabChange,
  isMobile,
  allBooks,
  personalBooks,
  progressMap,
  onBackToLibrary,
  onGoAuth,
  onOpenUpload,
  onOpenAdmin,
  onOpenDetail,
  onStartReading,
  onDeletePersonalBook,
}) => {
  const { user, profile, updateProfile, signOut, isConfigured } = useAuth();
  const { preferences, updatePreferences } = usePreferences();
  const { showToast } = useToast();

  const [username, setUsername] = useState(profile?.username || '');
  const [usernameFeedback, setUsernameFeedback] = useState<{
    status: 'idle' | 'checking' | 'ok' | 'error';
    text: string;
  }>({ status: 'idle', text: '' });
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  useEffect(() => {
    setUsername(profile?.username || '');
    setDisplayName(profile?.displayName || '');
    setAvatarUrl(profile?.avatarUrl || '');
    setUsernameFeedback({ status: 'idle', text: '' });
  }, [profile?.avatarUrl, profile?.displayName, profile?.username]);

  useEffect(() => {
    if (!profile) return;
    const trimmed = username.trim();
    if (!trimmed || trimmed === profile.username) {
      setUsernameFeedback({ status: 'idle', text: '' });
      return;
    }
    const local = validateUsername(trimmed);
    if (!local.valid) {
      setUsernameFeedback({ status: 'error', text: local.error || 'Username không hợp lệ.' });
      return;
    }
    setUsernameFeedback({ status: 'checking', text: 'Đang kiểm tra tính khả dụng…' });
    const timer = window.setTimeout(() => {
      void checkUsernameAvailable(trimmed).then((res) => {
        if (!res.valid) {
          setUsernameFeedback({ status: 'error', text: res.message || 'Không hợp lệ.' });
        } else if (!res.available) {
          setUsernameFeedback({
            status: 'error',
            text: res.message || `@${res.normalized} đã có người dùng.`,
          });
        } else {
          setUsernameFeedback({ status: 'ok', text: `@${res.normalized} có thể sử dụng` });
        }
      });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [profile, username]);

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

  const favoriteCount = useMemo(
    () => progressEntries.filter((p) => Boolean(p.isFavorite)).length,
    [progressEntries]
  );

  const doneCount = useMemo(
    () => progressEntries.filter((p) => p.status === 'done').length,
    [progressEntries]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;

    const uCheck = validateUsername(username);
    if (!uCheck.valid) {
      showToast(uCheck.error || 'Username không hợp lệ.', 'error');
      return;
    }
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
        ...(uCheck.normalized !== profile.username ? { username: uCheck.normalized } : {}),
        displayName: displayName.trim(),
        avatarUrl: avatarUrl.trim() || null,
      });
      showToast('Đã cập nhật định danh và hồ sơ tài khoản.', 'success');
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

  const handleToggleEnhancedDisplay = (enabled: boolean) => {
    if (!enabled) {
      updatePreferences({ enhancedDisplayEnabled: false });
      showToast('Đã chuyển Thư viện sang Chế độ 1: Thư viện 2D.', 'info');
      return;
    }
    const nextMode = isMobile
      ? 'shelf3d'
      : preferences.displayMode === 'showcase3d'
        ? 'showcase3d'
        : 'shelf3d';
    updatePreferences({
      enhancedDisplayEnabled: true,
      displayMode: nextMode,
    });
    showToast(
      nextMode === 'showcase3d'
        ? 'Đã bật Chế độ 3: Trưng bày sách 3D.'
        : 'Đã bật Chế độ 2: Tủ sách 3D.',
      'success'
    );
  };

  const unifiedDisplayName = resolvePublicDisplayName(profile);

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-24 md:pb-14 px-4 md:px-8 py-6 md:py-10 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={onBackToLibrary}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại Thư viện</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-sm font-semibold hover:bg-blue-100/70 dark:hover:bg-blue-900/40"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Quản trị thư viện</span>
            </button>
          )}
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

      {/* Account Section Tabs */}
      <nav
        aria-label="Mục tài khoản và cài đặt"
        className="mb-6 flex items-center gap-1.5 overflow-x-auto bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5"
      >
        {TAB_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 transition-colors ${
                active
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: HỒ SƠ CÁ NHÂN */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <section className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8">
            {user && profile ? (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-start gap-4">
                  {profile.avatarUrl && isSafeHttpUrl(profile.avatarUrl) ? (
                    <img
                      src={profile.avatarUrl}
                      alt={unifiedDisplayName}
                      className="w-18 h-18 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-18 h-18 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0">
                      <UserIcon className="w-8 h-8 text-blue-700 dark:text-blue-400" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                      Hồ sơ cá nhân SAVIE
                    </span>
                    <h1 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                      {unifiedDisplayName}
                    </h1>
                    <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mt-0.5">
                      @{profile.username}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" />
                        <span>{profile.email}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Tham gia: {formatShortDateVi(profile.createdAt)}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onTabChange('edit')}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-2 hover:border-blue-600 self-start"
                >
                  <Edit3 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  <span>Chỉnh sửa thông tin</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Chế độ khách trên thiết bị
                  </span>
                  <h1 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white mt-0.5">
                    Độc giả SAVIE (Cục bộ)
                  </h1>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
                    {isConfigured
                      ? 'Đăng nhập để đồng bộ sách cá nhân, tiến độ đọc, đánh dấu yêu thích và chế độ hiển thị thư viện trên mọi thiết bị.'
                      : 'Dữ liệu đọc và chế độ hiển thị đang lưu cục bộ trên trình duyệt này.'}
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

            {/* Stats Row */}
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  {currentlyReading.length}
                </p>
                <p className="text-xs text-slate-500">Đang đọc</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                <p className="text-xl font-bold text-yellow-600 dark:text-yellow-400">
                  {favoriteCount}
                </p>
                <p className="text-xs text-slate-500">Yêu thích</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {doneCount}
                </p>
                <p className="text-xs text-slate-500">Đã hoàn thành</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                <p className="text-xl font-bold text-blue-700 dark:text-blue-400">
                  {personalBooks.length}
                </p>
                <p className="text-xs text-slate-500">Sách cá nhân</p>
              </div>
            </div>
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
                <SavieEmptyState
                  title="Chưa có sách đang đọc dở"
                  description="Mở Thư viện để bắt đầu đọc, SAVIE sẽ tự động lưu trang hiện tại của bạn."
                />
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
                  <span>Thư viện cá nhân (PDF / EPUB)</span>
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  {personalBooks.length} cuốn
                </span>
              </div>

              {personalBooks.length === 0 ? (
                <SavieEmptyState
                  title="Chưa có sách cá nhân"
                  description="Tải lên tệp PDF hoặc EPUB riêng tư để sử dụng trên cả 3 chế độ hiển thị."
                  action={
                    <button
                      type="button"
                      onClick={onOpenUpload}
                      className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>Tải sách đầu tiên</span>
                    </button>
                  }
                />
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
                          {formatFileSize(book.fileSizeBytes)}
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
                  <span>Lịch sử đọc &amp; Đánh dấu</span>
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  {progressEntries.length} mục đã ghi nhận
                </span>
              </div>

              {progressEntries.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                  Lịch sử đọc sẽ tự động cập nhật khi bạn mở sách hoặc đánh dấu trạng thái.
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
                          <p className="font-semibold text-sm text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                            {entry.isFavorite && (
                              <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-500 shrink-0" />
                            )}
                            <span className="truncate">{entry.bookTitle}</span>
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
      )}

      {/* TAB 2: CHỈNH SỬA THÔNG TIN */}
      {activeTab === 'edit' && (
        <section className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 max-w-2xl">
          <h1 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white mb-1">
            Chỉnh sửa thông tin tài khoản
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
            Cập nhật tên người dùng (@username), tên hiển thị và ảnh đại diện. Mọi dữ liệu sách và
            tiến độ được gắn với ID tài khoản cố định.
          </p>

          {user && profile ? (
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="profile-username"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Tên người dùng (@username)
                </label>
                <div className="relative">
                  <AtSign className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="profile-username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                    className="w-full h-10 pl-8 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                {usernameFeedback.text && (
                  <p
                    className={`mt-1 text-[11px] ${
                      usernameFeedback.status === 'error'
                        ? 'text-red-600 dark:text-red-400'
                        : usernameFeedback.status === 'ok'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {usernameFeedback.text}
                  </p>
                )}
              </div>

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
                  required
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

              <button
                type="submit"
                disabled={saving || usernameFeedback.status === 'error'}
                className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Đang lưu…' : 'Lưu thay đổi'}</span>
              </button>
            </form>
          ) : (
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-sm text-slate-700 dark:text-slate-300">
                Bạn đang dùng chế độ khách cục bộ. Vui lòng đăng nhập để chỉnh sửa hồ sơ tài khoản
                đồng bộ.
              </p>
              <button
                type="button"
                onClick={onGoAuth}
                className="min-h-[42px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập / Đăng ký</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: CÀI ĐẶT QUYỀN RIÊNG TƯ */}
      {activeTab === 'privacy' && (
        <section className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 max-w-3xl space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-blue-700 dark:text-blue-400" />
            </div>
            <div>
              <h1 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white">
                Cài đặt quyền riêng tư &amp; Bảo vệ dữ liệu
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                Kiểm soát phạm vi lưu trữ sách cá nhân, tiến độ đọc và định danh tài khoản của bạn.
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="font-semibold text-slate-900 dark:text-white">
                1. Sách PDF &amp; EPUB cá nhân luôn ở chế độ riêng tư
              </p>
              <p className="text-slate-600 dark:text-slate-400 mt-1">
                Tất cả tệp sách bạn tải lên được gắn ID chủ sở hữu và bảo vệ bằng Row Level
                Security (RLS). Chỉ tài khoản của bạn mới có quyền xem, tải về hoặc xóa.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="font-semibold text-slate-900 dark:text-white">
                2. Tách biệt kho dữ liệu theo tài khoản
              </p>
              <p className="text-slate-600 dark:text-slate-400 mt-1">
                Trạng thái Yêu thích, Đang đọc, Đã hoàn thành, dấu trang và ghi chú tô sáng được
                lưu riêng cho từng tài khoản hoặc phân vùng khách trên thiết bị.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="font-semibold text-slate-900 dark:text-white">
                3. Trạng thái đồng bộ hiện tại
              </p>
              <p className="text-slate-600 dark:text-slate-400 mt-1">
                {user
                  ? `Đang đăng nhập với tài khoản ${profile?.username ? `@${profile.username}` : user.email}. Email cá nhân không được công khai cho người dùng khác.`
                  : 'Đang sử dụng bộ nhớ cục bộ của trình duyệt (chưa đăng nhập).'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: CÀI ĐẶT (BAO GỒM CÀI ĐẶT HIỂN THỊ SÁCH PC vs MOBILE) */}
      {activeTab === 'settings' && (
        <div className="space-y-6 max-w-3xl">
          {/* Cài đặt hiển thị sách */}
          <section className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400 mb-1">
                  {isMobile ? (
                    <Smartphone className="w-3.5 h-3.5" />
                  ) : (
                    <Monitor className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isMobile ? 'Thiết bị di động (PE)' : 'Máy tính (PC)'}
                  </span>
                </div>
                <h1 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white">
                  Cài đặt hiển thị sách
                </h1>
              </div>
            </div>

            {/* Master Toggle: Bật hiển thị nâng cao */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Bật hiển thị nâng cao
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {isMobile
                    ? 'Khi tắt: hiển thị Thư viện 2D gọn nhẹ. Khi bật: tự động dùng Tủ sách 3D.'
                    : 'Khi tắt: sử dụng Chế độ 1 (Thư viện 2D). Khi bật: chọn giữa Tủ sách 3D hoặc Trưng bày sách 3D.'}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={preferences.enhancedDisplayEnabled}
                aria-label="Bật hiển thị nâng cao"
                onClick={() => handleToggleEnhancedDisplay(!preferences.enhancedDisplayEnabled)}
                className={`relative w-13 h-7 rounded-full transition-colors shrink-0 ${
                  preferences.enhancedDisplayEnabled
                    ? 'bg-blue-700'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform mt-1 ${
                    preferences.enhancedDisplayEnabled ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* PC ONLY: Two selectable advanced display modes (disabled/dimmed when toggle is OFF) */}
            {!isMobile && (
              <div
                className={`space-y-3 transition-opacity ${
                  preferences.enhancedDisplayEnabled ? 'opacity-100' : 'opacity-45'
                }`}
              >
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Chọn phong cách hiển thị 3D trên PC:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={!preferences.enhancedDisplayEnabled}
                    onClick={() => {
                      updatePreferences({
                        enhancedDisplayEnabled: true,
                        displayMode: 'shelf3d',
                      });
                      showToast('Đã chọn: 1. Hiển thị sách dưới dạng tủ sách (Chế độ 2).', 'success');
                    }}
                    className={`text-left p-4 rounded-xl border transition-colors disabled:cursor-not-allowed ${
                      preferences.enhancedDisplayEnabled && preferences.displayMode !== 'showcase3d'
                        ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500'
                        : 'border-slate-200 dark:border-slate-700 hover:border-blue-500/60'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      1. Hiển thị sách dưới dạng tủ sách
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Tủ sách gỗ nhiều tầng, nút mũi tên chuyển khoang, rút sách lên bệ trưng bày phẳng.
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={!preferences.enhancedDisplayEnabled}
                    onClick={() => {
                      updatePreferences({
                        enhancedDisplayEnabled: true,
                        displayMode: 'showcase3d',
                      });
                      showToast('Đã chọn: 2. Trưng bày sách 3D (Chế độ 3).', 'success');
                    }}
                    className={`text-left p-4 rounded-xl border transition-colors disabled:cursor-not-allowed ${
                      preferences.enhancedDisplayEnabled && preferences.displayMode === 'showcase3d'
                        ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500'
                        : 'border-slate-200 dark:border-slate-700 hover:border-blue-500/60'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      2. Trưng bày sách 3D
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Trưng bày toàn cảnh theo hàng 3D, giữ chuột phải xoay 360° và đổi sách trực tiếp.
                    </p>
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 pt-1">
                  Đây là phong cách hiển thị sách đặc trưng của SAVIE, giúp trải nghiệm thư viện
                  trực quan và sinh động hơn. Các chế độ nâng cao có thể yêu cầu thiết bị có cấu
                  hình tốt.
                </p>
              </div>
            )}

            {isMobile && (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Đây là phong cách hiển thị sách đặc trưng của SAVIE, giúp trải nghiệm thư viện trực
                quan và sinh động hơn. Các chế độ nâng cao có thể yêu cầu thiết bị có cấu hình tốt.
              </p>
            )}
          </section>

          {/* Giao diện & Hiệu năng */}
          <section className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 space-y-5">
            <h2 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white">
              Giao diện &amp; Hiệu năng
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                  Chủ đề màu nền
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'light', label: 'Sáng' },
                      { id: 'paper', label: 'Giấy' },
                      { id: 'dark', label: 'Tối' },
                    ] as { id: ThemeMode; label: string }[]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => updatePreferences({ themeMode: t.id })}
                      className={`h-10 rounded-xl border text-xs font-semibold transition-colors ${
                        preferences.themeMode === t.id
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                  Chất lượng đồ họa 3D
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'lite', label: 'Nhẹ' },
                      { id: 'standard', label: 'Chuẩn' },
                      { id: 'high', label: 'Cao' },
                    ] as { id: EffectsQuality; label: string }[]
                  ).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => updatePreferences({ effectsQuality: q.id })}
                      className={`h-10 rounded-xl border text-xs font-semibold transition-colors ${
                        preferences.effectsQuality === q.id
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Giảm chuyển động (Reduce motion)
                </p>
                <p className="text-xs text-slate-500">
                  Hạn chế hiệu ứng chuyển cảnh trên tủ sách 3D và trình đọc.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.reduceMotion}
                onClick={() => updatePreferences({ reduceMotion: !preferences.reduceMotion })}
                className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
                  preferences.reduceMotion ? 'bg-blue-700' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform mt-1 ${
                    preferences.reduceMotion ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: CÂU HỎI THƯỜNG GẶP */}
      {activeTab === 'faq' && (
        <section className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 max-w-3xl space-y-4">
          <h1 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white">
            Câu hỏi thường gặp (SAVIE – Thư viện mở)
          </h1>

          <div className="space-y-3 text-xs sm:text-sm">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="font-semibold text-slate-900 dark:text-white">
                Làm sao chuyển giữa Thư viện 2D, Tủ sách 3D và Trưng bày sách 3D?
              </p>
              <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Nhấn vào ảnh đại diện ở góc trên bên phải → chọn <strong>Cài đặt</strong> → mục{' '}
                <strong>Cài đặt hiển thị sách</strong>. Khi tắt “Bật hiển thị nâng cao”, Thư viện
                dùng Chế độ 1 (2D). Trên máy tính (PC), khi bật bạn có thể chọn Tủ sách 3D hoặc
                Trưng bày sách 3D. Trên điện thoại (PE), chế độ nâng cao dùng Tủ sách 3D.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="font-semibold text-slate-900 dark:text-white">
                Ý nghĩa các biểu tượng trên bìa hoặc gáy sách là gì?
              </p>
              <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Ngôi sao vàng (★): Sách yêu thích (độc lập). Chấm tròn vàng (●): Đang đọc. Dấu tích
                xanh (✓): Đã hoàn thành. Trạng thái Đang đọc và Đã hoàn thành không đồng thời xuất
                hiện trên cùng một cuốn sách.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="font-semibold text-slate-900 dark:text-white">
                Thao tác xoay 360° và di chuyển trong 2 chế độ 3D hoạt động thế nào?
              </p>
              <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Trong <strong>Tủ sách 3D</strong>, dùng hai nút mũi tên ‹ › ở hai bên để chuyển
                khoang tủ, chạm hoặc kéo sách ra bệ trưng bày để đọc và xoay. Trong{' '}
                <strong>Trưng bày sách 3D (PC)</strong>, nhấp chuột trái chọn sách, giữ chuột phải
                kéo để xoay sách 360° và nhấp trực tiếp vào các sách ở hàng dưới để đổi sách.
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
