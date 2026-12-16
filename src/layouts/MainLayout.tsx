import React from 'react';
import { BookMarked, Compass, Home, LogIn, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { SavieRoute } from '../types/savie';
import { SavieLogo } from '../components/common/SavieLogo';

interface MainLayoutProps {
  currentRoute: SavieRoute;
  onNavigate: (route: SavieRoute) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: Exclude<SavieRoute, 'auth'>; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'home', label: 'Trang chủ', icon: Home },
  { id: 'explore', label: 'Khám phá', icon: Compass },
  { id: 'library', label: 'Thư viện', icon: BookMarked },
  { id: 'profile', label: 'Hồ sơ', icon: User },
];

export const MainLayout: React.FC<MainLayoutProps> = ({ currentRoute, onNavigate, children }) => {
  const { user, profile } = useAuth();

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--savie-bg)] text-[var(--savie-ink)]">
      {/* Desktop & Tablet Header — Strict 3-zone contract */}
      <header className="sticky top-0 z-40 border-b border-[var(--savie-border)] bg-[var(--savie-surface)]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-14 md:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-left focus-visible:outline-2 focus-visible:outline-[var(--savie-blue)] rounded-lg"
            aria-label="SAVIE Trang chủ"
          >
            <SavieLogo />
          </button>

          {/* Zone 2: Clean Single-Line Nav Links (Tablet & Desktop) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => {
              const active = currentRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-[var(--savie-blue)] border-[var(--savie-blue)]'
                      : 'text-[var(--savie-muted)] border-transparent hover:text-[var(--savie-ink)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-paper)] hover:border-[var(--savie-blue)] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                {profile?.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 text-[var(--savie-blue)]" />
                )}
                <span className="max-w-[120px] truncate">{profile?.displayName || 'Tài khoản'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--savie-blue)] hover:bg-[var(--savie-blue-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-12">{children}</main>

      {/* Minimal Library Footer */}
      <footer className="hidden md:block border-t border-[var(--savie-border)] bg-[var(--savie-surface)]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--savie-muted)]">
          <div className="flex items-center gap-3">
            <span className="font-display font-semibold text-sm text-[var(--savie-ink)]">SAVIE</span>
            <span>·</span>
            <span>SAVIE Reading · SAVIE Core · SAVIE Library</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:text-[var(--savie-ink)]"
            >
              Trang chủ
            </button>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="hover:text-[var(--savie-ink)]"
            >
              Khám phá
            </button>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="hover:text-[var(--savie-ink)]"
            >
              Thư viện cá nhân
            </button>
            <span>© {new Date().getFullYear()} SAVIE</span>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Thumb Bottom Navigation (<= 64px height, within 15% mobile cap) */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-[var(--savie-border)] bg-[var(--savie-surface)]/95 backdrop-blur-md grid grid-cols-4 items-center px-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = currentRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-lg transition-colors ${
                active ? 'text-[var(--savie-blue)]' : 'text-[var(--savie-muted)]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
