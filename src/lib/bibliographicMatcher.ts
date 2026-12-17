import { normalizeVietnamese } from './vietnamese.ts';
import type { SavieVerificationInfo, VerificationStatus } from '../types/savie.ts';

export interface EditionMatchQuery {
  title: string;
  author?: string;
  isbn?: string;
  language?: string;
  publisher?: string;
  publishedYear?: string;
}

export interface EditionCandidateInfo {
  title: string;
  authors: string[];
  isbn10?: string;
  isbn13?: string;
  language?: string;
  publisher?: string;
  publishedYear?: string;
  editionLabel?: string;
  coverUrl?: string | null;
}

export interface EditionMatchEvaluation {
  score: number;
  accepted: boolean;
  matchedFields: string[];
  mismatchedFields: string[];
  exactIsbnMatch: boolean;
  titleMatch: boolean;
  authorMatch: boolean;
  reason: string;
}

export function normalizeIsbn(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function isValidIsbnFormat(raw: string | null | undefined): boolean {
  const clean = normalizeIsbn(raw);
  if (clean.length === 10) {
    let sum = 0;
    for (let i = 0; i < 10; i++) {
      const ch = clean[i];
      const val = i === 9 && ch === 'X' ? 10 : Number(ch);
      if (!Number.isInteger(val)) return false;
      sum += val * (10 - i);
    }
    return sum % 11 === 0;
  }
  if (clean.length === 13 && /^\d{13}$/.test(clean)) {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      sum += Number(clean[i]) * (i % 2 === 0 ? 1 : 3);
    }
    const check = (10 - (sum % 10)) % 10;
    return check === Number(clean[12]);
  }
  return false;
}

function normalizeToken(value: string | null | undefined): string {
  return normalizeVietnamese(value || '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenOverlapRatio(a: string, b: string): number {
  const ta = new Set(normalizeToken(a).split(' ').filter(Boolean));
  const tb = new Set(normalizeToken(b).split(' ').filter(Boolean));
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) {
    if (tb.has(t)) shared += 1;
  }
  return shared / Math.max(ta.size, tb.size);
}

function normalizeLanguageCode(lang: string | null | undefined): string {
  const l = normalizeToken(lang);
  if (!l) return '';
  if (l.includes('viet') || l === 'vi' || l === 'vie') return 'vi';
  if (l.includes('anh') || l === 'en' || l === 'eng' || l.includes('english')) return 'en';
  if (l.includes('phap') || l === 'fr' || l === 'fre' || l === 'fra' || l.includes('french')) return 'fr';
  if (l.includes('nhat') || l === 'ja' || l === 'jpn' || l.includes('japanese')) return 'ja';
  return l.slice(0, 2);
}

/**
 * Evaluates whether a candidate edition & cover strictly matches the requested book/edition.
 * Never picks the first hit blindly: requires strong title+author alignment or exact ISBN match.
 */
