import { CATALOG_BOOKS } from '../data/books';
import { mapLegacyBookToSavie, toProxyCoverUrl } from '../lib/bookHelpers';
import { isSafeHttpUrl } from '../lib/errors';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { loadAdminManagedBooks } from './bookIntelligenceService';
import type {
  SavieBook,
  SavieChapter,
  SavieEdition,
  SavieVerificationInfo,
  SavieWork,
  VerificationSourceRecord,
} from '../types/savie';

export { mapLegacyBookToSavie };

export async function fetchPublicCatalogBooks(): Promise<{
  books: SavieBook[];
  source: 'supabase' | 'local_sample';
}> {
  const adminLocalBooks = loadAdminManagedBooks();

  if (isSupabaseConfigured && supabase) {
    try {
      // 1. Prefer normalized Work + Edition schema from 0004 if populated
      const { data: worksData, error: worksErr } = await supabase
        .from('works')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      if (!worksErr && worksData && worksData.length > 0) {
        const workIds = worksData.map((w) => w.id);
        const { data: edsData } = await supabase
          .from('editions')
          .select('*')
          .in('work_id', workIds);

        const editionsByWork = new Map<string, SavieEdition[]>();
        for (const row of edsData || []) {
          const rawFront =
            row.front_cover_url && isSafeHttpUrl(row.front_cover_url)
              ? row.front_cover_url
              : null;
          const ed: SavieEdition = {
            id: row.id,
            workId: row.work_id,
            editionLabel: row.edition_label || [row.publisher, row.published_year].filter(Boolean).join(' · '),
            isbn10: row.isbn_10 || '',
            isbn13: row.isbn_13 || '',
            publisher: row.publisher || '',
            publishedYear: row.published_year || '',
            language: row.language || 'vi',
            pageCount: row.page_count,
            dimensions: row.dimensions || '',
            frontCoverUrl: toProxyCoverUrl(rawFront),
            spineUrl: row.spine_url && isSafeHttpUrl(row.spine_url) ? toProxyCoverUrl(row.spine_url) : null,
            backCoverUrl: row.back_cover_url && isSafeHttpUrl(row.back_cover_url) ? toProxyCoverUrl(row.back_cover_url) : null,
            coverImageSourceUrl: row.cover_source_url || rawFront,
            coverProvider: row.cover_provider || '',
            dataProvider: row.data_provider || 'Supabase',
            dataSourceUrl: row.data_source_url,
            coverVerified: Boolean(row.cover_verified && rawFront),
            hasEmbossOrFoilData: Boolean(row.has_emboss_or_foil),
            verificationStatus: row.verification_status,
            contentFormat: row.content_format,
            legalSourceUrl: row.legal_source_url,
            gutenbergId: row.gutenberg_id,
            canRead: row.can_read,
            canDownload: row.can_download,
            copyrightInfo: row.copyright_info || '',
          };
          const list = editionsByWork.get(row.work_id) || [];
          list.push(ed);
          editionsByWork.set(row.work_id, list);
        }

        const mappedWorks: SavieBook[] = worksData.map((w, idx) => {
          const workEditions = editionsByWork.get(w.id) || [];
          const primaryEd =
            workEditions.find((e) => e.id === w.default_edition_id) || workEditions[0];
          const workModel: SavieWork = {
            id: w.id,
            slug: w.slug,
            title: w.title,
            originalTitle: w.original_title || w.title,
            authors: w.authors || [],
            genre: w.genre || 'Văn học',
            originalLanguage: w.original_language || '',
            compositionYear: w.composition_year || '',
            description: w.description || '',
            summary: w.summary || '',
            openLibraryWorkKey: w.open_library_work_key,
            editions: workEditions,
          };
          const verification: SavieVerificationInfo = {
            metadataStatus: w.metadata_status,
            coverStatus: w.cover_status,
            editionStatus: w.edition_status,
            tocStatus: w.toc_status,
            contentStatus: w.content_status,
            copyrightStatus: w.copyright_status,
            verificationSources: Array.isArray(w.verification_sources)
              ? (w.verification_sources as unknown as VerificationSourceRecord[])
              : [],
            lastVerifiedAt: w.last_verified_at,
          };
          const hasRealCover = Boolean(primaryEd?.frontCoverUrl);
          return {
            id: w.id,
            bookKey: `work:${w.id}`,
            origin: 'public_catalog',
            dataSource: 'supabase_db',
            ownerId: null,
            work: workModel,
            selectedEditionId: primaryEd?.id,
            editions: workEditions,
            originalTitle: workModel.originalTitle,
            isbn10: primaryEd?.isbn10 || '',
            isbn13: primaryEd?.isbn13 || '',
            dimensions: primaryEd?.dimensions || '',
            gutenbergId: primaryEd?.gutenbergId ?? null,
            legalSourceUrl: primaryEd?.legalSourceUrl ?? null,
            coverImageSourceUrl: primaryEd?.coverImageSourceUrl ?? null,
            coverProvider: primaryEd?.coverProvider || '',
            dataSourceUrl: primaryEd?.dataSourceUrl ?? null,
            contentDistributionKind: primaryEd?.canRead ? 'full_text' : 'restricted_info_only',
            verification,
            title: w.title,
            subtitle: primaryEd?.editionLabel || '',
            author: (w.authors || []).join(', ') || 'Chưa rõ tác giả',
            genre: w.genre || 'Văn học',
            publisher: primaryEd?.publisher || '',
            publishedYear: primaryEd?.publishedYear || w.composition_year || '',
            description: w.description || '',
            summary: w.summary || '',
            topics: w.topics || [],
            keywords: w.keywords || [],
            publishStatus: primaryEd?.canRead ? 'Toàn văn hợp pháp' : 'Thông tin thư mục & ấn bản',
            chapterCount: null,
            latestChapterTitle: null,
            updatedAt: w.updated_at,
            language: primaryEd?.language || w.original_language || 'vi',
            pageCount: primaryEd?.pageCount ?? null,
            categoryGroup: ((idx % 4) + 1) as 1 | 2 | 3 | 4,
            thicknessMm: primaryEd?.pageCount ? Math.max(18, Math.min(44, Math.round(primaryEd.pageCount / 14) + 12)) : 24,
            primaryColor: '#1E3A8A',
            secondaryColor: '#F8FAFC',
            paperEdgeColor: '#ECE3CF',
            coverMaterial: 'linen',
            hasEmbossOrFoilData: primaryEd?.hasEmbossOrFoilData,
            frontCoverUrl: primaryEd?.frontCoverUrl ?? null,
            spineUrl: primaryEd?.spineUrl ?? null,
            backCoverUrl: primaryEd?.backCoverUrl ?? null,
            coverSource: hasRealCover ? 'published' : 'unverified_placeholder',
            spineGenerated: !primaryEd?.spineUrl,
            backGenerated: !primaryEd?.backCoverUrl,
            format: primaryEd?.contentFormat === 'epub' ? 'epub' : primaryEd?.contentFormat === 'pdf' ? 'pdf' : 'chapters',
            chapters: [],
            storagePath: null,
            fileSizeBytes: null,
            copyrightInfo: primaryEd?.copyrightInfo || '',
            readingPermissionLabel: primaryEd?.canRead ? 'Toàn văn hợp pháp' : 'Chỉ thông tin thư mục',
            canRead: Boolean(primaryEd?.canRead),
            canDownload: Boolean(primaryEd?.canDownload),
            visibility: 'public',
          };
        });
        return { books: [...adminLocalBooks, ...mappedWorks], source: 'supabase' };
      }

      // 2. Backwards-compatible read of legacy public.books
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
          const rawFront =
            row.front_cover_url && isSafeHttpUrl(row.front_cover_url)
              ? toProxyCoverUrl(row.front_cover_url)
              : null;
          const isPublishedCover = row.cover_source === 'published' && Boolean(rawFront);
          const verification: SavieVerificationInfo = {
            metadataStatus: row.metadata_status || 'partially_verified',
            coverStatus: row.cover_status || (isPublishedCover ? 'verified' : 'unverified'),
            editionStatus: row.edition_status || (row.isbn_13 || row.isbn_10 ? 'verified' : 'pending'),
            tocStatus: row.toc_status || (chaptersRaw.length > 0 ? 'verified' : 'pending'),
            contentStatus: row.content_status || (row.can_read && chaptersRaw.length > 0 ? 'verified' : 'restricted'),
            copyrightStatus: row.copyright_status || (row.can_read ? 'verified' : 'restricted'),
            verificationSources: Array.isArray(row.verification_sources)
              ? (row.verification_sources as unknown as VerificationSourceRecord[])
              : [],
            lastVerifiedAt: row.last_verified_at || null,
          };

          return {
            id: row.id,
            bookKey: `db:${row.id}`,
            origin: 'public_catalog',
            dataSource: 'supabase_db',
            ownerId: null,
            isbn10: row.isbn_10 || '',
            isbn13: row.isbn_13 || '',
            dimensions: row.dimensions || '',
            coverImageSourceUrl: row.cover_source_url || row.front_cover_url,
            coverProvider: row.cover_provider || '',
            dataSourceUrl: row.data_source_url || null,
            contentDistributionKind: row.can_read && chaptersRaw.length > 0 ? 'full_text' : 'restricted_info_only',
            verification,
            title: row.title,
            subtitle: row.subtitle,
            author: row.author,
            genre: row.genre || 'Văn học',
            publisher: row.publisher || '',
            publishedYear: row.published_year || '',
            description: row.synopsis,
            summary: row.synopsis,
            topics: Array.isArray(row.topics) ? row.topics : row.genre ? [row.genre] : [],
            keywords: Array.isArray(row.keywords) ? row.keywords : [],
            publishStatus: row.publish_status || 'Đang lưu hành',
            chapterCount: chaptersRaw.length > 0 ? chaptersRaw.length : null,
            latestChapterTitle:
              chaptersRaw.length > 0 ? chaptersRaw[chaptersRaw.length - 1].title : null,
            updatedAt: row.updated_at,
            language: row.language === 'vi' ? 'Tiếng Việt' : row.language,
            pageCount: row.page_count,
            categoryGroup: ((idx % 4) + 1) as 1 | 2 | 3 | 4,
            thicknessMm: row.thickness_mm || 24,
            primaryColor: row.primary_color,
            secondaryColor: row.secondary_color,
            paperEdgeColor: row.paper_edge_color,
            coverMaterial: row.cover_material,
            frontCoverUrl: isPublishedCover ? rawFront : null,
            spineUrl: row.spine_url && isSafeHttpUrl(row.spine_url) ? toProxyCoverUrl(row.spine_url) : null,
            backCoverUrl: row.back_cover_url && isSafeHttpUrl(row.back_cover_url) ? toProxyCoverUrl(row.back_cover_url) : null,
            coverSource: isPublishedCover ? 'published' : 'unverified_placeholder',
            spineGenerated: !row.spine_url,
            backGenerated: !row.back_cover_url,
            format: row.content_format,
            chapters: chaptersRaw,
            storagePath: row.storage_file_path,
            fileSizeBytes: null,
            copyrightInfo: row.copyright_info || 'Tài liệu thư viện SAVIE',
            readingPermissionLabel: row.can_read ? 'Công khai · Cho phép đọc' : 'Hạn chế bản quyền',
            canRead: row.can_read,
            canDownload: row.can_download,
            visibility: 'public',
          };
        });
        return { books: [...adminLocalBooks, ...mapped], source: 'supabase' };
      }
    } catch {
      // Fallback transparently to verified Open Library / Project Gutenberg catalog
    }
  }

  return {
    books: [...adminLocalBooks, ...CATALOG_BOOKS.map(mapLegacyBookToSavie)],
    source: 'local_sample',
  };
}

/**
 * Fetches verified chapters for an edition from Supabase `book_chapters` if available.
 */
export async function fetchAuthorizedEditionChapters(editionId: string): Promise<SavieChapter[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('book_chapters')
    .select('*')
    .eq('edition_id', editionId)
    .order('chapter_order', { ascending: true });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    order: row.chapter_order,
    partTitle: row.part_title || undefined,
    title: row.title,
    subsections: Array.isArray(row.subsections)
      ? (row.subsections as unknown as { title: string; anchor?: string }[])
      : [],
    content: row.content || [],
    html: row.html || undefined,
    footnotes: Array.isArray(row.footnotes) ? (row.footnotes as unknown as string[]) : [],
    pageStart: row.page_start,
    pageEnd: row.page_end,
    sourceUrl: row.source_url,
    contentKind: 'full_text',
  }));
}
