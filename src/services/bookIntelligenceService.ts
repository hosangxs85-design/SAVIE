import { parseEpubBuffer } from '../engines/epubEngine';
import {
  evaluateEditionMatch,
  normalizeIsbn,
  summarizeBookCompleteness,
} from '../lib/bibliographicMatcher';
import { parseLegalHtmlToChapters, parseLegalPlainTextToChapters } from '../lib/chapterParser';
import { isSafeHttpUrl } from '../lib/errors';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  BookFormat,
  SavieBook,
  SavieChapter,
  SavieEdition,
  SavieVerificationInfo,
  SavieWork,
  VerificationStatus,
} from '../types/savie';

const ADMIN_BOOKS_LOCAL_KEY = 'savie-verified-books-v2.3';

export interface CandidateEditionResult {
  id: string;
  provider: 'Open Library' | 'Google Books';
  workKey: string | null;
  workTitle: string;
  authors: string[];
  editionLabel: string;
  isbn10: string;
  isbn13: string;
  publisher: string;
  publishedYear: string;
  language: string;
  pageCount: number | null;
  dimensions: string;
  description: string;
  categories: string[];
  coverUrl: string | null;
  coverProvider: string;
  dataSourceUrl: string;
  matchScore?: number;
  matchedFields?: string[];
  matchReason?: string;
}

export interface GutenbergSearchResult {
  gutenbergId: number;
  title: string;
  authors: string[];
  languages: string[];
  subjects: string[];
  copyrightFree: boolean;
  coverUrl: string | null;
  htmlUrl: string | null;
  textUrl: string | null;
  epubUrl: string | null;
  sourcePageUrl: string;
}

export function buildProxyCoverUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/api/books/cover-proxy')) return trimmed;
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:image/')) return trimmed;
  if (!isSafeHttpUrl(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname === 'covers.openlibrary.org' ||
      parsed.hostname === 'books.google.com' ||
      parsed.hostname.endsWith('.googleusercontent.com') ||
      parsed.hostname === 'www.gutenberg.org' ||
      parsed.hostname === 'archive.org' ||
      parsed.hostname.endsWith('.archive.org')
    ) {
      return `/api/books/cover-proxy?url=${encodeURIComponent(trimmed)}`;
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

export async function searchBibliographicSources(params: {
  q?: string;
  title?: string;
  author?: string;
  isbn?: string;
  language?: string;
  publisher?: string;
  publishedYear?: string;
}): Promise<{
  results: CandidateEditionResult[];
  providers: {
    openLibrary: { ok: boolean; status: number; error: string | null };
    googleBooks: { ok: boolean; status: number; error: string | null };
  };
}> {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.title) sp.set('title', params.title);
  if (params.author) sp.set('author', params.author);
  if (params.isbn) sp.set('isbn', params.isbn);
  if (params.language) sp.set('language', params.language);
  if (params.publisher) sp.set('publisher', params.publisher);
  if (params.publishedYear) sp.set('publishedYear', params.publishedYear);

  const res = await fetch(`/api/books/search?${sp.toString()}`);
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Không thể tìm kiếm dữ liệu sách từ nguồn thư mục.');
  }
  return (await res.json()) as {
    results: CandidateEditionResult[];
    providers: {
      openLibrary: { ok: boolean; status: number; error: string | null };
      googleBooks: { ok: boolean; status: number; error: string | null };
    };
  };
}

export async function fetchWorkEditions(workKey: string): Promise<{
  workKey: string;
  workTitle: string;
  description: string;
  subjects: string[];
  editions: Array<{
    id: string;
    editionLabel: string;
    title: string;
    isbn10: string;
    isbn13: string;
    publisher: string;
    publishedYear: string;
    language: string;
    pageCount: number | null;
    dimensions: string;
    coverUrl: string | null;
    coverProvider: string;
    dataProvider: string;
    dataSourceUrl: string;
  }>;
}> {
  const res = await fetch(`/api/books/editions?workKey=${encodeURIComponent(workKey)}`);
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Không thể tải danh sách ấn bản của tác phẩm.');
  }
  return await res.json();
}

