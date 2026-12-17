import { isSafeHttpUrl } from './errors';
import { normalizeVietnamese } from './vietnamese';
import type { Book } from '../types/book';
import type {
  CoverMaterialType,
  SavieBook,
  SavieDisplayMode,
  SavieEdition,
  SaviePreferences,
  SavieReadingProgress,
  SavieVerificationInfo,
  SavieWork,
} from '../types/savie';

const COVER_MATERIALS: CoverMaterialType[] = ['linen', 'matte-paper', 'leather', 'glossy'];

export function toProxyCoverUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('/api/books/cover-proxy') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  if (!isSafeHttpUrl(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname === 'covers.openlibrary.org' ||
      parsed.hostname === 'books.google.com' ||
      parsed.hostname.endsWith('.googleusercontent.com') ||
      parsed.hostname === 'www.gutenberg.org' ||
      parsed.hostname === 'gutenberg.org' ||
      parsed.hostname === 'archive.org' ||
      parsed.hostname.endsWith('.archive.org')
    ) {
      return `/api/books/cover-proxy?url=${encodeURIComponent(trimmed)}`;
    }
    return trimmed;
  } catch {
    return null;
  }
}

function inferBookThicknessMm(book: Book): number {
  if (book.pageCount && book.pageCount > 0) {
    return Math.max(16, Math.min(44, Math.round(book.pageCount / 14) + 12));
  }
  return 22;
}

function inferBookPageCount(book: Book): number | null {
  if (book.pageCount && book.pageCount > 0) return book.pageCount;
  if (book.chapters.length > 0) {
    const totalChars = book.chapters.reduce(
      (sum, c) => sum + c.content.reduce((a, p) => a + p.length, 0),
      0
    );
    return Math.max(book.chapters.length, Math.ceil(totalChars / 1100));
  }
  return null;
}

