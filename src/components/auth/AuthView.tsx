import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  AtSign,
  CheckCircle2,
  KeyRound,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { normalizeUsername, validateUsername } from '../../lib/identity';
import { supabaseConfigError } from '../../lib/supabase';
import {
  resendVerificationEmail,
  sendPasswordResetEmail,
  signInWithEmail,
  signUpWithEmail,
  updateAccountPassword,
} from '../../services/authService';
import { checkUsernameAvailable } from '../../services/profileService';
import { SocialAuthButtons } from './SocialAuthButtons';

type AuthMode = 'signin' | 'signup' | 'forgot' | 'recovery';

interface AuthViewProps {
  onSuccess: () => void;
  onBackToLibrary: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onSuccess, onBackToLibrary }) => {
  const {
    isConfigured,
    recoveryMode,
    emailVerifiedNotice,
    callbackError,
    clearNotices,
    exitRecoveryMode,
  } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<AuthMode>(recoveryMode ? 'recovery' : 'signin');
  const [username, setUsername] = useState('');
  const [usernameHint, setUsernameHint] = useState<{
    status: 'idle' | 'checking' | 'ok' | 'error';
    text: string;
  }>({ status: 'idle', text: '' });
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(callbackError);
  const [infoMsg, setInfoMsg] = useState<string | null>(
    emailVerifiedNotice ? 'Email của bạn đã được xác minh thành công. Bạn có thể đăng nhập ngay.' : null
  );
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  const activeMode: AuthMode = recoveryMode ? 'recovery' : mode;

  // Debounced live username availability check during sign up
  useEffect(() => {
    if (activeMode !== 'signup') return;
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameHint({ status: 'idle', text: '' });
      return;
    }
    const localCheck = validateUsername(trimmed);
    if (!localCheck.valid) {
      setUsernameHint({ status: 'error', text: localCheck.error || 'Username chưa hợp lệ.' });
      return;
    }
    setUsernameHint({ status: 'checking', text: 'Đang kiểm tra…' });
    const timer = window.setTimeout(() => {
      void checkUsernameAvailable(trimmed).then((res) => {
        if (!res.valid) {
          setUsernameHint({ status: 'error', text: res.message || 'Username không hợp lệ.' });
        } else if (!res.available) {
          setUsernameHint({
            status: 'error',
            text: res.message || `@${res.normalized} đã được sử dụng.`,
          });
        } else {
          setUsernameHint({ status: 'ok', text: `@${res.normalized} khả dụng` });
        }
      });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [activeMode, username]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    clearNotices();

    if (!isConfigured) {
      setErrorMsg(
        supabaseConfigError ||
          'Máy chủ Supabase chưa được cấu hình (thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY).'
      );
      return;
    }

    setBusy(true);
    try {
      if (activeMode === 'signin') {
        await signInWithEmail(email, password);
        showToast('Đăng nhập SAVIE thành công.', 'success');
        onSuccess();
      } else if (activeMode === 'signup') {
        const uCheck = validateUsername(username);
        if (!uCheck.valid) {
          throw new Error(uCheck.error || 'Tên người dùng (@username) không hợp lệ.');
        }
        if (displayName.trim().length < 2) {
          throw new Error('Tên hiển thị cần tối thiểu 2 ký tự.');
        }
        if (password.length < 6) {
          throw new Error('Mật khẩu cần tối thiểu 6 ký tự.');
        }
        if (password !== confirmPassword) {
          throw new Error('Mật khẩu xác nhận chưa trùng khớp.');
        }
        const res = await signUpWithEmail({
          email,
          password,
          displayName,
          username: uCheck.normalized,
        });
        if (res.needsEmailVerification) {
          setUnverifiedEmail(email.trim());
          setInfoMsg(
            'Tài khoản đã được tạo! Vui lòng mở hộp thư đến và nhấn vào liên kết xác minh trước khi đăng nhập.'
          );
          setMode('signin');
        } else {
          showToast('Đăng ký tài khoản SAVIE thành công.', 'success');
          onSuccess();
        }
      } else if (activeMode === 'forgot') {
        if (!email.trim()) throw new Error('Vui lòng nhập địa chỉ email đã đăng ký.');
        await sendPasswordResetEmail(email);
        setInfoMsg(
          'Nếu email tồn tại trong hệ thống, SAVIE đã gửi liên kết đặt lại mật khẩu vào hộp thư của bạn.'
        );
      } else if (activeMode === 'recovery') {
        if (password.length < 6) {
          throw new Error('Mật khẩu mới cần tối thiểu 6 ký tự.');
        }
        if (password !== confirmPassword) {
          throw new Error('Mật khẩu mới xác nhận chưa trùng khớp.');
        }
        await updateAccountPassword(password);
        exitRecoveryMode();
        showToast('Đã cập nhật mật khẩu mới thành công.', 'success');
        onSuccess();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Thao tác không thành công.';
      setErrorMsg(msg);
      if (msg.toLowerCase().includes('xác minh')) {
        setUnverifiedEmail(email.trim());
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    const target = unverifiedEmail || email.trim();
    if (!target) return;
    setBusy(true);
    try {
      await resendVerificationEmail(target);
      setInfoMsg(`Đã gửi lại email xác minh tới ${target}.`);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể gửi lại email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-24 md:pb-12 px-4 py-8 md:py-12 flex items-start md:items-center justify-center bg-[var(--savie-bg)]">
      <div className="w-full max-w-md bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 md:p-8">
        <div className="flex items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={onBackToLibrary}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại kệ sách 3D</span>
          </button>
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            SAVIE Account
          </span>
        </div>

        <h1 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white mb-1.5">
          {activeMode === 'signin'
            ? 'Đăng nhập tài khoản SAVIE'
            : activeMode === 'signup'
              ? 'Tạo tài khoản đọc sách'
              : activeMode === 'forgot'
                ? 'Khôi phục mật khẩu'
                : 'Đặt mật khẩu mới'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
          {activeMode === 'signin'
            ? 'Đồng bộ tiến độ đọc, tủ sách PDF/EPUB riêng tư và tùy biến không gian đọc của bạn.'
            : activeMode === 'signup'
              ? 'Chọn tên người dùng (@username) duy nhất và tên hiển thị thống nhất trên toàn SAVIE.'
              : activeMode === 'forgot'
                ? 'Nhập email tài khoản để nhận liên kết đặt lại mật khẩu từ Supabase Auth.'
                : 'Nhập mật khẩu mới cho tài khoản SAVIE của bạn.'}
        </p>

        {!isConfigured && (
          <div className="mb-5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs leading-relaxed flex gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold mb-1">
                {supabaseConfigError ? 'Cấu hình Supabase chưa hợp lệ' : 'Chưa cấu hình biến môi trường Supabase'}
              </p>
              <p>
                {supabaseConfigError ? `${supabaseConfigError} ` : ''}
                Nhà phát triển cần thiết lập <code>VITE_SUPABASE_URL</code> (dạng{' '}
                <code>https://...supabase.co</code>) và <code>VITE_SUPABASE_ANON_KEY</code> công khai
                (tuyệt đối không dùng <code>sb_secret_*</code>). Bạn vẫn có thể đọc thư viện mẫu và tải
                sách cá nhân lưu cục bộ ngay bây giờ.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200 text-xs leading-relaxed">
            <p>{errorMsg}</p>
            {unverifiedEmail && (
              <button
                type="button"
                onClick={() => void handleResendVerification()}
                disabled={busy}
                className="mt-2 font-semibold underline text-red-800 dark:text-red-300"
              >
                Gửi lại email xác minh cho {unverifiedEmail}
              </button>
            )}
          </div>
        )}

        {infoMsg && (
          <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs leading-relaxed flex gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{infoMsg}</span>
          </div>
        )}

        {(activeMode === 'signin' || activeMode === 'signup') && (
          <div className="mb-5">
            <SocialAuthButtons disabled={!isConfigured || busy} />
            <div className="relative my-5 flex items-center">
              <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
              <span className="px-3 text-xs text-slate-400">hoặc bằng Email</span>
              <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
            </div>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {activeMode === 'signup' && (
            <>
              <div>
                <label
                  htmlFor="auth-username"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Tên người dùng duy nhất (@username)
                </label>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="auth-username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                    placeholder="minhkhoi.doc"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                {usernameHint.text && (
                  <p
                    className={`mt-1 text-[11px] ${
                      usernameHint.status === 'error'
                        ? 'text-red-600 dark:text-red-400'
                        : usernameHint.status === 'ok'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {usernameHint.text}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="auth-display-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Tên hiển thị
                </label>
                <input
                  id="auth-display-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ví dụ: Minh Khôi"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </>
          )}

          {activeMode !== 'recovery' && (
            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@example.com"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {activeMode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {activeMode === 'recovery' ? 'Mật khẩu mới' : 'Mật khẩu'}
                </label>
                {activeMode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                )}
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {(activeMode === 'signup' || activeMode === 'recovery') && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Xác nhận mật khẩu
              </label>
              <input
                id="auth-confirm-password"
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !isConfigured}
            className="w-full min-h-[44px] rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            {busy
              ? 'Đang xử lý…'
              : activeMode === 'signin'
                ? 'Đăng nhập'
                : activeMode === 'signup'
                  ? 'Đăng ký tài khoản'
                  : activeMode === 'forgot'
                    ? 'Gửi liên kết đặt lại mật khẩu'
                    : 'Lưu mật khẩu mới'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-center text-sm text-slate-600 dark:text-slate-400">
          {activeMode === 'signin' ? (
            <>
              Chưa có tài khoản?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="font-semibold text-blue-700 dark:text-blue-400 hover:underline"
              >
                Đăng ký ngay
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (recoveryMode) exitRecoveryMode();
                setMode('signin');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="font-semibold text-blue-700 dark:text-blue-400 hover:underline"
            >
              Quay lại đăng nhập
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>Bảo vệ bởi Supabase Auth &amp; Row Level Security</span>
        </div>
      </div>
    </div>
  );
};
