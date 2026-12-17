import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabase';
import { mapSupabaseError } from '../lib/errors';

export type OAuthProvider = 'google' | 'facebook';

export interface AuthUrlInspection {
  isRecovery: boolean;
  isEmailVerified: boolean;
  errorMessage: string | null;
}

export function inspectAuthCallbackUrl(): AuthUrlInspection {
  if (typeof window === 'undefined') {
    return { isRecovery: false, isEmailVerified: false, errorMessage: null };
  }
  const search = new URLSearchParams(window.location.search);
  const hashStr = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
  const hash = new URLSearchParams(hashStr);

  const errorDesc = search.get('error_description') || hash.get('error_description');
  const error = search.get('error') || hash.get('error');
  const type = search.get('type') || hash.get('type');

  return {
    isRecovery: type === 'recovery',
    isEmailVerified: type === 'signup' || type === 'email_change',
    errorMessage: errorDesc ? decodeURIComponent(errorDesc.replace(/\+/g, ' ')) : error,
  };
}

export function clearAuthParamsFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  ['code', 'type', 'error', 'error_code', 'error_description', 'token_hash'].forEach((k) =>
    url.searchParams.delete(k)
  );
  url.hash = '';
  window.history.replaceState({}, '', url.pathname + url.search);
}

export async function signUpWithEmail(params: {
  email: string;
  password: string;
  displayName: string;
  username?: string;
}) {
  const client = requireSupabase();
  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;

  let cleanUsername: string | undefined;
  if (params.username && params.username.trim()) {
    const { validateUsername } = await import('../lib/identity');
    const check = validateUsername(params.username);
    if (!check.valid) {
      throw new Error(check.error || 'Username không hợp lệ.');
    }
    const { data: available } = await client.rpc('is_username_available', {
      candidate: check.normalized,
    });
    if (available === false) {
      throw new Error(`Tên người dùng @${check.normalized} đã có người sử dụng.`);
    }
    cleanUsername = check.normalized;
  }

  const { data, error } = await client.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        full_name: params.displayName.trim(),
        ...(cleanUsername ? { username: cleanUsername } : {}),
      },
    },
  });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Không thể đăng ký tài khoản.'));
  }

  return {
    user: data.user,
    session: data.session,
    needsEmailVerification: Boolean(data.user && !data.session),
  };
}

export async function signInWithEmail(email: string, password: string) {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Không thể đăng nhập.'));
  }
  return data;
}

export async function signInWithOAuthProvider(provider: OAuthProvider) {
  const client = requireSupabase();
  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;

  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined,
    },
  });

  if (error) {
    throw new Error(
      mapSupabaseError(
        error,
        `Không thể khởi tạo đăng nhập ${provider === 'google' ? 'Google' : 'Facebook'}.`
      )
    );
  }
  return data;
}

export async function resendVerificationEmail(email: string) {
  const client = requireSupabase();
  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { error } = await client.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: { emailRedirectTo: redirectTo },
  });
  if (error) {
    throw new Error(mapSupabaseError(error, 'Không thể gửi lại email xác nhận.'));
  }
}

export async function sendPasswordResetEmail(email: string) {
  const client = requireSupabase();
  const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}?view=auth` : undefined;
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo,
  });
  if (error) {
    throw new Error(mapSupabaseError(error, 'Không thể gửi email đặt lại mật khẩu.'));
  }
}

export async function updateAccountPassword(newPassword: string) {
  const client = requireSupabase();
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(mapSupabaseError(error, 'Không thể cập nhật mật khẩu mới.'));
  }
}

export async function signOutAccount() {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(mapSupabaseError(error, 'Không thể đăng xuất.'));
  }
}