export async function verifyEditionCover(payload: {
  title: string;
  author?: string;
  isbn?: string;
  language?: string;
  publisher?: string;
  publishedYear?: string;
  candidateCoverUrl?: string;
  candidates?: Array<{
    title?: string;
    authors?: string[];
    isbn10?: string;
    isbn13?: string;
    language?: string;
    publisher?: string;
    publishedYear?: string;
    coverUrl?: string;
    coverProvider?: string;
    dataSourceUrl?: string;
  }>;
}): Promise<{
  coverStatus: VerificationStatus;
  verified: boolean;
  coverUrl: string | null;
  proxyCoverUrl: string | null;
  coverProvider?: string;
  dataSourceUrl?: string;
  reason?: string;
}> {
  const res = await fetch('/api/books/verify-cover', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Không thể xác minh ảnh bìa sách.');
  }
  return await res.json();
}

export async function searchGutenbergPublicDomain(q: string): Promise<GutenbergSearchResult[]> {
  const res = await fetch(`/api/books/gutenberg/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Không thể tìm sách Project Gutenberg.');
  }
  const json = (await res.json()) as { results?: GutenbergSearchResult[] };
  return json.results || [];
}

export async function importGutenbergBook(
  gutenbergId: number,
  sourceUrl?: string
): Promise<{
  gutenbergId: number;
  title: string;
  authors: string[];
  languages: string[];
  subjects: string[];
  coverUrl: string | null;
  sourceUrl: string;
  chapters: SavieChapter[];
  totalWords: number;
  estimatedPageCount: number;
  strippedBoilerplate: boolean;
}> {
  const res = await fetch('/api/books/gutenberg/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gutenbergId, sourceUrl }),
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Không thể nhập nội dung từ Project Gutenberg.');
  }
  return await res.json();
}

export async function parseLegalContentFile(file: File): Promise<{
  title?: string;
  author?: string;
  publisher?: string;
  language?: string;
  description?: string;
  coverDataUrl: string | null;
  chapters: SavieChapter[];
  estimatedPageCount: number;
  format: BookFormat;
}> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.epub')) {
    const buf = await file.arrayBuffer();
    const epub = await parseEpubBuffer(buf);
    return {
      title: epub.title,
      author: epub.author,
      publisher: epub.publisher,
      language: epub.language,
      description: epub.description,
      coverDataUrl: epub.coverDataUrl,
      chapters: epub.chapters.map((c, idx) => ({
        ...c,
        order: idx + 1,
        contentKind: 'full_text',
      })),
      estimatedPageCount: epub.estimatedPageCount,
      format: 'epub',
    };
  }

  if (name.endsWith('.html') || name.endsWith('.htm')) {
    const text = await file.text();
    const parsed = parseLegalHtmlToChapters(text, null);
    return {
      coverDataUrl: null,
      chapters: parsed.chapters,
      estimatedPageCount: parsed.estimatedPageCount,
      format: 'chapters',
    };
  }

  if (name.endsWith('.txt')) {
    const text = await file.text();
    const parsed = parseLegalPlainTextToChapters(text, null);
    return {
      coverDataUrl: null,
      chapters: parsed.chapters,
      estimatedPageCount: parsed.estimatedPageCount,
      format: 'chapters',
    };
  }

  throw new Error('Chỉ hỗ trợ nhập chương từ tệp EPUB, HTML hoặc TXT được cấp phép.');
}

export interface BookIntelligenceAuditReport {
  bookKey: string;
  title: string;
  hasRealCover: boolean;
  hasChapters: boolean;
  hasIsbn: boolean;
  completenessLabel: string;
  missingComponents: string[];
  duplicateWarning: string | null;
}

export function auditLibraryBooks(books: SavieBook[]): BookIntelligenceAuditReport[] {
  const seenKeys = new Map<string, string>();
  return books.map((book) => {
    const normKey = `${book.title.trim().toLowerCase()}::${book.author.trim().toLowerCase()}`;
    const duplicateOf = seenKeys.get(normKey);
    if (!duplicateOf) seenKeys.set(normKey, book.bookKey);

    const summary = summarizeBookCompleteness(book.verification);
    return {
      bookKey: book.bookKey,
      title: book.title,
      hasRealCover: book.coverSource === 'published' && Boolean(book.frontCoverUrl),
      hasChapters: book.chapters.length > 0 && book.contentDistributionKind === 'full_text',
      hasIsbn: Boolean(normalizeIsbn(book.isbn13) || normalizeIsbn(book.isbn10)),
      completenessLabel: summary.label,
      missingComponents: summary.missingComponents,
      duplicateWarning: duplicateOf && duplicateOf !== book.bookKey ? `Trùng tên & tác giả với ${duplicateOf}` : null,
    };
  });
}

/**
 * Local curator persistence for newly imported/verified works & editions (never overwrites user progress).
 */
export function loadAdminManagedBooks(): SavieBook[] {
  try {
    const raw = localStorage.getItem(ADMIN_BOOKS_LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavieBook[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAdminManagedBook(book: SavieBook): SavieBook[] {
  const existing = loadAdminManagedBooks().filter((b) => b.bookKey !== book.bookKey);
  const next = [book, ...existing];
  try {
    localStorage.setItem(ADMIN_BOOKS_LOCAL_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
  return next;
}

export function deleteAdminManagedBook(bookKey: string): SavieBook[] {
  const next = loadAdminManagedBooks().filter((b) => b.bookKey !== bookKey);
  try {
    localStorage.setItem(ADMIN_BOOKS_LOCAL_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function buildVerifiedSavieBookFromCandidate(input: {
  candidate: CandidateEditionResult;
  chapters?: SavieChapter[];
  gutenbergId?: number | null;
  legalSourceUrl?: string | null;
  canRead: boolean;
  copyrightInfo: string;
  copyrightStatus: VerificationStatus;
  verifiedCoverUrl: string | null;
  coverProvider?: string;
  categoryGroup?: 1 | 2 | 3 | 4;
}): SavieBook {
  const nowIso = new Date().toISOString();
  const { candidate } = input;
  const chapters = input.chapters || [];
  const workId = `work-${candidate.workKey?.replace(/\W+/g, '-') || Date.now()}`;
  const editionId = `ed-${candidate.isbn13 || candidate.isbn10 || Date.now()}`;
  const hasRealCover = Boolean(input.verifiedCoverUrl);

  const evalMatch = evaluateEditionMatch(
    { title: candidate.workTitle, author: candidate.authors[0], isbn: candidate.isbn13 || candidate.isbn10 },
    {
      title: candidate.workTitle,
      authors: candidate.authors,
      isbn10: candidate.isbn10,
      isbn13: candidate.isbn13,
      language: candidate.language,
      publisher: candidate.publisher,
      publishedYear: candidate.publishedYear,
      coverUrl: input.verifiedCoverUrl,
    }
  );

  const verification: SavieVerificationInfo = {
    metadataStatus: candidate.workTitle && candidate.authors.length > 0 ? 'verified' : 'partially_verified',
    coverStatus: hasRealCover ? 'verified' : 'unverified',
    editionStatus: candidate.isbn13 || candidate.isbn10 || candidate.publisher ? 'verified' : 'partially_verified',
    tocStatus: chapters.length > 0 ? 'verified' : 'pending',
    contentStatus:
      chapters.length > 0 && input.canRead
        ? 'verified'
        : input.copyrightStatus === 'restricted'
          ? 'restricted'
          : 'unverified',
    copyrightStatus: input.copyrightStatus,
    verificationSources: [
      {
        provider: candidate.provider,
        url: candidate.dataSourceUrl,
        matchedBy: evalMatch.matchedFields.join(', ') || candidate.provider,
        checkedAt: nowIso,
      },
      ...(input.legalSourceUrl
        ? [
            {
              provider: 'Project Gutenberg' as const,
              url: input.legalSourceUrl,
              matchedBy: `Public Domain ID #${input.gutenbergId || ''}`,
              checkedAt: nowIso,
            },
          ]
        : []),
    ],
    lastVerifiedAt: nowIso,
  };

  const edition: SavieEdition = {
    id: editionId,
    workId,
    editionLabel: candidate.editionLabel || `${candidate.publisher || 'Ấn bản'} (${candidate.publishedYear || 'N/A'})`,
    isbn10: candidate.isbn10,
    isbn13: candidate.isbn13,
    publisher: candidate.publisher,
    publishedYear: candidate.publishedYear,
    language: candidate.language || 'vi',
    pageCount: candidate.pageCount,
    dimensions: candidate.dimensions,
    frontCoverUrl: buildProxyCoverUrl(input.verifiedCoverUrl),
    spineUrl: null,
    backCoverUrl: null,
    coverImageSourceUrl: input.verifiedCoverUrl,
    coverProvider: input.coverProvider || candidate.coverProvider || candidate.provider,
    dataProvider: candidate.provider,
    dataSourceUrl: candidate.dataSourceUrl,
    coverVerified: hasRealCover,
    verificationStatus: hasRealCover ? 'verified' : 'unverified',
    contentFormat: chapters.length > 0 ? 'chapters' : 'info_only',
    legalSourceUrl: input.legalSourceUrl || null,
    gutenbergId: input.gutenbergId || null,
    canRead: input.canRead && chapters.length > 0,
    canDownload: false,
    copyrightInfo: input.copyrightInfo,
  };

  const work: SavieWork = {
    id: workId,
    slug: candidate.workTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48),
    title: candidate.workTitle,
    originalTitle: candidate.workTitle,
    authors: candidate.authors.length > 0 ? candidate.authors : ['Chưa rõ tác giả'],
    genre: candidate.categories[0] || 'Văn học',
    originalLanguage: candidate.language || '',
    compositionYear: candidate.publishedYear || '',
    description: candidate.description || '',
    summary: candidate.description || '',
    openLibraryWorkKey: candidate.workKey,
    editions: [edition],
  };

  const pages = candidate.pageCount || Math.max(1, chapters.length * 4);
  return {
    id: workId,
    bookKey: `verified:${workId}:${editionId}`,
    origin: 'public_catalog',
    dataSource: input.gutenbergId ? 'gutenberg' : candidate.provider === 'Open Library' ? 'open_library' : 'google_books',
    ownerId: null,
    work,
    selectedEditionId: edition.id,
    editions: [edition],
    originalTitle: work.originalTitle,
    isbn10: edition.isbn10,
    isbn13: edition.isbn13,
    dimensions: edition.dimensions,
    gutenbergId: edition.gutenbergId,
    legalSourceUrl: edition.legalSourceUrl,
    coverImageSourceUrl: edition.coverImageSourceUrl,
    coverProvider: edition.coverProvider,
    dataSourceUrl: edition.dataSourceUrl,
    contentDistributionKind: chapters.length > 0 && input.canRead ? 'full_text' : 'restricted_info_only',
    verification,
    title: work.title,
    subtitle: edition.editionLabel,
    author: work.authors.join(', '),
    genre: work.genre,
    publisher: edition.publisher,
    publishedYear: edition.publishedYear,
    description: work.description,
    summary: work.summary,
    topics: candidate.categories,
    keywords: [],
    publishStatus:
      chapters.length > 0 && input.canRead
        ? 'Toàn văn hợp pháp theo chương'
        : 'Thông tin thư mục & nguồn chính thức',
    chapterCount: chapters.length > 0 ? chapters.length : null,
    latestChapterTitle: chapters.length > 0 ? chapters[chapters.length - 1].title : null,
    updatedAt: nowIso,
    language: edition.language || 'Chưa rõ',
    pageCount: pages,
    categoryGroup: input.categoryGroup || 3,
    thicknessMm: Math.max(18, Math.min(44, Math.round(pages / 14) + 12)),
    primaryColor: '#1E3A8A',
    secondaryColor: '#F8FAFC',
    paperEdgeColor: '#ECE3CF',
    coverMaterial: 'linen',
    frontCoverUrl: edition.frontCoverUrl,
    spineUrl: null,
    backCoverUrl: null,
    coverSource: hasRealCover ? 'published' : 'unverified_placeholder',
    spineGenerated: true,
    backGenerated: true,
    format: 'chapters',
    chapters,
    storagePath: null,
    fileSizeBytes: null,
    copyrightInfo: input.copyrightInfo,
    readingPermissionLabel:
      chapters.length > 0 && input.canRead
        ? 'Toàn văn miễn phí bản quyền / được cấp phép'
        : 'Giới hạn bản quyền — Chỉ thông tin thư mục',
    canRead: chapters.length > 0 && input.canRead,
    canDownload: false,
    visibility: 'public',
  };
}

