import React from 'react';
import { BookOpen, FileUp, LogIn, Moon, ScrollText, Sun, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import type { SavieRouteView, ThemeMode } from '../../types/savie';
import { SavieLogo } from './SavieLogo';

interface SavieHeaderProps {
  activeView: SavieRouteView;
  onNavigate: (view: SavieRouteView) => void;
  onOpenUpload: () => void;
  personalCount: number;
}

const THEME_CYCLE: { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Sáng' },
  { id: 'paper', label: 'Giấy' },
  { id: 'dark', label: 'Tối' },
];

export const SavieHeader: React.FC<SavieHeaderProps> = ({
  activeView,
  onNavigate,
  onOpenUpload,
  personalCount,
}) => {
  const { user, profile } = useAuth();
  const { preferences, updatePreferences } = usePreferences();

  const cycleTheme = () => {
    const idx = THEME_CYCLE.findIndex((t) => t.id === preferences.themeMode);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    updatePreferences({ themeMode: next.id });
  };

  const themeLabel =
    THEME_CYCLE.find((t) => t.id === preferences.themeMode)?.label || 'Sáng';

  return (
    <>
      {/* Desktop / Tablet Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-40 h-16 px-4 md:px-8 border-b border-slate-200/80 dark:border-slate-800 bg-[var(--savie-surface)] flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('library')}
          className="shrink-0 text-left rounded-lg py-1 pr-2 hover:opacity-85 transition-opacity"
          aria-label="Về không gian thư viện SAVIE"
        >
          <SavieLogo />
        </button>

        {/* Zone 2: Concise Navigation Links (Desktop / Tablet) */}
        <nav
          className="hidden md:flex items-center gap-8 text-sm font-medium"
          aria-label="Điều hướng chính SAVIE"
        >
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className={`whitespace-nowrap py-1.5 border-b-2 transition-colors ${
              activeView === 'library' || activeView === 'detail'
                ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Thư viện 3D
          </button>

          <button
            type="button"
            onClick={onOpenUpload}
            className="whitespace-nowrap py-1.5 border-b-2 border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            Tải sách lên{personalCount > 0 ? ` (${personalCount})` : ''}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('account')}
            className={`whitespace-nowrap py-1.5 border-b-2 transition-colors ${
              activeView === 'account'
                ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Tài khoản
          </button>
        </nav>

        {/* Zone 3: Theme switcher + Single Primary Account/Auth CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={cycleTheme}
            className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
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
            <span className="hidden sm:inline">{themeLabel}</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className="inline-flex items-center gap-2 h-10 pl-2 pr-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              {profile?.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  className="w-6 h-6 rounded-lg object-cover bg-blue-800"
                />
              ) : (
                <User className="w-4 h-4" />
              )}
              <span className="max-w-[120px] truncate">
                {profile?.displayName || 'Tài khoản'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>Đăng nhập</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (44px+ touch targets, <= 56px height) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 border-t border-slate-200 dark:border-slate-800 bg-[var(--savie-surface)] grid grid-cols-3 items-center px-2"
        aria-label="Điều hướng di động SAVIE"
      >
        <button
          type="button"
          onClick={() => onNavigate('library')}
          className={`flex flex-col items-center justify-center min-h-[44px] rounded-lg text-[11px] font-medium transition-colors ${
            activeView === 'library' || activeView === 'detail'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <BookOpen className="w-5 h-5 mb-0.5" />
          <span>Thư viện</span>
        </button>

        <button
          type="button"
          onClick={onOpenUpload}
          className="flex flex-col items-center justify-center min-h-[44px] rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-400"
        >
          <FileUp className="w-5 h-5 mb-0.5" />
          <span>Tải sách</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(user ? 'account' : 'auth')}
          className={`flex flex-col items-center justify-center min-h-[44px] rounded-lg text-[11px] font-medium transition-colors ${
            activeView === 'account' || activeView === 'auth'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" />
          <span>{user ? 'Tài khoản' : 'Đăng nhập'}</span>
        </button>
      </nav>
    </>
  );
};
