export class SavieError extends Error {
  readonly code: string;
  constructor(message: string, code = 'UNKNOWN') {
    super(message);
    this.name = 'SavieError';
    this.code = code;
  }
}

export function mapSupabaseError(error: unknown, fallback = 'Đã có lỗi xảy ra. Vui lòng thử lại.'): string {
  if (!error) return fallback;
  const raw = typeof error === 'string' ? error : (error as { message?: string }).message || fallback;
  const msg = raw.toLowerCase();

  if (msg.includes('invalid login credentials')) {
    return 'Email hoặc mật khẩu không chính xác.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Email chưa được xác minh. Vui lòng kiểm tra hộp thư đến hoặc gửi lại liên kết xác nhận.';
  }
  if (msg.includes('user already registered')) {
    return 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng chức năng quên mật khẩu.';
  }
  if (msg.includes('password should be at least')) {
    return 'Mật khẩu cần tối thiểu 6 ký tự.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Bạn thao tác quá nhanh. Vui lòng đợi một lát rồi thử lại.';
  }
  if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
    return 'Nhà cung cấp đăng nhập OAuth này chưa được kích hoạt trong cấu hình Supabase.';
  }
  if (
    msg.includes('idx_profiles_username') ||
    msg.includes('duplicate key') ||
    msg.includes('unique constraint')
  ) {
    return 'Tên người dùng (@username) này đã được sử dụng. Vui lòng chọn tên khác.';
  }
  if (msg.includes('profiles_username_format_chk')) {
    return 'Tên người dùng (@username) không đúng định dạng quy định.';
  }
  if (msg.includes('row-level security') || msg.includes('permission denied')) {
    return 'Bạn không có quyền thực hiện thao tác này trên dữ liệu riêng tư.';
  }
  return raw;
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/') || trimmed.startsWith('/assets/')) return true;
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