/**
 * Persists an admin-verified Work + Edition + Chapters into Supabase when configured & authorized.
 */
export async function persistVerifiedBookToSupabase(book: SavieBook): Promise<{ savedToCloud: boolean }> {
  saveAdminManagedBook(book);
  if (!isSupabaseConfigured || !supabase || !book.work || !book.editions?.length) {
    return { savedToCloud: false };
  }

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { savedToCloud: false };

  const slug = `${book.work.slug}-${Date.now().toString(36)}`;
  const { data: workRow, error: workErr } = await supabase
    .from('works')
    .insert({
      slug,
      title: book.work.title,
      original_title: book.work.originalTitle,
      authors: book.work.authors,
      genre: book.work.genre,
      original_language: book.work.originalLanguage,
      composition_year: book.work.compositionYear,
      description: book.work.description,
      summary: book.work.summary,
      topics: book.topics || [],
      keywords: book.keywords || [],
      open_library_work_key: book.work.openLibraryWorkKey || null,
      metadata_status: book.verification.metadataStatus,
      cover_status: book.verification.coverStatus,
      edition_status: book.verification.editionStatus,
      toc_status: book.verification.tocStatus,
      content_status: book.verification.contentStatus,
      copyright_status: book.verification.copyrightStatus,
      verification_sources: book.verification.verificationSources as unknown as import('../types/database').Json,
      last_verified_at: book.verification.lastVerifiedAt,
      is_published: true,
    })
    .select('id')
    .single();

  if (workErr || !workRow) {
    return { savedToCloud: false };
  }

  const ed = book.editions[0];
  const { data: edRow } = await supabase
    .from('editions')
    .insert({
      work_id: workRow.id,
      edition_label: ed.editionLabel,
      isbn_10: ed.isbn10,
      isbn_13: ed.isbn13,
      publisher: ed.publisher,
      published_year: ed.publishedYear,
      language: ed.language,
      page_count: ed.pageCount,
      dimensions: ed.dimensions,
      front_cover_url: ed.coverImageSourceUrl,
      cover_source_url: ed.coverImageSourceUrl,
      cover_provider: ed.coverProvider,
      data_provider: ed.dataProvider,
      data_source_url: ed.dataSourceUrl,
      cover_verified: ed.coverVerified,
      verification_status: ed.verificationStatus,
      content_format: ed.contentFormat === 'chapters' ? 'chapters' : 'info_only',
      legal_source_url: ed.legalSourceUrl,
      gutenberg_id: ed.gutenbergId,
      can_read: ed.canRead,
      can_download: ed.canDownload,
      copyright_info: ed.copyrightInfo,
    })
    .select('id')
    .single();

  if (edRow && book.chapters.length > 0 && book.canRead) {
    await supabase.from('book_chapters').insert(
      book.chapters.map((ch, idx) => ({
        work_id: workRow.id,
        edition_id: edRow.id,
        chapter_order: idx + 1,
        part_title: ch.partTitle || '',
        title: ch.title,
        subsections: (ch.subsections || []) as unknown as import('../types/database').Json,
        content: ch.content,
        html: ch.html || null,
        footnotes: (ch.footnotes || []) as unknown as import('../types/database').Json,
        page_start: ch.pageStart ?? null,
        page_end: ch.pageEnd ?? null,
        source_type: book.gutenbergId ? 'gutenberg' : 'public_domain',
        source_url: ch.sourceUrl || book.legalSourceUrl || null,
        is_verified: true,
      }))
    );
  }

  return { savedToCloud: Boolean(edRow) };
}
