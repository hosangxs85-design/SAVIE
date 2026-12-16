import React, { useState } from 'react';
import { signInWithOAuthProvider, type OAuthProvider } from '../../services/authService';
import { useToast } from '../../context/ToastContext';

interface SocialAuthButtonsProps {
  disabled?: boolean;
}

export const SocialAuthButtons: React.FC<SocialAuthButtonsProps> = ({ disabled }) => {
  const { showToast } = useToast();
  const [pendingProvider, setPendingProvider] = useState<OAuthProvider | null>(null);

  const handleOAuth = async (provider: OAuthProvider) => {
    if (disabled || pendingProvider) return;
    setPendingProvider(provider);
    try {
      await signInWithOAuthProvider(provider);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể khởi tạo đăng nhập OAuth.';
      showToast(msg, 'error');
      setPendingProvider(null);
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <button
        type="button"
        disabled={disabled || Boolean(pendingProvider)}
        onClick={() => void handleOAuth('google')}
        className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium inline-flex items-center justify-center gap-2.5 disabled:opacity-50 transition-colors"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.4c-.24 1.26-.96 2.33-2.04 3.04l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.08H12z"
          />
          <path
            fill="#34A853"
            d="M12 22c2.75 0 5.06-.91 6.74-2.46l-3.3-2.56c-.91.61-2.08.98-3.44.98-2.64 0-4.88-1.78-5.68-4.18H2.91v2.64A10 10 0 0 0 12 22z"
          />
          <path
            fill="#4A90E2"
            d="M6.32 13.78A5.99 5.99 0 0 1 6 12c0-.62.11-1.22.32-1.78V7.58H2.91A10 10 0 0 0 2 12c0 1.61.39 3.14.91 4.42l3.41-2.64z"
          />
          <path
            fill="#FBBC05"
            d="M12 6.04c1.5 0 2.84.52 3.9 1.52l2.92-2.92C17.05 2.99 14.74 2 12 2A10 10 0 0 0 2.91 7.58l3.41 2.64C7.12 7.82 9.36 6.04 12 6.04z"
          />
        </svg>
        <span>
          {pendingProvider === 'google' ? 'Đang chuyển Google…' : 'Tiếp tục với Google'}
        </span>
      </button>

      <button
        type="button"
        disabled={disabled || Boolean(pendingProvider)}
        onClick={() => void handleOAuth('facebook')}
        className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium inline-flex items-center justify-center gap-2.5 disabled:opacity-50 transition-colors"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-[#1877F2]" fill="currentColor" aria-hidden="true">
          <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.1 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94z" />
        </svg>
        <span>
          {pendingProvider === 'facebook' ? 'Đang chuyển Facebook…' : 'Tiếp tục với Facebook'}
        </span>
      </button>
    </div>
  );
};
