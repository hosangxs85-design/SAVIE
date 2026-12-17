import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

const rawUrl = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const rawAnonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

function isValidSupabaseHttpUrl(value: string): boolean {
  if (!value) return false;
  if (
    value.includes('your-project-ref') ||
    value.includes('MY_SUPABASE') ||
    value.includes('<')
  ) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidAnonKey(value: string): boolean {
  if (!value) return false;
  if (value.startsWith('sb_secret_')) return false;
  return (
    !value.includes('your-supabase-anon-key') &&
    !value.includes('MY_SUPABASE') &&
    !value.includes('<')
  );
}

function initSupabaseClient(): {
  client: SupabaseClient<Database> | null;
  configError: string | null;
} {
  if (!rawUrl && !rawAnonKey) {
    return { client: null, configError: null };
  }
  if (!isValidSupabaseHttpUrl(rawUrl)) {
    return {
      client: null,
      configError: 'VITE_SUPABASE_URL không phải địa chỉ HTTP/HTTPS hợp lệ.',
    };
  }
  if (!isValidAnonKey(rawAnonKey)) {
    return {
      client: null,
      configError: 'VITE_SUPABASE_ANON_KEY chưa phải khóa hợp lệ.',
    };
  }
  try {
    const client = createClient<Database>(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    });
    return { client, configError: null };
  } catch (err) {
    return {
      client: null,
      configError: err instanceof Error ? err.message : 'Không thể khởi tạo Supabase client.',
    };
  }
}

const initialized = initSupabaseClient();

export const supabase: SupabaseClient<Database> | null = initialized.client;
export const supabaseConfigError: string | null = initialized.configError;
export const isSupabaseConfigured = Boolean(supabase);

export function requireSupabase(): SupabaseClient<Database> {
  if (!supabase) {
    throw new Error(
      supabaseConfigError ||
        'Supabase chưa được cấu hình. Vui lòng thiết lập VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY.'
    );
  }
  return supabase;
}
