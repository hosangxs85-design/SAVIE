import { CATALOG_BOOKS } from '../data/books';
import { isSafeHttpUrl } from '../lib/errors';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Book } from '../types/book';
import type { CoverMaterialType, SavieBook, SavieChapter } from '../types/savie';

const MATERIALS: CoverMaterialType[] = ['linen', 'matte-paper', 'leather', 'glossy'];

function inferThicknessMm(book: Book): number {
  const words = book.chapters.reduce(
    (sum, c) => sum + c.content.reduce((a, p) => a + p.length, 0),
    0
  );
  const base = 18 + (book.bookId % 5) * 4 + Math.min(18, Math.round(words / 450));
  return Math.max(16, Math.min(42, base));
}

function inferPageCount(book: Book): number {
  if (book.pageCount && book.pageCount > 0) return book.pageCount;
  // Estimate sample excerpt readable pages honestly from chapters
  const totalChars = book.chapters.reduce(
    (sum, c) => sum + c.content.reduce((a, p) => a + p.length, 0),
    0
  );
  return Math.max(book.chapters.length, Math.ceil(totalChars / 900));
}

export function mapLegacyBookToSavie(book: Book): SavieBook {
  const hasFront = Boolean(book.coverImage && isSafeHttpUrl(book.coverImage));
  return {
    id: `sample-${book.bookId}`,
    bookKey: `catalog:${book.bookId}`,
    origin: 'public_catalog',
    dataSource: 'local_sample',
    ownerId: null,
    title: book.title,
    subtitle: book.sub,
    author: book.author,
    genre: book.genre,
    publisher: 'Tư liệu trích đoạn SAVIE',
    publishedYear: String(book.year || '2026'),
    description: book.synopsis,
    language: 'Tiếng Việt',
    pageCount: inferPageCount(book),
    categoryGroup: book.group,
    thicknessMm: inferThicknessMm(book),
    primaryColor: book.colors[0],
    secondaryColor: book.colors[1],
    paperEdgeColor: '#ECE3CF',
    coverMaterial: MATERIALS[book.bookId % MATERIALS.length],
    motif: book.motif,
    frontCoverUrl: hasFront ? book.coverImage! : null,
    spineUrl: null,
    backCoverUrl: null,
    coverSource: hasFront ? 'curated_illustration' : 'generated_auxiliary',
    spineGenerated: true,
    backGenerated: true,
    format: 'chapters',
    chapters: book.chapters,
    storagePath: null,
    fileSizeBytes: null,
    copyrightInfo: 'Bản trích đoạn minh họa nội bộ (mẫu tham khảo)',
    readingPermissionLabel: 'Công khai · Đọc trực tiếp trên SAVIE',
    canRead: true,
    canDownload: false,
    visibility: 'public',
  };
}

export async function fetchPublicCatalogBooks(): Promise<{
  books: SavieBook[];
  source: 'supabase' | 'local_sample';
}> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('books')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const mapped: SavieBook[] = data.map((row, idx) => {
          const chaptersRaw = Array.isArray(row.content_json)
            ? (row.content_json as unknown as SavieChapter[])
            : [];
          return {
            id: row.id,
            bookKey: `db:${row.id}`,
            origin: 'public_catalog',
            dataSource: 'supabase_db',
            ownerId: null,
            title: row.title,
            subtitle: row.subtitle,
            author: row.author,
            genre: row.genre || 'Văn học',
            publisher: row.publisher || 'Chưa ghi nhận NXB',
            publishedYear: row.published_year || '—',
            description: row.synopsis,
            language: row.language === 'vi' ? 'Tiếng Việt' : row.language,
            pageCount: row.page_count,
            categoryGroup: ((idx % 4) + 1) as 1 | 2 | 3 | 4,
            thicknessMm: row.thickness_mm || 24,
            primaryColor: row.primary_color,
            secondaryColor: row.secondary_color,
            paperEdgeColor: row.paper_edge_color,
            coverMaterial: row.cover_material,
            frontCoverUrl: row.front_cover_url && isSafeHttpUrl(row.front_cover_url) ? row.front_cover_url : null,
            spineUrl: row.spine_url && isSafeHttpUrl(row.spine_url) ? row.spine_url : null,
            backCoverUrl: row.back_cover_url && isSafeHttpUrl(row.back_cover_url) ? row.back_cover_url : null,
            coverSource: row.cover_source,
            spineGenerated: !row.spine_url,
            backGenerated: !row.back_cover_url,
            format: row.content_format,
            chapters: chaptersRaw,
            storagePath: row.storage_file_path,
            fileSizeBytes: null,
            copyrightInfo: row.copyright_info || 'Tài liệu thư viện công khai SAVIE',
            readingPermissionLabel: row.can_read ? 'Công khai · Cho phép đọc' : 'Hạn chế quyền đọc',
            canRead: row.can_read,
            canDownload: row.can_download,
            visibility: 'public',
          };
        });
        return { books: mapped, source: 'supabase' };
      }
    } catch {
      // Fallback transparently to sample catalog
    }
  }

  return {
    books: CATALOG_BOOKS.map(mapLegacyBookToSavie),
    source: 'local_sample',
  };
}
