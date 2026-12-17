import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookCheck,
  BookOpen,
  CheckCircle2,
  Database,
  ExternalLink,
  FileUp,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  auditLibraryBooks,
  buildProxyCoverUrl,
  buildVerifiedSavieBookFromCandidate,
  deleteAdminManagedBook,
  fetchWorkEditions,
  importGutenbergBook,
  parseLegalContentFile,
  persistVerifiedBookToSupabase,
  searchBibliographicSources,
  searchGutenbergPublicDomain,
  verifyEditionCover,
  type CandidateEditionResult,
  type GutenbergSearchResult,
} from '../../services/bookIntelligenceService';
import { isSafeHttpUrl } from '../../lib/errors';
import { useToast } from '../../context/ToastContext';
import type { SavieBook, SavieChapter, VerificationStatus } from '../../types/savie';

interface LibraryAdminViewProps {
  books: SavieBook[];
  onBackToLibrary: () => void;
  onOpenDetail: (book: SavieBook) => void;
  onBookSaved: (book: SavieBook) => void;
  onBookDeleted: (bookKey: string) => void;
}

type AdminTab = 'audit' | 'api' | 'import';

export const LibraryAdminView: React.FC<LibraryAdminViewProps> = ({
  books,
  onBackToLibrary,
  onOpenDetail,
  onBookSaved,
  onBookDeleted,
}) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<AdminTab>('audit');

  // Audit state
  const [auditFilter, setAuditFilter] = useState<'all' | 'missing_cover' | 'duplicates'>('all');

  // API Search & Cover Verifier state
  const [apiTitle, setApiTitle] = useState('');
  const [apiAuthor, setApiAuthor] = useState('');
  const [apiIsbn, setApiIsbn] = useState('');
  const [searchingApi, setSearchingApi] = useState(false);
  const [apiResults, setApiResults] = useState<CandidateEditionResult[]>([]);
  const [providerNotes, setProviderNotes] = useState<string>('');
  const [expandedWorkKey, setExpandedWorkKey] = useState<string | null>(null);
  const [workEditions, setWorkEditions] = useState<CandidateEditionResult[]>([]);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Selected candidate editor state
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateEditionResult | null>(null);
  const [editorCoverUrl, setEditorCoverUrl] = useState('');
  const [editorCopyrightStatus, setEditorCopyrightStatus] =
    useState<VerificationStatus>('restricted');
  const [editorCopyrightInfo, setEditorCopyrightInfo] = useState(
    'Tác phẩm bảo hộ bản quyền — Chỉ lưu thông tin thư mục & bìa xuất bản'
  );
  const [editorGroup, setEditorGroup] = useState<1 | 2 | 3 | 4>(3);
  const [savingBook, setSavingBook] = useState(false);

  // Gutenberg / Legal File Import state
  const [gQuery, setGQuery] = useState('');
  const [searchingGutenberg, setSearchingGutenberg] = useState(false);
  const [gResults, setGResults] = useState<GutenbergSearchResult[]>([]);
  const [directGId, setDirectGId] = useState('');
  const [importingGutenberg, setImportingGutenberg] = useState(false);
  const [importedTitle, setImportedTitle] = useState('');
  const [importedAuthor, setImportedAuthor] = useState('');
  const [importedLang, setImportedLang] = useState('en');
  const [importedSourceUrl, setImportedSourceUrl] = useState('');
  const [importedCoverUrl, setImportedCoverUrl] = useState('');
  const [importedGutenbergId, setImportedGutenbergId] = useState<number | null>(null);
  const [importedChapters, setImportedChapters] = useState<SavieChapter[]>([]);
  const [importedCopyrightInfo, setImportedCopyrightInfo] = useState(
    'Public Domain — Project Gutenberg'
  );

  const auditRows = useMemo(() => auditLibraryBooks(books), [books]);

  const auditStats = useMemo(() => {
    const withCover = auditRows.filter((r) => r.hasRealCover).length;
    const withFullText = auditRows.filter((r) => r.hasChapters).length;
    const withIsbn = auditRows.filter((r) => r.hasIsbn).length;
    const duplicates = auditRows.filter((r) => Boolean(r.duplicateWarning)).length;
    return {
      total: auditRows.length,
      withCover,
      missingCover: auditRows.length - withCover,
      withFullText,
      withIsbn,
      duplicates,
    };
  }, [auditRows]);

  const visibleAuditRows = useMemo(() => {
    if (auditFilter === 'missing_cover') return auditRows.filter((r) => !r.hasRealCover);
    if (auditFilter === 'duplicates') return auditRows.filter((r) => Boolean(r.duplicateWarning));
    return auditRows;
  }, [auditFilter, auditRows]);

  const handleSearchApis = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!apiTitle.trim() && !apiAuthor.trim() && !apiIsbn.trim()) {
      showToast('Vui lòng nhập tên sách, tác giả hoặc ISBN.', 'error');
      return;
    }
    setSearchingApi(true);
    setExpandedWorkKey(null);
    setWorkEditions([]);
    try {
      const res = await searchBibliographicSources({
        title: apiTitle.trim(),
        author: apiAuthor.trim(),
        isbn: apiIsbn.trim(),
      });
      setApiResults(res.results);
      const notes = [
        res.providers.openLibrary.ok
          ? 'Open Library: Sẵn sàng'
          : `Open Library: ${res.providers.openLibrary.error || 'Lỗi'}`,
        res.providers.googleBooks.ok
          ? 'Google Books: Sẵn sàng'
          : `Google Books: HTTP ${res.providers.googleBooks.status} (${
              res.providers.googleBooks.status === 429
                ? 'cần GOOGLE_BOOKS_API_KEY trên server khi vượt hạn mức miễn phí'
                : res.providers.googleBooks.error || 'Tạm gián đoạn'
            })`,
      ].join(' · ');
      setProviderNotes(notes);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tìm kiếm API thư mục.', 'error');
    } finally {
      setSearchingApi(false);
    }
  };

  const handleExpandEditions = async (workKey: string) => {
    setExpandedWorkKey(workKey);
    try {
      const res = await fetchWorkEditions(workKey);
      setWorkEditions(
        res.editions.map((ed) => ({
          id: ed.id,
          provider: 'Open Library',
          workKey: res.workKey,
          workTitle: ed.title || res.workTitle,
          authors: [],
          editionLabel: ed.editionLabel,
          isbn10: ed.isbn10,
          isbn13: ed.isbn13,
          publisher: ed.publisher,
          publishedYear: ed.publishedYear,
          language: ed.language,
          pageCount: ed.pageCount,
          dimensions: ed.dimensions,
          description: res.description,
          categories: res.subjects,
          coverUrl: ed.coverUrl,
          coverProvider: ed.coverProvider,
          dataSourceUrl: ed.dataSourceUrl,
        }))
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể tải danh sách ấn bản.', 'error');
    }
  };

  const handleVerifyCandidateCover = async (c: CandidateEditionResult) => {
    if (!c.coverUrl) {
      showToast('Ấn bản này chưa có URL ảnh bìa để kiểm tra.', 'info');
      return;
    }
    setVerifyingId(c.id);
    try {
      const res = await verifyEditionCover({
        title: c.workTitle || apiTitle,
        author: c.authors[0] || apiAuthor,
        isbn: c.isbn13 || c.isbn10 || apiIsbn,
        language: c.language,
        publisher: c.publisher,
        publishedYear: c.publishedYear,
        candidateCoverUrl: c.coverUrl,
        candidates: [
          {
            title: c.workTitle,
            authors: c.authors,
            isbn10: c.isbn10,
            isbn13: c.isbn13,
            language: c.language,
            publisher: c.publisher,
            publishedYear: c.publishedYear,
            coverUrl: c.coverUrl,
            coverProvider: c.coverProvider,
            dataSourceUrl: c.dataSourceUrl,
          },
        ],
      });
      if (res.verified && res.coverUrl) {
        showToast('Bìa thật đạt chuẩn khớp ấn bản & truy cập HTTP hợp lệ.', 'success');
        setSelectedCandidate(c);
        setEditorCoverUrl(res.coverUrl);
      } else {
        showToast(res.reason || 'Ảnh bìa chưa đạt chuẩn xác minh.', 'error');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xác minh ảnh bìa.', 'error');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleSaveBibliographicBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidate) return;
    if (editorCoverUrl.trim() && !isSafeHttpUrl(editorCoverUrl.trim())) {
      showToast('URL ảnh bìa phải là liên kết HTTP/HTTPS hợp lệ.', 'error');
      return;
    }
    setSavingBook(true);
    try {
      const book = buildVerifiedSavieBookFromCandidate({
        candidate: selectedCandidate,
        verifiedCoverUrl: editorCoverUrl.trim() || null,
        canRead: false,
        copyrightStatus: editorCopyrightStatus,
        copyrightInfo: editorCopyrightInfo.trim() || 'Thông tin thư mục xác thực',
        categoryGroup: editorGroup,
      });
      const { savedToCloud } = await persistVerifiedBookToSupabase(book);
      onBookSaved(book);
      showToast(
        savedToCloud
          ? `Đã lưu "${book.title}" lên Supabase & thư viện SAVIE.`
          : `Đã lưu "${book.title}" vào thư viện SAVIE (cục bộ).`,
        'success'
      );
      setSelectedCandidate(null);
      setActiveTab('audit');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể lưu sách vào thư viện.', 'error');
    } finally {
      setSavingBook(false);
    }
  };

  const handleSearchGutenberg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gQuery.trim()) return;
    setSearchingGutenberg(true);
    try {
      const items = await searchGutenbergPublicDomain(gQuery.trim());
      setGResults(items);
      if (items.length === 0) {
        showToast('Không tìm thấy sách Public Domain phù hợp.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tìm kiếm Project Gutenberg.', 'error');
    } finally {
      setSearchingGutenberg(false);
    }
  };

  const handleImportGutenbergId = async (gId: number) => {
    if (!Number.isInteger(gId) || gId <= 0) {
      showToast('Mã Project Gutenberg không hợp lệ.', 'error');
      return;
    }
    setImportingGutenberg(true);
    try {
      const res = await importGutenbergBook(gId);
      setImportedGutenbergId(res.gutenbergId);
      setImportedTitle(res.title);
      setImportedAuthor(res.authors.join(', ') || 'Chưa rõ tác giả');
      setImportedLang(res.languages[0] || 'en');
      setImportedSourceUrl(res.sourceUrl);
      setImportedCoverUrl(res.coverUrl || '');
      setImportedChapters(res.chapters);
      setImportedCopyrightInfo('Public Domain — Project Gutenberg');
      showToast(
        `Đã tách thành công ${res.chapters.length} chương (${res.totalWords.toLocaleString()} từ).`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể nhập từ Project Gutenberg.', 'error');
    } finally {
      setImportingGutenberg(false);
    }
  };

  const handleUploadLegalFile = async (file: File | null) => {
    if (!file) return;
    try {
      const parsed = await parseLegalContentFile(file);
      setImportedGutenbergId(null);
      setImportedTitle(parsed.title || file.name.replace(/\.(epub|html|htm|txt)$/i, ''));
      setImportedAuthor(parsed.author || 'Tác giả / Nguồn cấp phép');
      setImportedLang(parsed.language || 'vi');
      setImportedSourceUrl('');
      setImportedCoverUrl('');
      setImportedChapters(parsed.chapters);
      setImportedCopyrightInfo('Tác phẩm được cấp phép / Miễn phí bản quyền do quản trị viên nhập');
      showToast(`Đã tách ${parsed.chapters.length} chương từ "${file.name}".`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể phân tích tệp tải lên.', 'error');
    }
  };

  const handlePublishImportedBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importedTitle.trim() || importedChapters.length === 0) {
      showToast('Cần có tên tác phẩm và ít nhất 1 chương hợp lệ.', 'error');
      return;
    }
    setSavingBook(true);
    try {
      const candidate: CandidateEditionResult = {
        id: importedGutenbergId ? `pg:${importedGutenbergId}` : `legal:${Date.now()}`,
        provider: 'Open Library',
        workKey: null,
        workTitle: importedTitle.trim(),
        authors: [importedAuthor.trim() || 'Chưa rõ tác giả'],
        editionLabel: importedGutenbergId
          ? `Project Gutenberg #${importedGutenbergId}`
          : 'Ấn bản toàn văn hợp pháp',
        isbn10: '',
        isbn13: '',
        publisher: importedGutenbergId ? 'Project Gutenberg' : 'Nguồn cấp phép hợp pháp',
        publishedYear: '',
        language: importedLang.trim() || 'en',
        pageCount: importedChapters.reduce(
          (sum, c) => sum + Math.max(1, (c.pageEnd || 1) - (c.pageStart || 1) + 1),
          0
        ),
        dimensions: '',
        description: `Toàn văn hợp pháp gồm ${importedChapters.length} chương.`,
        categories: ['Toàn văn Public Domain'],
        coverUrl: importedCoverUrl.trim() || null,
        coverProvider: importedCoverUrl.trim() ? 'Project Gutenberg' : '',
        dataSourceUrl: importedSourceUrl.trim() || 'https://www.gutenberg.org',
      };
      const book = buildVerifiedSavieBookFromCandidate({
        candidate,
        chapters: importedChapters,
        gutenbergId: importedGutenbergId,
        legalSourceUrl: importedSourceUrl.trim() || null,
        canRead: true,
        copyrightStatus: 'verified',
        copyrightInfo: importedCopyrightInfo.trim() || 'Public Domain',
        verifiedCoverUrl: importedCoverUrl.trim() || null,
        coverProvider: importedCoverUrl.trim() ? 'Project Gutenberg' : '',
        categoryGroup: 3,
      });
      const { savedToCloud } = await persistVerifiedBookToSupabase(book);
      onBookSaved(book);
      showToast(
        savedToCloud
          ? `Đã xuất bản "${book.title}" lên Supabase & thư viện SAVIE.`
          : `Đã xuất bản "${book.title}" vào thư viện SAVIE.`,
        'success'
      );
      setImportedChapters([]);
      setImportedTitle('');
      setActiveTab('audit');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi khi xuất bản sách.', 'error');
    } finally {
      setSavingBook(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-24 md:pb-14 px-4 md:px-8 py-6 md:py-10 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBackToLibrary}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại Thư viện</span>
          </button>
          <h1 className="font-savie-serif text-2xl md:text-3xl font-semibold text-slate-900 dark:text-white flex items-center gap-2.5">
            <ShieldCheck className="w-7 h-7 text-blue-700 dark:text-blue-400" />
            <span>Trung tâm Quản trị &amp; Kiểm chứng Sách SAVIE</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Đồng bộ dữ liệu thư mục Google Books &amp; Open Library, kiểm tra bìa xuất bản thật và
            nhập toàn văn hợp pháp không làm mất lịch sử đọc của người dùng.
          </p>
        </div>
      </div>

      {/* Console Tabs */}
      <nav
        aria-label="Phân hệ quản trị thư viện"
        className="flex items-center gap-1.5 overflow-x-auto bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5"
      >
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 ${
            activeTab === 'audit'
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>1. Kiểm toán thư viện ({auditStats.total})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('api')}
          className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 ${
            activeTab === 'api'
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Search className="w-4 h-4" />
          <span>2. Tra cứu API &amp; Xác minh bìa</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('import')}
          className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 ${
            activeTab === 'import'
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <BookCheck className="w-4 h-4" />
          <span>3. Nhập toàn văn hợp pháp</span>
        </button>
      </nav>

      {/* TAB 1: AUDIT & LIBRARY STATUS */}
      {activeTab === 'audit' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-4 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800">
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{auditStats.total}</p>
              <p className="text-xs text-slate-500">Tổng đầu sách</p>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800">
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {auditStats.withCover}
              </p>
              <p className="text-xs text-slate-500">Có bìa xuất bản thật</p>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800">
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                {auditStats.missingCover}
              </p>
              <p className="text-xs text-slate-500">Chưa có bìa xác thực</p>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800">
              <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">
                {auditStats.withIsbn}
              </p>
              <p className="text-xs text-slate-500">Có mã ISBN</p>
            </div>
            <div className="p-4 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800">
              <p className="text-2xl font-bold text-rose-600 dark:text-rose-400">
                {auditStats.duplicates}
              </p>
              <p className="text-xs text-slate-500">Cảnh báo trùng tên</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'Tất cả sách' },
                { id: 'missing_cover', label: 'Thiếu bìa thật' },
                { id: 'duplicates', label: 'Cảnh báo trùng' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAuditFilter(f.id)}
                className={`h-9 px-3.5 rounded-xl border text-xs font-semibold ${
                  auditFilter === f.id
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-[var(--savie-surface)] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {visibleAuditRows.map((row) => {
              const book = books.find((b) => b.bookKey === row.bookKey);
              if (!book) return null;
              const isAdminAdded = book.bookKey.startsWith('verified:');
              return (
                <div
                  key={row.bookKey}
                  className="p-4 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-[9px] text-center p-1">
                      {book.frontCoverUrl ? (
                        <img
                          src={book.frontCoverUrl}
                          alt={book.title}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-slate-400">Chưa có bìa</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-savie-serif text-base font-semibold text-slate-900 dark:text-white truncate">
                        {book.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                        {book.author} · {book.publisher || 'Chưa rõ NXB'} ·{' '}
                        {book.isbn13 || book.isbn10 || 'Chưa có ISBN'}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                        <span
                          className={`font-semibold inline-flex items-center gap-1 ${
                            row.hasRealCover
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {row.hasRealCover ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {row.completenessLabel}
                        </span>
                        {row.missingComponents.length > 0 && (
                          <span className="text-slate-500">
                            Thiếu: {row.missingComponents.join(', ')}
                          </span>
                        )}
                        {row.duplicateWarning && (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">
                            {row.duplicateWarning}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(book)}
                      className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Xem 3D</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setApiTitle(book.title);
                        setApiAuthor(book.author);
                        setApiIsbn(book.isbn13 || book.isbn10 || '');
                        setActiveTab('api');
                      }}
                      className="h-9 px-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Đối chiếu API</span>
                    </button>

                    {isAdminAdded && (
                      <button
                        type="button"
                        onClick={() => {
                          deleteAdminManagedBook(book.bookKey);
                          onBookDeleted(book.bookKey);
                          showToast(`Đã gỡ bản lưu quản trị "${book.title}".`, 'info');
                        }}
                        className="h-9 w-9 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 flex items-center justify-center hover:bg-red-50"
                        title="Xóa bản lưu quản trị"
                        aria-label={`Xóa ${book.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: GOOGLE BOOKS + OPEN LIBRARY SEARCH & COVER VERIFICATION */}
      {activeTab === 'api' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleSearchApis(e)}
            className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <h2 className="font-savie-serif text-lg font-semibold text-slate-900 dark:text-white">
              Tìm dữ liệu thư mục &amp; ấn bản từ Open Library / Google Books
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={apiTitle}
                onChange={(e) => setApiTitle(e.target.value)}
                placeholder="Tên tác phẩm (vd: Mắt biếc, 1984)"
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
              <input
                type="text"
                value={apiAuthor}
                onChange={(e) => setApiAuthor(e.target.value)}
                placeholder="Tác giả (tùy chọn)"
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
              <input
                type="text"
                value={apiIsbn}
                onChange={(e) => setApiIsbn(e.target.value)}
                placeholder="ISBN-10 hoặc ISBN-13"
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">{providerNotes}</span>
              <button
                type="submit"
                disabled={searchingApi}
                className="h-10 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
              >
                <Search className="w-4 h-4" />
                <span>{searchingApi ? 'Đang tra cứu…' : 'Tra cứu nguồn thật'}</span>
              </button>
            </div>
          </form>

          {selectedCandidate && (
            <form
              onSubmit={(e) => void handleSaveBibliographicBook(e)}
              className="bg-[var(--savie-surface)] border-2 border-blue-700 rounded-2xl p-5 space-y-4 shadow-lg"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    Đang biên tập ấn bản trước khi lưu
                  </span>
                  <h3 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white">
                    {selectedCandidate.workTitle}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {selectedCandidate.authors.join(', ')} · {selectedCandidate.editionLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCandidate(null)}
                  className="text-xs text-slate-500 hover:text-slate-900"
                >
                  Đóng trình sửa
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">URL ảnh bìa xác thực (để trống nếu chưa có)</label>
                  <input
                    type="url"
                    value={editorCoverUrl}
                    onChange={(e) => setEditorCoverUrl(e.target.value)}
                    placeholder="https://covers.openlibrary.org/b/id/..."
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Trạng thái bản quyền</label>
                  <select
                    value={editorCopyrightStatus}
                    onChange={(e) => setEditorCopyrightStatus(e.target.value as VerificationStatus)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="restricted">Bảo hộ bản quyền — Chỉ thông tin thư mục</option>
                    <option value="pending">Đang chờ xác minh quyền phân phối</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Ghi chú bản quyền / nguồn gốc</label>
                  <input
                    type="text"
                    value={editorCopyrightInfo}
                    onChange={(e) => setEditorCopyrightInfo(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nhóm kệ thư viện</label>
                  <select
                    value={editorGroup}
                    onChange={(e) => setEditorGroup(Number(e.target.value) as 1 | 2 | 3 | 4)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value={1}>Kinh điển &amp; Văn học Việt Nam</option>
                    <option value={2}>Tâm lý &amp; Triết học</option>
                    <option value={3}>Văn học Thế giới</option>
                    <option value={4}>Kinh tế &amp; Khoa học</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingBook}
                  className="h-10 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
                >
                  {savingBook ? 'Đang lưu…' : 'Lưu vào thư viện SAVIE'}
                </button>
              </div>
            </form>
          )}

          {apiResults.length > 0 && (
            <div className="space-y-3">
              {apiResults.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 flex flex-col gap-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-12 h-18 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-[9px] text-center p-1">
                        {c.coverUrl ? (
                          <img
                            src={buildProxyCoverUrl(c.coverUrl) || c.coverUrl}
                            alt={c.workTitle}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span className="text-slate-400">Không bìa</span>
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                          {c.provider} · Độ khớp {c.matchScore ?? 0}% ({c.matchReason || 'Thư mục'})
                        </p>
                        <h3 className="font-savie-serif text-base font-semibold text-slate-900 dark:text-white">
                          {c.workTitle}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {c.authors.join(', ') || 'Chưa rõ tác giả'} · {c.editionLabel}
                          {c.isbn13 ? ` · ISBN-13: ${c.isbn13}` : c.isbn10 ? ` · ISBN-10: ${c.isbn10}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {c.workKey && (
                        <button
                          type="button"
                          onClick={() => void handleExpandEditions(c.workKey!)}
                          className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Ấn bản Work</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={verifyingId === c.id}
                        onClick={() => void handleVerifyCandidateCover(c)}
                        className="h-9 px-3 rounded-xl border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold"
                      >
                        {verifyingId === c.id ? 'Đang kiểm tra…' : 'Kiểm tra bìa thật'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCandidate(c);
                          setEditorCoverUrl(c.coverUrl || '');
                        }}
                        className="h-9 px-3 rounded-xl bg-blue-700 text-white text-xs font-semibold"
                      >
                        Chọn lưu
                      </button>
                    </div>
                  </div>

                  {expandedWorkKey && c.workKey === expandedWorkKey && workEditions.length > 0 && (
                    <div className="mt-2 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {workEditions.map((ed) => (
                        <div
                          key={ed.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{ed.editionLabel || ed.workTitle}</p>
                            <p className="text-[11px] text-slate-500 truncate">
                              ISBN-13: {ed.isbn13 || '—'} · Ngôn ngữ: {ed.language || '—'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const merged: CandidateEditionResult = {
                                ...ed,
                                authors: c.authors,
                              };
                              setSelectedCandidate(merged);
                              setEditorCoverUrl(merged.coverUrl || '');
                            }}
                            className="h-8 px-2.5 rounded-lg bg-blue-700 text-white text-[11px] font-semibold shrink-0"
                          >
                            Dùng ấn bản này
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: IMPORT PUBLIC DOMAIN GUTENBERG OR LICENSED FILES */}
      {activeTab === 'import' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Project Gutenberg Public Domain Importer */}
            <div className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <h2 className="font-savie-serif text-lg font-semibold text-slate-900 dark:text-white">
                Nhập từ Project Gutenberg (Public Domain)
              </h2>
              <form onSubmit={(e) => void handleSearchGutenberg(e)} className="flex gap-2">
                <input
                  type="search"
                  value={gQuery}
                  onChange={(e) => setGQuery(e.target.value)}
                  placeholder="Tìm sách Public Domain (vd: Frankenstein, Dracula)"
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="submit"
                  disabled={searchingGutenberg}
                  className="h-10 px-4 rounded-xl bg-blue-700 text-white text-xs font-semibold shrink-0"
                >
                  {searchingGutenberg ? 'Đang tìm…' : 'Tìm Gutenberg'}
                </button>
              </form>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  value={directGId}
                  onChange={(e) => setDirectGId(e.target.value)}
                  placeholder="Hoặc nhập mã ID Gutenberg (vd: 84, 345)"
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  disabled={importingGutenberg || !directGId.trim()}
                  onClick={() => void handleImportGutenbergId(Number(directGId))}
                  className="h-10 px-4 rounded-xl border border-blue-700 text-blue-700 dark:text-blue-400 text-xs font-semibold disabled:opacity-50"
                >
                  {importingGutenberg ? 'Đang tách…' : 'Nạp theo ID'}
                </button>
              </div>

              {gResults.length > 0 && (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {gResults.map((item) => (
                    <div
                      key={item.gutenbergId}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          #{item.gutenbergId} · {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.authors.join(', ')} · {item.languages.join(', ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={importingGutenberg}
                        onClick={() => void handleImportGutenbergId(item.gutenbergId)}
                        className="h-8 px-3 rounded-lg bg-blue-700 text-white text-[11px] font-semibold shrink-0"
                      >
                        Tách chương
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Legal EPUB / HTML / TXT Importer */}
            <div className="bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <h2 className="font-savie-serif text-lg font-semibold text-slate-900 dark:text-white">
                Tải tệp sách hợp pháp (.epub, .html, .txt)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Hệ thống tự động nhận diện Phần, Chương, Tiểu mục và Chú thích, giữ nguyên câu chữ
                nguyên tác mà không làm sai lệch nội dung.
              </p>

              <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-600 rounded-2xl p-6 text-center cursor-pointer transition-colors">
                <input
                  type="file"
                  accept=".epub,.html,.htm,.txt"
                  className="sr-only"
                  onChange={(e) => void handleUploadLegalFile(e.target.files?.[0] || null)}
                />
                <FileUp className="w-7 h-7 mx-auto mb-2 text-blue-700 dark:text-blue-400" />
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Chọn tệp EPUB, HTML hoặc TXT được cấp phép / Public Domain
                </p>
              </label>
            </div>
          </div>

          {importedChapters.length > 0 && (
            <form
              onSubmit={(e) => void handlePublishImportedBook(e)}
              className="bg-[var(--savie-surface)] border-2 border-emerald-600/80 rounded-2xl p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white">
                  Kiểm tra mục lục &amp; xuất bản ({importedChapters.length} chương)
                </h3>
                {importedSourceUrl && isSafeHttpUrl(importedSourceUrl) && (
                  <a
                    href={importedSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Nguồn gốc</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Tên tác phẩm</label>
                  <input
                    type="text"
                    required
                    value={importedTitle}
                    onChange={(e) => setImportedTitle(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tác giả</label>
                  <input
                    type="text"
                    value={importedAuthor}
                    onChange={(e) => setImportedAuthor(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">URL ảnh bìa thật</label>
                  <input
                    type="url"
                    value={importedCoverUrl}
                    onChange={(e) => setImportedCoverUrl(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Thông tin bản quyền</label>
                  <input
                    type="text"
                    value={importedCopyrightInfo}
                    onChange={(e) => setImportedCopyrightInfo(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {importedChapters.slice(0, 30).map((ch, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={ch.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setImportedChapters((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, title: val } : item))
                          );
                        }}
                        aria-label={`Tên chương ${idx + 1}`}
                        className="w-full font-semibold bg-transparent border-b border-transparent focus:border-blue-600 focus:outline-none"
                      />
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {ch.content[0]?.slice(0, 140)}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {ch.content.length} đoạn · Tr. {ch.pageStart || 1}–{ch.pageEnd || 1}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingBook}
                  className="h-11 px-6 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold"
                >
                  {savingBook ? 'Đang xuất bản…' : 'Xuất bản vào thư viện SAVIE'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