export function evaluateEditionMatch(
  query: EditionMatchQuery,
  candidate: EditionCandidateInfo
): EditionMatchEvaluation {
  const matchedFields: string[] = [];
  const mismatchedFields: string[] = [];
  let score = 0;

  const qIsbn = normalizeIsbn(query.isbn);
  const cIsbn10 = normalizeIsbn(candidate.isbn10);
  const cIsbn13 = normalizeIsbn(candidate.isbn13);
  const exactIsbnMatch = Boolean(qIsbn && (qIsbn === cIsbn10 || qIsbn === cIsbn13));
  if (exactIsbnMatch) {
    score += 50;
    matchedFields.push('ISBN');
  } else if (qIsbn && (cIsbn10 || cIsbn13)) {
    mismatchedFields.push('ISBN');
    score -= 20;
  }

  const qTitle = normalizeToken(query.title);
  const cTitle = normalizeToken(candidate.title);
  const titleRatio = tokenOverlapRatio(query.title, candidate.title);
  const titleContains = Boolean(qTitle && cTitle && (cTitle.includes(qTitle) || qTitle.includes(cTitle)));
  const titleMatch = exactIsbnMatch || titleRatio >= 0.55 || titleContains;

  if (qTitle && cTitle) {
    if (qTitle === cTitle) {
      score += 32;
      matchedFields.push('Tên sách (khớp chính xác)');
    } else if (titleContains || titleRatio >= 0.6) {
      score += 24;
      matchedFields.push('Tên sách');
    } else if (titleRatio >= 0.35) {
      score += 10;
      matchedFields.push('Tên sách (một phần)');
    } else {
      score -= 25;
      mismatchedFields.push('Tên sách');
    }
  }

  let authorMatch = false;
  if (query.author && candidate.authors.length > 0) {
    const bestAuthorRatio = Math.max(
      ...candidate.authors.map((a) => tokenOverlapRatio(query.author!, a))
    );
    const qAuthNorm = normalizeToken(query.author);
    const anyContains = candidate.authors.some((a) => {
      const ca = normalizeToken(a);
      return ca.includes(qAuthNorm) || qAuthNorm.includes(ca);
    });
    if (bestAuthorRatio >= 0.5 || anyContains) {
      authorMatch = true;
      score += 20;
      matchedFields.push('Tác giả');
    } else {
      score -= 15;
      mismatchedFields.push('Tác giả');
    }
  } else if (!query.author) {
    authorMatch = true;
  }

  if (query.publisher && candidate.publisher) {
    const pubRatio = tokenOverlapRatio(query.publisher, candidate.publisher);
    if (pubRatio >= 0.45) {
      score += 12;
      matchedFields.push('Nhà xuất bản');
    } else {
      mismatchedFields.push('Nhà xuất bản');
    }
  }

  if (query.publishedYear && candidate.publishedYear) {
    const qy = query.publishedYear.slice(0, 4);
    const cy = candidate.publishedYear.slice(0, 4);
    if (qy && cy && qy === cy) {
      score += 10;
      matchedFields.push('Năm xuất bản');
    } else if (qy && cy) {
      mismatchedFields.push('Năm xuất bản');
    }
  }

  if (query.language && candidate.language) {
    const ql = normalizeLanguageCode(query.language);
    const cl = normalizeLanguageCode(candidate.language);
    if (ql && cl && ql === cl) {
      score += 8;
      matchedFields.push('Ngôn ngữ');
    } else if (ql && cl) {
      score -= 6;
      mismatchedFields.push('Ngôn ngữ');
    }
  }

  const accepted =
    Boolean(candidate.coverUrl || !query.isbn) &&
    (exactIsbnMatch || (titleMatch && authorMatch && score >= 40));

  const reason = accepted
    ? `Đối chiếu khớp: ${matchedFields.join(', ') || 'Tiêu đề & tác giả'}`
    : `Chưa đủ độ khớp (${mismatchedFields.length > 0 ? 'lệch ' + mismatchedFields.join(', ') : 'điểm đối chiếu thấp'})`;

  return {
    score,
    accepted,
    matchedFields,
    mismatchedFields,
    exactIsbnMatch,
    titleMatch,
    authorMatch,
    reason,
  };
}

export const VERIFICATION_LABELS_VI: Record<VerificationStatus, string> = {
  verified: 'Đã xác minh',
  partially_verified: 'Xác minh một phần',
  pending: 'Chờ kiểm tra',
  unverified: 'Chưa xác minh',
  restricted: 'Chưa đủ điều kiện phân phối nội dung',
};

export function summarizeBookCompleteness(v: SavieVerificationInfo): {
  isComplete: boolean;
  label: string;
  missingComponents: string[];
} {
  const missing: string[] = [];
  if (v.metadataStatus !== 'verified') missing.push('Thông tin thư mục');
  if (v.coverStatus !== 'verified') missing.push('Ảnh bìa ấn bản thật');
  if (v.editionStatus !== 'verified') missing.push('Thông tin ấn bản / ISBN');
  if (v.tocStatus !== 'verified') missing.push('Mục lục nguyên tác');
  if (v.contentStatus !== 'verified') missing.push('Nội dung chương hợp pháp');

  if (v.copyrightStatus === 'restricted' || v.contentStatus === 'restricted') {
    return {
      isComplete: false,
      label: 'Chỉ thông tin thư mục (giới hạn bản quyền)',
      missingComponents: missing,
    };
  }
  if (missing.length === 0) {
    return {
      isComplete: true,
      label: 'Đã xác minh đầy đủ nguyên tác & ấn bản',
      missingComponents: [],
    };
  }
  return {
    isComplete: false,
    label: 'Xác minh một phần',
    missingComponents: missing,
  };
}
