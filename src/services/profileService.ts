import type { User } from '@supabase/supabase-js';
import { isSafeHttpUrl, mapSupabaseError } from '../lib/errors';
import {
  deriveInitialUsername,
  resolvePublicDisplayName,
  validateUsername,
} from '../lib/identity';
import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabase';
import type { SavieUserProfile } from '../types/savie';

function mapRowToProfile(row: {
  id: string;
  username: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  role: 'reader' | 'curator' | 'admin';
  created_at: string;
  updated_at: string;
}): SavieUserProfile {
  const displayName = resolvePublicDisplayName({
    displayName: row.display_name,
    username: row.username,
  });
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName,
    avatarUrl: row.avatar_url && isSafeHttpUrl(row.avatar_url) ? row.avatar_url : null,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function checkUsernameAvailable(candidate: string): Promise<{
  valid: boolean;
  available: boolean;
  normalized: string;
  message?: string;
}> {
  const check = validateUsername(candidate);
  if (!check.valid) {
    return {
      valid: false,
      available: false,
      normalized: check.normalized,
      message: check.error,
    };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { valid: true, available: true, normalized: check.normalized };
  }

  const { data, error } = await supabase.rpc('is_username_available', {
    candidate: check.normalized,
  });

  if (error) {
    return {
      valid: true,
      available: true,
      normalized: check.normalized,
    };
  }

  return {
    valid: true,
    available: Boolean(data),
    normalized: check.normalized,
    message: data ? undefined : `Tên người dùng @${check.normalized} đã có người sử dụng.`,
  };
}

export async function syncAndFetchProfile(user: User): Promise<SavieUserProfile> {
  const client = requireSupabase();
  const metaName =
    (user.user_metadata?.full_name as string | undefined)?.trim() ||
    (user.user_metadata?.name as string | undefined)?.trim() ||
    'Độc giả SAVIE';
  const metaUsernameRaw =
    (user.user_metadata?.username as string | undefined) ||
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split('@')[0] ||
    'docgia';
  const fallbackUsername = deriveInitialUsername(metaUsernameRaw);

  const rawAvatar = (user.user_metadata?.avatar_url as string | undefined) || null;
  const safeAvatar = rawAvatar && isSafeHttpUrl(rawAvatar) ? rawAvatar : null;

  const { data: existing, error: fetchError } = await client
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (fetchError) {
    throw new Error(mapSupabaseError(fetchError, 'Không thể tải hồ sơ người dùng.'));
  }

  if (existing) {
    const needsSync =
      (!existing.display_name && metaName) ||
      (!existing.avatar_url && safeAvatar) ||
      (user.email && existing.email !== user.email);

    if (needsSync) {
      const { data: updated } = await client
        .from('profiles')
        .update({
          email: user.email || existing.email,
          display_name: existing.display_name || metaName,
          avatar_url: existing.avatar_url || safeAvatar,
        })
        .eq('id', user.id)
        .select('*')
        .single();
      if (updated) return mapRowToProfile(updated);
    }
    return mapRowToProfile(existing);
  }

  // Fallback insert if database trigger did not run yet
  const candidateWithSuffix = `${fallbackUsername.slice(0, 22)}.${user.id.slice(0, 5)}`;
  const { data: inserted, error: insertError } = await client
    .from('profiles')
    .upsert({
      id: user.id,
      username: candidateWithSuffix,
      email: user.email || '',
      display_name: metaName,
      avatar_url: safeAvatar,
    })
    .select('*')
    .single();

  if (insertError || !inserted) {
    throw new Error(mapSupabaseError(insertError, 'Không thể khởi tạo hồ sơ người dùng.'));
  }
  return mapRowToProfile(inserted);
}

export async function updateUserProfile(
  patch: { username?: string; displayName?: string; avatarUrl?: string | null }
): Promise<SavieUserProfile> {
  const client = requireSupabase();
  // Never trust caller-supplied user ID blindly — verify active authenticated session
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser();
  if (authError || !user) {
    throw new Error('Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
  }

  const payload: {
    username?: string;
    display_name?: string;
    avatar_url?: string | null;
  } = {};

  if (patch.username !== undefined) {
    const check = validateUsername(patch.username);
    if (!check.valid) {
      throw new Error(check.error || 'Username không hợp lệ.');
    }
    const { data: available } = await client.rpc('is_username_available', {
      candidate: check.normalized,
    });
    if (available === false) {
      throw new Error(`Tên người dùng @${check.normalized} đã được sử dụng.`);
    }
    payload.username = check.normalized;
  }

  if (patch.displayName !== undefined) {
    const trimmed = patch.displayName.trim();
    if (trimmed.length < 2 || trimmed.length > 60) {
      throw new Error('Tên hiển thị cần dài từ 2 đến 60 ký tự.');
    }
    payload.display_name = trimmed;
  }

  if (patch.avatarUrl !== undefined) {
    if (patch.avatarUrl && !isSafeHttpUrl(patch.avatarUrl)) {
      throw new Error('Đường dẫn ảnh đại diện không hợp lệ (chỉ chấp nhận http/https).');
    }
    payload.avatar_url = patch.avatarUrl ? patch.avatarUrl.trim() : null;
  }

  const { data, error } = await client
    .from('profiles')
    .update(payload)
    .eq('id', user.id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(mapSupabaseError(error, 'Không thể cập nhật hồ sơ.'));
  }
  return mapRowToProfile(data);
}
