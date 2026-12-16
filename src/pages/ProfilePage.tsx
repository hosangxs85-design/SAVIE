import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Save, Shield, Sliders, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../context/ToastContext';
import type { ThemePreference } from '../types/database';
import type { SavieRoute } from '../types/savie';

interface ProfilePageProps {
  onNavigate: (route: SavieRoute) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onNavigate }) => {
  const { user, profile, loading, saveProfile, signOut } = useAuth();
  const { preferences, saving: prefsSaving, setTheme, updateReadingPreferences } = usePreferences();
  const { notify } = useToast();

  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setAvatarUrl(profile.avatarUrl || '');
    }
  }, [profile]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-4 animate-pulse">
        <div className="h-28 rounded-2xl bg-[var(--savie-paper)]" />
        <div className="h-64 rounded-2xl bg-[var(--savie-paper)]" />
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <div className="savie-page-enter max-w-2xl mx-auto px-4 py-14 text-center space-y-4">
        <div className="p-8 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] space-y-4">
          <UserIcon className="w-8 h-8 text-[var(--savie-blue)] mx-auto" />
          <h1 className="font-display text-2xl font-semibold">Hồ sơ &amp; Cài đặt SAVIE</h1>
          <p className="text-sm text-[var(--savie-muted)]">
            Đăng nhập để quản lý thông tin tài khoản và đồng bộ giao diện đọc cá nhân lên Supabase.
            Bạn vẫn có thể chỉnh giao diện Sáng/Giấy/Tối ngay bên dưới cho trình duyệt này.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[var(--savie-blue)] text-white text-sm font-semibold"
            >
              Đăng nhập / Đăng ký
            </button>
          </div>
        </div>

        {/* Local Preferences available even before login */}
        <div className="p-6 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] text-left space-y-4">
          <h2 className="font-display text-lg font-semibold">Giao diện trên thiết bị này</h2>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'light', label: 'Sáng (Trắng)' },
                { id: 'paper', label: 'Giấy thư viện' },
                { id: 'dark', label: 'Tối' },
              ] as { id: ThemePreference; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => void setTheme(t.id)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-semibold transition-colors ${
                  preferences.theme === t.id
                    ? 'border-[var(--savie-blue)] bg-[var(--savie-blue-soft)] text-[var(--savie-blue)]'
                    : 'border-[var(--savie-border)] text-[var(--savie-muted)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await saveProfile({
        displayName,
        avatarUrl: avatarUrl.trim() || null,
      });
      notify('Đã cập nhật hồ sơ cá nhân.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể lưu hồ sơ.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="savie-page-enter max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--savie-border)] pb-6">
        <div className="flex items-center gap-4">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border border-[var(--savie-border)]"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[var(--savie-blue-soft)] text-[var(--savie-blue)] font-display text-2xl font-semibold grid place-items-center">
              {(profile.displayName || 'S').charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold">
              {profile.displayName}
            </h1>
            <p className="text-sm text-[var(--savie-muted)]">{profile.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            void signOut().then(() => {
              notify('Đã đăng xuất.', 'info');
              onNavigate('home');
            })
          }
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--savie-border)] hover:border-rose-400 text-rose-600 dark:text-rose-400 text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          <span>Đăng xuất</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Profile Form & Account Info */}
        <div className="lg:col-span-6 space-y-6">
          <form
            onSubmit={handleSaveProfile}
            className="p-6 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] space-y-4"
          >
            <h2 className="font-display text-xl font-semibold">Thông tin hồ sơ</h2>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--savie-muted)]">Tên hiển thị</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-bg)] text-sm outline-none focus:border-[var(--savie-blue)]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--savie-muted)]">
                URL ảnh đại diện (tùy chọn)
              </span>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-bg)] text-sm outline-none focus:border-[var(--savie-blue)]"
              />
            </label>

            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--savie-blue)] hover:bg-[var(--savie-blue-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingProfile ? 'Đang lưu...' : 'Lưu hồ sơ'}</span>
            </button>
          </form>

          <div className="p-6 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] space-y-3">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[var(--savie-blue)]" />
              <h2 className="font-display text-lg font-semibold">Thông tin tài khoản</h2>
            </div>
            <dl className="divide-y divide-[var(--savie-border)] text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[var(--savie-muted)]">Email</dt>
                <dd className="font-medium truncate">{profile.email}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[var(--savie-muted)]">Xác minh email</dt>
                <dd className="font-medium inline-flex items-center gap-1.5">
                  {profile.emailConfirmed ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Đã xác minh</span>
                    </>
                  ) : (
                    <span>Chưa xác minh</span>
                  )}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[var(--savie-muted)]">Phương thức đăng nhập</dt>
                <dd className="font-medium capitalize">{profile.provider}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[var(--savie-muted)]">Ngày tham gia</dt>
                <dd className="font-medium tabular-nums">
                  {new Date(profile.createdAt).toLocaleDateString('vi-VN')}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Preferences */}
        <div className="lg:col-span-6">
          <div className="p-6 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[var(--savie-blue)]" />
                <h2 className="font-display text-xl font-semibold">Cài đặt cá nhân</h2>
              </div>
              {prefsSaving && (
                <span className="text-xs text-[var(--savie-muted)]">Đang đồng bộ...</span>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--savie-muted)]">Giao diện màu</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'light', label: 'Sáng' },
                    { id: 'paper', label: 'Giấy kem' },
                    { id: 'dark', label: 'Tối' },
                  ] as { id: ThemePreference; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => void setTheme(t.id)}
                    className={`min-h-[44px] rounded-xl border text-sm font-semibold transition-colors ${
                      preferences.theme === t.id
                        ? 'border-[var(--savie-blue)] bg-[var(--savie-blue-soft)] text-[var(--savie-blue)]'
                        : 'border-[var(--savie-border)] text-[var(--savie-muted)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[var(--savie-muted)]">
                  Cỡ chữ đọc mặc định (Giai đoạn 2)
                </span>
                <span className="font-semibold tabular-nums">{preferences.reading.fontSize}px</span>
              </div>
              <input
                type="range"
                min={13}
                max={24}
                value={preferences.reading.fontSize}
                onChange={(e) =>
                  void updateReadingPreferences({ fontSize: Number(e.target.value) })
                }
                className="w-full accent-[var(--savie-blue)]"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--savie-muted)]">
                Mức hiệu ứng kệ sách 3D (Giai đoạn 2)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'off', label: 'Tắt' },
                    { id: 'lite', label: 'Nhẹ' },
                    { id: 'standard', label: 'Chuẩn' },
                    { id: 'ultra', label: 'Cao' },
                  ] as const
                ).map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => void updateReadingPreferences({ effectsQuality: q.id })}
                    className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-colors ${
                      preferences.reading.effectsQuality === q.id
                        ? 'border-[var(--savie-blue)] bg-[var(--savie-blue-soft)] text-[var(--savie-blue)]'
                        : 'border-[var(--savie-border)] text-[var(--savie-muted)]'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-4 pt-2 border-t border-[var(--savie-border)] cursor-pointer">
              <div>
                <p className="text-sm font-medium">Giảm chuyển động giao diện</p>
                <p className="text-xs text-[var(--savie-muted)]">
                  Tắt chuyển động trang và nghiêng 3D khi di chuột.
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.reading.reduceMotion}
                onChange={(e) =>
                  void updateReadingPreferences({ reduceMotion: e.target.checked })
                }
                className="w-5 h-5 accent-[var(--savie-blue)]"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
