import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  BookOpenCheck,
  Edit3,
  HelpCircle,
  Home,
  Library,
  LogIn,
  LogOut,
  Moon,
  ScrollText,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Shuffle,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { isSafeHttpUrl } from '../../lib/errors';
import { matchesBookQuery } from '../../lib/bookHelpers';
import { resolvePublicDisplayName } from '../../lib/identity';
import type {
  SavieAccountTab,
  SavieBook,
  SavieRouteView,
  ThemeMode,
} from '../../types/savie';
import { SavieLogo } from './SavieLogo';

interface SavieHeaderProps {
  activeView: SavieRouteView;
  books: SavieBook[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onPickRandomBook: () => void;
  onSelectSearchBook: (book: SavieBook) => void;
  onNavigate: (view: SavieRouteView) => void;
  onOpenAccountTab: (tab: SavieAccountTab) => void;
  readingCount: number;
}

const THEME_CYCLE: { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Sáng' },
  { id: 'paper', label: 'Giấy' },
  { id: 'dark', label: 'Tối' },
];

export const SavieHeader: React.FC<SavieHeaderProps> = ({
  activeView,
  books,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onPickRandomBook,
  onSelectSearchBook,
  onNavigate,
  onOpenAccountTab,
  readingCount,
}) => {
  const { user, profile, signOut } = useAuth();
  const { preferences, updatePreferences } = usePreferences();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchDesktopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (searchDesktopRef.current && !searchDesktopRef.current.contains(target)) {
        setSearchFocused(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setSearchFocused(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const searchMatches = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return books.filter((b) => matchesBookQuery(b, searchQuery)).slice(0, 6);
  }, [books, searchQuery]);

  const cycleTheme = () => {
    const idx = THEME_CYCLE.findIndex((t) => t.id === preferences.themeMode);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    updatePreferences({ themeMode: next.id });
  };

  const themeLabel =
    THEME_CYCLE.find((t) => t.id === preferences.themeMode)?.label || 'Sáng';

  const displayName = resolvePublicDisplayName(profile);
  const usernameHandle = profile?.username ? `@${profile.username}` : null;
  const validAvatar =
    profile?.avatarUrl && isSafeHttpUrl(profile.avatarUrl) ? profile.avatarUrl : null;

  const isLibraryActive = activeView === 'library' || activeView === 'detail';

  const handleOpenMenuTab = (tab: SavieAccountTab) => {
    setMenuOpen(false);
    onOpenAccountTab(tab);
  };

  return (
    <>
      {/* Unified Header — Strict Left-to-Right Order:
          PC: Brand -> 1. Trang chủ -> 2. Thư viện -> 3. Đang đọc | 4. Ngẫu nhiên -> 5. Tìm kiếm -> 6. Avatar
          Mobile (PE): Brand | Ngẫu nhiên -> Tìm kiếm -> Avatar (Top-Right) */}
      <header className="sticky top-0 z-40 h-16 px-3 sm:px-4 md:px-6 border-b border-slate-200/80 dark:border-slate-800 bg-[var(--savie-surface)] flex items-center justify-between gap-2 sm:gap-4">
        {/* Left Zone: Brand + Primary PC Navigation (Trang chủ -> Thư viện -> Đang đọc) */}
        <div className="flex items-center gap-4 lg:gap-7 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="shrink-0 text-left rounded-lg py-1 pr-1 hover:opacity-85 transition-opacity"
            aria-label="Về trang chủ thư viện SAVIE"
          >
            <SavieLogo />
          </button>

          <nav
            className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium"
            aria-label="Điều hướng chính SAVIE"
          >
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className={`whitespace-nowrap py-1.5 border-b-2 transition-colors ${
                activeView === 'home'
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Trang chủ
            </button>

            <button
              type="button"
              onClick={() => onNavigate('library')}
              className={`whitespace-nowrap py-1.5 border-b-2 transition-colors ${
                isLibraryActive
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Thư viện
            </button>

            <button
              type="button"
              onClick={() => onNavigate('reading')}
              className={`whitespace-nowrap py-1.5 border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                activeView === 'reading'
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Đang đọc</span>
              {readingCount > 0 && (
                <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                  ({readingCount})
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Right Zone (Exact Order): [Theme] -> 4. Chọn sách ngẫu nhiên -> 5. Thanh tìm kiếm -> 6. Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-1 justify-end min-w-0">
          <button
            type="button"
            onClick={cycleTheme}
            className="hidden lg:inline-flex items-center gap-1.5 h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            title="Chuyển nền giao diện: Sáng · Giấy · Tối"
            aria-label={`Giao diện hiện tại: ${themeLabel}. Nhấn để đổi`}
          >
            {preferences.themeMode === 'dark' ? (
              <Moon className="w-4 h-4 text-blue-400" />
            ) : preferences.themeMode === 'paper' ? (
              <ScrollText className="w-4 h-4 text-amber-700" />
            ) : (
              <Sun className="w-4 h-4 text-blue-700" />
            )}
            <span>{themeLabel}</span>
          </button>

          {/* 4. Random Book Button (immediately left of Search bar) */}
          <button
            type="button"
            onClick={onPickRandomBook}
            disabled={books.length === 0}
            className="shrink-0 min-w-[44px] h-10 px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-blue-50/70 dark:hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-1.5 text-xs font-medium disabled:opacity-40"
            title="Chọn một cuốn sách ngẫu nhiên từ thư viện"
            aria-label="Chọn sách ngẫu nhiên"
          >
            <Shuffle className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <span className="hidden xl:inline whitespace-nowrap">Ngẫu nhiên</span>
          </button>

          {/* 5. Global Book Search Input (immediately left of User Avatar) */}
          <div
            ref={searchDesktopRef}
            className="relative flex-1 max-w-[170px] sm:max-w-[260px] md:max-w-[300px]"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchFocused(false);
                onSearchSubmit(searchQuery);
              }}
              className="relative flex items-center"
            >
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Tìm tên sách, tác giả, thể loại…"
                aria-label="Tìm kiếm sách trong thư viện SAVIE"
                className="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-[var(--savie-surface)] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {/* Quick live search dropdown */}
            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute right-0 left-0 sm:left-auto sm:w-80 mt-2 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 shadow-xl py-2 z-50">
                {searchMatches.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    Không tìm thấy sách phù hợp với “{searchQuery.trim()}”.
                  </p>
                ) : (
                  <>
                    <div className="px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Kết quả trong thư viện
                    </div>
                    {searchMatches.map((b) => (
                      <button
                        key={b.bookKey}
                        type="button"
                        onClick={() => {
                          setSearchFocused(false);
                          onSelectSearchBook(b);
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center gap-3 transition-colors"
                      >
                        <div
                          className="w-8 h-11 rounded-md shrink-0 overflow-hidden border border-slate-200/70 dark:border-slate-700 flex items-center justify-center text-[9px] font-semibold"
                          style={{ backgroundColor: b.primaryColor, color: b.secondaryColor }}
                        >
                          {b.frontCoverUrl ? (
                            <img
                              src={b.frontCoverUrl}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            b.title.slice(0, 2)
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {b.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {b.author} · {b.genre}
                          </p>
                        </div>
                      </button>
                    ))}
                    <div className="mt-1 pt-1 border-t border-slate-100 dark:border-slate-800 px-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSearchFocused(false);
                          onSearchSubmit(searchQuery);
                        }}
                        className="w-full py-1.5 text-center text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        Xem tất cả kết quả trong Thư viện
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* 6. User Account Avatar Dropdown (Top-Right Corner) */}
          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label={user ? `Menu tài khoản ${displayName}` : 'Menu tài khoản và cài đặt'}
              className="w-10 h-10 rounded-full border-2 border-blue-700/20 dark:border-blue-400/30 bg-blue-700 hover:bg-blue-800 text-white flex items-center justify-center overflow-hidden shadow-sm transition-colors"
            >
              {user && validAvatar ? (
                <img
                  src={validAvatar}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : user ? (
                <span className="text-xs font-bold uppercase">
                  {displayName.slice(0, 2)}
                </span>
              ) : (
                <User className="w-4 h-4" />
              )}
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 shadow-xl py-2 z-50"
              >
                <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {user ? displayName : 'Độc giả SAVIE'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {user
                      ? usernameHandle || user.email || 'Tài khoản SAVIE'
                      : 'Chế độ đọc cục bộ trên thiết bị'}
                  </p>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleOpenMenuTab('profile')}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <User className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  <span>Hồ sơ cá nhân</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleOpenMenuTab('edit')}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <Edit3 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  <span>Chỉnh sửa thông tin</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleOpenMenuTab('privacy')}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <Shield className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  <span>Cài đặt quyền riêng tư</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleOpenMenuTab('settings')}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <Settings className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  <span>Cài đặt</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleOpenMenuTab('faq')}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <HelpCircle className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  <span>Câu hỏi thường gặp</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate('admin');
                  }}
                  className={`w-full px-4 py-2.5 text-left text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 ${
                    activeView === 'admin'
                      ? 'text-blue-700 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/30 font-semibold'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  <span>Quản trị thư viện</span>
                </button>

                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                {user ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      void signOut();
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2.5"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Đăng xuất</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate('auth');
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Đăng nhập / Đăng ký</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (Strictly: Trang chủ · Thư viện · Đang đọc, ≥44px targets) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-15 border-t border-slate-200 dark:border-slate-800 bg-[var(--savie-surface)] grid grid-cols-3 items-center px-2"
        aria-label="Điều hướng di động SAVIE"
      >
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`flex flex-col items-center justify-center min-h-[46px] rounded-xl text-[11px] font-medium transition-colors ${
            activeView === 'home'
              ? 'text-blue-700 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span>Trang chủ</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('library')}
          className={`flex flex-col items-center justify-center min-h-[46px] rounded-xl text-[11px] font-medium transition-colors ${
            isLibraryActive
              ? 'text-blue-700 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Library className="w-5 h-5 mb-0.5" />
          <span>Thư viện</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reading')}
          className={`flex flex-col items-center justify-center min-h-[46px] rounded-xl text-[11px] font-medium transition-colors relative ${
            activeView === 'reading'
              ? 'text-blue-700 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <div className="relative">
            {activeView === 'reading' ? (
              <BookOpenCheck className="w-5 h-5 mb-0.5" />
            ) : (
              <BookOpen className="w-5 h-5 mb-0.5" />
            )}
            {readingCount > 0 && (
              <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-700 text-white text-[9px] font-bold flex items-center justify-center">
                {readingCount}
              </span>
            )}
          </div>
          <span>Đang đọc</span>
        </button>
      </nav>
    </>
  );
};