export function mapLegacyBookToSavie(book: Book): SavieBook {
  const rawCover = book.coverImage && isSafeHttpUrl(book.coverImage) ? book.coverImage : null;
  const proxiedFront = toProxyCoverUrl(rawCover);
  const workId = `work-${book.bookId}`;

  const defaultEdition: SavieEdition = {
    id: book.editions?.[0]?.id || `ed-${book.bookId}-primary`,
    workId,
    editionLabel:
      book.editions?.[0]?.editionLabel ||
      [book.publisher, book.year ? String(book.year) : '']
        .filter(Boolean)
        .join(' · ') ||
      'Ấn bản thư mục',
    isbn10: book.isbn10 || '',
    isbn13: book.isbn13 || '',
    publisher: book.publisher || '',
    publishedYear: book.year ? String(book.year) : '',
    language: book.language || book.originalLanguage || 'Tiếng Việt',
    pageCount: inferBookPageCount(book),
    dimensions: book.dimensions || '',
    frontCoverUrl: proxiedFront,
    spineUrl: null,
    backCoverUrl: null,
    coverImageSourceUrl: book.coverImageSourceUrl ?? rawCover,
    coverProvider: book.coverProvider || (rawCover ? 'Open Library Covers API' : ''),
    dataProvider: book.gutenbergId ? 'Project Gutenberg' : 'Open Library',
    dataSourceUrl: book.dataSourceUrl ?? book.legalSourceUrl ?? null,
    coverVerified: Boolean(proxiedFront),
    verificationStatus: proxiedFront ? 'verified' : 'unverified',
    contentFormat: book.gutenbergId || book.chapters.length > 0 ? 'chapters' : 'info_only',
    legalSourceUrl: book.legalSourceUrl ?? book.dataSourceUrl ?? null,
    gutenbergId: book.gutenbergId ?? null,
    canRead: Boolean(book.canRead ?? (book.gutenbergId || book.chapters.length > 0)),
    canDownload: false,
    copyrightInfo:
      book.copyrightInfo ||
      (book.gutenbergId
        ? 'Public Domain — Project Gutenberg'
        : 'Thông tin thư mục xác thực — Chưa có toàn văn cấp phép'),
  };

  const editions: SavieEdition[] =
    book.editions && book.editions.length > 0
      ? book.editions.map((ed) => ({
          ...ed,
          workId,
          frontCoverUrl: toProxyCoverUrl(ed.frontCoverUrl),
        }))
      : [defaultEdition];

  const work: SavieWork = {
    id: workId,
    slug: `book-${book.bookId}`,
    title: book.title,
    originalTitle: book.originalTitle || book.title,
    authors: [book.author],
    genre: book.genre,
    originalLanguage: book.originalLanguage || book.language || 'Tiếng Việt',
    compositionYear: book.year ? String(book.year) : '',
    description: book.synopsis,
    summary: book.synopsis,
    openLibraryWorkKey: book.openLibraryWorkKey ?? null,
    editions,
  };

  const verification: SavieVerificationInfo = book.verification || {
    metadataStatus: book.openLibraryWorkKey || book.gutenbergId ? 'verified' : 'partially_verified',
    coverStatus: proxiedFront ? 'verified' : 'unverified',
    editionStatus: defaultEdition.isbn13 || defaultEdition.isbn10 ? 'verified' : 'partially_verified',
    tocStatus: book.chapters.length > 0 || book.gutenbergId ? 'verified' : 'pending',
    contentStatus: defaultEdition.canRead ? 'verified' : 'restricted',
    copyrightStatus: defaultEdition.canRead ? 'verified' : 'restricted',
    verificationSources: [],
    lastVerifiedAt: null,
  };

  const chapterCount = book.chapters.length > 0 ? book.chapters.length : null;
  const latestChapterTitle =
    book.chapters.length > 0 ? book.chapters[book.chapters.length - 1].title : null;
  const topics = Array.from(new Set([book.genre, ...(book.sub ? [book.sub] : [])])).filter(Boolean);
  const keywords = Array.isArray(book.moods) ? book.moods.filter(Boolean) : [];
  const isFullTextAvailable = Boolean(defaultEdition.canRead);

  return {
    id: `catalog-${book.bookId}`,
    bookKey: `catalog:${book.bookId}`,
    origin: 'public_catalog',
    dataSource: book.gutenbergId ? 'gutenberg' : 'open_library',
    ownerId: null,
    work,
    selectedEditionId: defaultEdition.id,
    editions,
    originalTitle: work.originalTitle,
    isbn10: defaultEdition.isbn10,
    isbn13: defaultEdition.isbn13,
    dimensions: defaultEdition.dimensions,
    gutenbergId: defaultEdition.gutenbergId,
    legalSourceUrl: defaultEdition.legalSourceUrl,
    coverImageSourceUrl: defaultEdition.coverImageSourceUrl,
    coverProvider: defaultEdition.coverProvider,
    dataSourceUrl: defaultEdition.dataSourceUrl,
    contentDistributionKind: isFullTextAvailable ? 'full_text' : 'restricted_info_only',
    verification,
    title: book.title,
    subtitle: book.sub,
    author: book.author,
    genre: book.genre,
    publisher: defaultEdition.publisher,
    publishedYear: defaultEdition.publishedYear,
    description: book.synopsis,
    summary: book.synopsis,
    topics,
    keywords,
    publishStatus: isFullTextAvailable
      ? 'Toàn văn hợp pháp (Public Domain)'
      : 'Thông tin thư mục · Giới hạn bản quyền',
    chapterCount,
    latestChapterTitle,
    language: defaultEdition.language,
    pageCount: defaultEdition.pageCount,
    categoryGroup: book.group,
    thicknessMm: inferBookThicknessMm(book),
    primaryColor: book.colors[0],
    secondaryColor: book.colors[1],
    paperEdgeColor: '#ECE3CF',
    coverMaterial: COVER_MATERIALS[book.bookId % COVER_MATERIALS.length],
    motif: book.motif,
    frontCoverUrl: proxiedFront,
    spineUrl: null,
    backCoverUrl: null,
    coverSource: proxiedFront ? 'published' : 'unverified_placeholder',
    spineGenerated: true,
    backGenerated: true,
    format: 'chapters',
    chapters: book.chapters,
    storagePath: null,
    fileSizeBytes: null,
    copyrightInfo: defaultEdition.copyrightInfo,
    readingPermissionLabel: isFullTextAvailable
      ? 'Toàn văn hợp pháp · Đọc theo chương'
      : 'Chỉ thông tin thư mục & nguồn hợp pháp',
    canRead: isFullTextAvailable,
    canDownload: false,
    visibility: 'public',
  };
}

