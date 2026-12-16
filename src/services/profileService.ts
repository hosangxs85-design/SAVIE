import type { User } from '@supabase/supabase-js';
import { isSafeHttpUrl, mapSupabaseError } from '../lib/errors';
import { requireSupabase, supabase } from '../lib/supabase';
import type { SavieUserProfile } from '../types/savie';

function mapRowToProfile(row: {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  role: 'reader' | 'curator' | 'admin';
  created_at: string;
  updated_at: string;
}): SavieUserProfile {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    avatarUrl: row.avatar_url && isSafeHttpUrl(row.avatar_url) ? row.avatar_url : null,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function syncAndFetchProfile(user: User): Promise<SavieUserProfile> {
  const client = requireSupabase();
  const metaName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split('@')[0] ||
    'Độc giả SAVIE';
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

  const { data: inserted, error: insertError } = await client
    .from('profiles')
    .upsert({
      id: user.id,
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
  userId: string,
  patch: { displayName?: string; avatarUrl?: string | null }
): Promise<SavieUserProfile> {
  if (!supabase) {
    throw new Error('Supabase chưa được cấu hình.');
  }
  if (patch.avatarUrl && !isSafeHttpUrl(patch.avatarUrl)) {
    throw new Error('Đường dẫn ảnh đại diện không hợp lệ (chỉ chấp nhận http/https).');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      ...(patch.displayName !== undefined ? { display_name: patch.displayName.trim() } : {}),
      ...(patch.avatarUrl !== undefined ? { avatar_url: patch.avatarUrl || null } : {}),
    })
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(mapSupabaseError(error, 'Không thể cập nhật hồ sơ.'));
  }
  return mapRowToProfile(data);
}
