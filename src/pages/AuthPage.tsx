import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound, LogOut, Mail, ShieldCheck } from 'lucide-react';
import { SocialAuthButtons } from '../components/auth/SocialAuthButtons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  resendVerificationEmail,
  sendPasswordResetEmail,
  signInWithEmail,
  signInWithOAuthProvider,
  signUpWithEmail,
  updateCurrentPassword,
} from '../services/authService';
import type { SavieRoute, SocialProviderId } from '../types/savie';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthPageProps {
  onNavigate: (route: SavieRoute) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const { supabaseReady, user, profile, callbackStatus, clearCallbackStatus, signOut } = useAuth();
  const { notify } = useToast();

  const [mode, setMode] = useState<AuthMode>(() =>
    callbackStatus.type === 'recovery' ? 'reset' : 'login'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<SocialProviderId | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(callbackStatus.message);

  useEffect(() => {
    if (callbackStatus.type === 'recovery') {
      setMode('reset');
      setInfoBanner(callbackStatus.message);
    } else if (callbackStatus.type === 'error' && callbackStatus.message) {
      setFormError(callbackStatus.message);
    } else if (callbackStatus.type === 'verified' && callbackStatus.message) {
      setInfoBanner(callbackStatus.message);
    }
  }, [callbackStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setInfoBanner(null);
    clearCallbackStatus();
    setBusy(true);

    try {
      if (mode === 'login') {
        await signInWithEmail({ email, password });
        notify('Đăng nhập SAVIE thành công.', 'success');
        onNavigate('library');
      } else if (mode === 'register') {
        const res = await signUpWithEmail({ email, password, displayName });
        if (res.needsEmailVerification) {
          setPendingVerifyEmail(email.trim());
          setInfoBanner(
            `Đã tạo tài khoản. Vui lòng kiểm tra hộp thư ${email.trim()} để xác minh email trước khi đăng nhập.`
          );
        } else {
          notify('Đăng ký và đăng nhập thành công.', 'success');
          onNavigate('library');
        }
      } else if (mode === 'forgot') {
        await sendPasswordResetEmail(email);
        setInfoBanner(
          `Nếu email ${email.trim()} đã đăng ký, liên kết đặt lại mật khẩu đã được gửi tới hộp thư của bạn.`
        );
      } else if (mode === 'reset') {
        await updateCurrentPassword(newPassword);
        notify('Đã cập nhật mật khẩu mới thành công.', 'success');
        setMode('login');
        onNavigate('profile');
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi xác thực.');
    } finally {
      setBusy(false);
    }
  };

  const handleOAuth = async (provider: SocialProviderId) => {
    setFormError(null);
    setOauthBusy(provider);
    try {
      await signInWithOAuthProvider(provider);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể bắt đầu đăng nhập OAuth.');
      setOauthBusy(null);
    }
  };

  const handleResendVerify = async () => {
    const target = pendingVerifyEmail || email.trim();
    if (!target) return;
    setBusy(true);
    setFormError(null);
    try {
      await resendVerificationEmail(target);
      notify(`Đã gửi lại email xác minh tới ${target}.`, 'success');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể gửi lại email xác minh.');
    } finally {
      setBusy(false);
    }
  };

  if (user && mode !== 'reset') {
    return (
      <div className="savie-page-enter max-w-xl mx-auto px-4 py-12">
        <div className="p-8 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] space-y-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-[var(--savie-blue)] shrink-0" />
            <div>
              <h1 className="font-display text-2xl font-semibold">Bạn đã đăng nhập SAVIE</h1>
              <p className="text-sm text-[var(--savie-muted)]">
                {profile?.displayName || user.email} · {user.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--savie-blue)] text-white text-sm font-semibold"
            >
              Mở hồ sơ cá nhân
            </button>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-bg)] text-sm font-semibold"
            >
              Thư viện của bạn
            </button>
            <button
              type="button"
              onClick={() => void signOut().then(() => notify('Đã đăng xuất khỏi SAVIE.', 'info'))}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--savie-border)] text-sm font-medium inline-flex items-center gap-2 text-rose-600 dark:text-rose-400"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="savie-page-enter max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Editorial Left Context */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-8 rounded-2xl bg-[var(--savie-paper)] border border-[var(--savie-border)]">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--savie-blue)]">
              SAVIE Core Identity
            </p>
            <h1 className="font-display text-3xl font-semibold leading-tight" style={{ textWrap: 'balance' }}>
              Một tài khoản cho toàn bộ tủ sách và ghi chú đọc của bạn.
            </h1>
            <p className="text-sm text-[var(--savie-muted)] leading-relaxed">
              Đăng nhập giúp đồng bộ danh sách sách cá nhân, tùy chọn giao diện đọc và bảo vệ tài
              liệu riêng tư bằng chính sách Row Level Security trên Supabase.
            </p>
          </div>

          <div className="space-y-3 pt-8 border-t border-[var(--savie-border)] text-xs text-[var(--savie-muted)]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[var(--savie-blue)] shrink-0 mt-0.5" />
              <span>Mật khẩu được quản lý và mã hóa hoàn toàn bởi Supabase Auth, không lưu cục bộ.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-[var(--savie-blue)] shrink-0 mt-0.5" />
              <span>Hỗ trợ xác minh email, khôi phục mật khẩu, Google và Facebook OAuth.</span>
            </div>
          </div>
        </div>

        {/* Auth Form Card */}
        <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-[var(--savie-surface)] border border-[var(--savie-border)] shadow-[var(--savie-shadow)] space-y-6">
          {!supabaseReady && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300/60 dark:border-amber-700/50 text-xs text-amber-950 dark:text-amber-100 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1">
                <p className="font-semibold">Chưa cấu hình kết nối Supabase</p>
                <p className="opacity-85 leading-relaxed">
                  Hãy thiết lập <code className="font-mono">VITE_SUPABASE_URL</code> và{' '}
                  <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> trong môi trường để bật
                  đăng nhập Email, Google và Facebook thật.
                </p>
              </div>
            </div>
          )}

          {/* Mode Tabs */}
          {mode !== 'reset' && (
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--savie-paper)]"
              role="tablist"
              aria-label="Chế độ tài khoản"
            >
              {[
                { id: 'login' as const, label: 'Đăng nhập' },
                { id: 'register' as const, label: 'Đăng ký' },
                { id: 'forgot' as const, label: 'Quên mật khẩu' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === t.id}
                  onClick={() => {
                    setMode(t.id);
                    setFormError(null);
                  }}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    mode === t.id
                      ? 'bg-[var(--savie-surface)] text-[var(--savie-blue)] shadow-xs'
                      : 'text-[var(--savie-muted)] hover:text-[var(--savie-ink)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl font-semibold">
              {mode === 'login' && 'Đăng nhập SAVIE'}
              {mode === 'register' && 'Tạo tài khoản mới'}
              {mode === 'forgot' && 'Khôi phục mật khẩu'}
              {mode === 'reset' && 'Đặt mật khẩu mới'}
            </h2>
            <p className="text-sm text-[var(--savie-muted)] mt-1">
              {mode === 'login' && 'Truy cập thư viện cá nhân và tùy chọn đọc của bạn.'}
              {mode === 'register' && 'Đăng ký miễn phí để đồng bộ sách trên PC và điện thoại.'}
              {mode === 'forgot' && 'Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu.'}
              {mode === 'reset' && 'Nhập mật khẩu mới tối thiểu 6 ký tự cho tài khoản SAVIE.'}
            </p>
          </div>

          {infoBanner && (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-[var(--savie-blue-soft)] border border-[var(--savie-blue)]/25 text-xs sm:text-sm text-[var(--savie-ink)] space-y-2"
            >
              <p>{infoBanner}</p>
              {pendingVerifyEmail && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResendVerify()}
                  className="font-semibold text-[var(--savie-blue)] hover:underline"
                >
                  Gửi lại email xác minh
                </button>
              )}
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-300/60 dark:border-rose-800/50 text-xs sm:text-sm text-rose-800 dark:text-rose-200"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--savie-muted)]">
                  Tên hiển thị
                </span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={80}
                  placeholder="Ví dụ: Minh Anh"
                  className="w-full h-11 px-3.5 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-bg)] text-sm outline-none focus:border-[var(--savie-blue)]"
                />
              </label>
            )}

            {mode !== 'reset' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--savie-muted)]">Email *</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@example.com"
                  className="w-full h-11 px-3.5 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-bg)] text-sm outline-none focus:border-[var(--savie-blue)]"
                />
              </label>
            )}

            {(mode === 'login' || mode === 'register') && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--savie-muted)]">Mật khẩu *</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="w-full h-11 px-3.5 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-bg)] text-sm outline-none focus:border-[var(--savie-blue)]"
                />
              </label>
            )}

            {mode === 'reset' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--savie-muted)]">
                  Mật khẩu mới *
                </span>
                <div className="relative flex items-center">
                  <KeyRound className="w-4 h-4 text-[var(--savie-muted)] absolute left-3.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Nhập mật khẩu mới"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[var(--savie-border)] bg-[var(--savie-bg)] text-sm outline-none focus:border-[var(--savie-blue)]"
                  />
                </div>
              </label>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] rounded-xl bg-[var(--savie-blue)] hover:bg-[var(--savie-blue-hover)] text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {busy
                ? 'Đang xử lý...'
                : mode === 'login'
                  ? 'Đăng nhập'
                  : mode === 'register'
                    ? 'Đăng ký tài khoản'
                    : mode === 'forgot'
                      ? 'Gửi liên kết khôi phục'
                      : 'Lưu mật khẩu mới'}
            </button>
          </form>

          {(mode === 'login' || mode === 'register') && (
            <div className="space-y-4 pt-2">
              <div className="relative flex items-center">
                <div className="flex-1 border-t border-[var(--savie-border)]" />
                <span className="px-3 text-xs text-[var(--savie-muted)]">hoặc tiếp tục với</span>
                <div className="flex-1 border-t border-[var(--savie-border)]" />
              </div>

              <SocialAuthButtons
                disabled={busy}
                busyProvider={oauthBusy}
                onSelectProvider={handleOAuth}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