export function applyEditionSelectionToBook(book: SavieBook, editionId: string): SavieBook {
  const ed = book.editions?.find((e) => e.id === editionId);
  if (!ed) return book;
  const proxied = toProxyCoverUrl(ed.coverImageSourceUrl || ed.frontCoverUrl);
  return {
    ...book,
    selectedEditionId: ed.id,
    subtitle: ed.editionLabel || book.subtitle,
    isbn10: ed.isbn10,
    isbn13: ed.isbn13,
    publisher: ed.publisher,
    publishedYear: ed.publishedYear,
    language: ed.language || book.language,
    pageCount: ed.pageCount ?? book.pageCount,
    dimensions: ed.dimensions,
    frontCoverUrl: proxied,
    coverImageSourceUrl: ed.coverImageSourceUrl || ed.frontCoverUrl,
    coverProvider: ed.coverProvider,
    dataSourceUrl: ed.dataSourceUrl,
    coverSource: proxied ? 'published' : 'unverified_placeholder',
    gutenbergId: ed.gutenbergId,
    legalSourceUrl: ed.legalSourceUrl,
    canRead: ed.canRead,
    canDownload: ed.canDownload,
    copyrightInfo: ed.copyrightInfo,
    verification: {
      ...book.verification,
      coverStatus: proxied ? 'verified' : 'unverified',
      editionStatus: ed.isbn13 || ed.isbn10 || ed.publisher ? 'verified' : 'partially_verified',
    },
  };
}

export function matchesBookQuery(book: SavieBook, rawQuery: string): boolean {
  const q = normalizeVietnamese(rawQuery);
  if (!q) return true;

  const fields: string[] = [
    book.title,
    book.originalTitle || '',
    book.subtitle,
    book.author,
    book.genre,
    book.description,
    book.summary || '',
    book.publisher,
    book.isbn10 || '',
    book.isbn13 || '',
    ...(book.topics || []),
    ...(book.keywords || []),
  ];

  return fields.some((field) => field && normalizeVietnamese(field).includes(q));
}

export function pickRandomBook(
  books: SavieBook[],
  excludeBookKey?: string | null
): SavieBook | null {
  if (!books || books.length === 0) return null;
  if (books.length === 1) return books[0];
  const candidates = excludeBookKey
    ? books.filter((b) => b.bookKey !== excludeBookKey)
    : books;
  const pool = candidates.length > 0 ? candidates : books;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] || null;
}

/**
 * Resolves the active display mode according to strict SAVIE PC vs Mobile rules:
 * - Mobile (PE): Mode 3 (showcase3d) is NEVER allowed. Toggle ON => Mode 2 (shelf3d), OFF => Mode 1 (2d).
 * - PC: Toggle OFF => Mode 1 (2d). Toggle ON => 'shelf3d' (default enhanced) or 'showcase3d'.
 */
export function resolveEffectiveDisplayMode(
  prefs: Pick<SaviePreferences, 'enhancedDisplayEnabled' | 'displayMode'>,
  isMobile: boolean
): SavieDisplayMode {
  if (!prefs.enhancedDisplayEnabled) {
    return '2d';
  }
  if (isMobile) {
    return 'shelf3d';
  }
  return prefs.displayMode === 'showcase3d' ? 'showcase3d' : 'shelf3d';
}

export function isBookActivelyReading(progress?: SavieReadingProgress): boolean {
  if (!progress) return false;
  return progress.status === 'reading' || (progress.currentPage > 1 && progress.status !== 'done');
}
