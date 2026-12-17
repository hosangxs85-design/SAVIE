import { normalizeVietnamese } from './vietnamese';

export const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,29}$/;

export const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'savie',
  'support',
  'moderator',
  'curator',
  'staff',
  'api',
  'auth',
  'account',
  'library',
]);

export function normalizeUsername(raw: string): string {
  const ascii = normalizeVietnamese(raw)
    .replace(/^@+/, '')
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9._-]+/g, '')
    .replace(/^[._-]+|[._-]+$/g, '');
  return ascii.slice(0, 30);
}

export function validateUsername(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const trimmed = raw.trim().replace(/^@+/, '');
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Vui lòng nhập tên người dùng (@username).' };
  }
  const normalized = normalizeUsername(trimmed);
  if (normalized !== trimmed.toLowerCase()) {
    return {
      valid: false,
      normalized,
      error: 'Username chỉ gồm chữ thường a-z, số 0-9, dấu chấm (.), gạch dưới (_) hoặc gạch ngang (-).',
    };
  }
  if (normalized.length < 3 || normalized.length > 30) {
    return {
      valid: false,
      normalized,
      error: 'Username phải dài từ 3 đến 30 ký tự.',
    };
  }
  if (!USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Username phải bắt đầu bằng chữ cái hoặc số và không kết thúc bằng ký tự đặc biệt.',
    };
  }
  if (RESERVED_USERNAMES.has(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Tên người dùng này thuộc hệ thống, vui lòng chọn tên khác.',
    };
  }
  return { valid: true, normalized };
}

export function deriveInitialUsername(seed: string): string {
  const cleaned = normalizeUsername(seed);
  if (cleaned.length >= 3 && !RESERVED_USERNAMES.has(cleaned)) {
    return cleaned;
  }
  return 'docgia.savie';
}

export function resolvePublicDisplayName(identity: {
  displayName?: string | null;
  username?: string | null;
} | null): string {
  const dn = identity?.displayName?.trim();
  if (dn) return dn;
  const un = identity?.username?.trim();
  if (un) return `@${un}`;
  return 'Độc giả SAVIE';
}
