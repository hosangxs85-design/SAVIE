import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookMarked,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Highlighter,
  List,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { useToast } from '../../context/ToastContext';
import { parseEpubBuffer } from '../../engines/epubEngine';
import { SaviePdfEngine } from '../../engines/pdfEngine';
import { isSafeHttpUrl } from '../../lib/errors';
import { normalizeVietnamese } from '../../lib/vietnamese';
import { importGutenbergBook } from '../../services/bookIntelligenceService';
import { fetchAuthorizedEditionChapters } from '../../services/bookService';
import { fetchPrivateBookBuffer } from '../../services/personalBookService';
import {
  addBookBookmark,
  addBookHighlight,
  loadBookBookmarks,
  loadBookHighlights,
  removeBookBookmark,
  removeBookHighlight,
} from '../../services/progressService';
import type {
  ReaderFontFamily,
  ReaderPaperBg,
  ReaderSpaceBg,
  ReaderSpreadMode,
  SavieBook,
  SavieBookmark,
  SavieChapter,
  SavieHighlight,
  SavieReadingProgress,
} from '../../types/savie';

interface SavieReader3DProps {
  book: SavieBook;
  savedProgress?: SavieReadingProgress;
  onClose: () => void;
  onSyncProgress: (
    book: SavieBook,
    currentPage: number,
    totalPages: number,
    locator?: string | null
  ) => void;
}

interface TextPageItem {
  chapterIdx: number;
  partTitle?: string;
  chapterTitle: string;
  paragraphs: string[];
  footnotes: string[];
}

const SPACE_BACKGROUNDS: Record<
  ReaderSpaceBg,
  { label: string; bgClass: string; textClass: string; swatch: string }
> = {
  'savie-navy': {
    label: 'SAVIE Xanh Đêm',
    bgClass: 'bg-[#0F1E3A]',
    textClass: 'text-slate-100',
    swatch: '#0F1E3A',
  },
  'studio-blue': {
    label: 'Studio Xanh Dịu',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-slate-900',
    swatch: '#DBEAFE',
  },
  'warm-library': {
    label: 'Phòng Đọc Gỗ Ấm',
    bgClass: 'bg-[#E7DEC8]',
    textClass: 'text-stone-900',
    swatch: '#E7DEC8',
  },
  'night-ink': {
    label: 'Mực Đêm Tối',
    bgClass: 'bg-[#0B0F17]',
    textClass: 'text-slate-100',
    swatch: '#0B0F17',
  },
};

const PAPER_SURFACES: Record<
  ReaderPaperBg,
  { label: string; bgHex: string; inkHex: string; mutedHex: string; swatch: string }
> = {
  ivory: {
    label: 'Giấy Ngà',
    bgHex: '#FAF6ED',
    inkHex: '#1F242D',
    mutedHex: '#646B78',
    swatch: '#FAF6ED',
  },
  white: {
    label: 'Trắng Tinh',
    bgHex: '#FFFFFF',
    inkHex: '#0F172A',
    mutedHex: '#64748B',
    swatch: '#FFFFFF',
  },
  sepia: {
    label: 'Cổ Điển Sepia',
    bgHex: '#F3E7CF',
    inkHex: '#3B2C1A',
    mutedHex: '#7A6348',
    swatch: '#F3E7CF',
  },
  charcoal: {
    label: 'Giấy Than Tối',
    bgHex: '#1A2130',
    inkHex: '#E2E8F0',
    mutedHex: '#94A3B8',
    swatch: '#1A2130',
  },
};

const HIGHLIGHT_SWATCHES: { id: SavieHighlight['color']; label: string; bg: string }[] = [
  { id: 'amber', label: 'Vàng', bg: '#fde68a' },
  { id: 'sky', label: 'Xanh', bg: '#bae6fd' },
  { id: 'rose', label: 'Hồng', bg: '#fecdd3' },
  { id: 'mint', label: 'Lá', bg: '#bbf7d0' },
];

function paginateTextChapters(
  chapters: SavieChapter[],
  fontSize: number,
  lineHeight: number,
  isSinglePage: boolean
): TextPageItem[] {
  const densityScale = (17 / fontSize) * (1.7 / lineHeight);
  const charsPerPage = Math.max(380, Math.round((isSinglePage ? 820 : 940) * densityScale));
  const pages: TextPageItem[] = [];

  chapters.forEach((ch, chapterIdx) => {
    const chPages: TextPageItem[] = [];
    let bucket: string[] = [];
    let count = 0;
    for (const para of ch.content) {
      if (count + para.length > charsPerPage && bucket.length > 0) {
        chPages.push({
          chapterIdx,
          partTitle: ch.partTitle,
          chapterTitle: ch.title,
          paragraphs: bucket,
          footnotes: [],
        });
        bucket = [para];
        count = para.length;
      } else {
        bucket.push(para);
        count += para.length;
      }
    }
    if (bucket.length > 0) {
      chPages.push({
        chapterIdx,
        partTitle: ch.partTitle,
        chapterTitle: ch.title,
        paragraphs: bucket,
        footnotes: Array.isArray(ch.footnotes) ? ch.footnotes : [],
      });
    }
    pages.push(...chPages);
  });

  if (pages.length === 0) {
    pages.push({
      chapterIdx: 0,
      chapterTitle: 'Thông tin tác phẩm',
      paragraphs: ['Chưa có toàn văn hợp pháp theo chương cho tác phẩm này.'],
      footnotes: [],
    });
  }
  return pages;
}

function renderParagraphWithHighlights(
  text: string,
  highlights: SavieHighlight[]
): React.ReactNode {
  if (highlights.length === 0) return text;
  const matched = highlights.find((h) => h.selectedText.length >= 4 && text.includes(h.selectedText));
  if (!matched) return text;
  const idx = text.indexOf(matched.selectedText);
  const bg = HIGHLIGHT_SWATCHES.find((s) => s.id === matched.color)?.bg || '#fde68a';
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded px-0.5 text-slate-900" style={{ backgroundColor: bg }}>
        {matched.selectedText}
      </mark>
      {text.slice(idx + matched.selectedText.length)}
    </>
  );
}

export const SavieReader3D: React.FC<SavieReader3DProps> = ({
  book,
  savedProgress,
  onClose,
  onSyncProgress,
}) => {
  const { user } = useAuth();
  const { preferences, updatePreferences } = usePreferences();
  const { showToast } = useToast();

  // Cover opening & book closing animation stage
  const [coverOpened, setCoverOpened] = useState(false);
  const [coverSwinging, setCoverSwinging] = useState(false);
  const [closingBook, setClosingBook] = useState(false);

  // Viewport & Spread calculation
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isSinglePage = useMemo(() => {
    if (preferences.readerSpreadMode === 'single') return true;
    if (preferences.readerSpreadMode === 'spread') return false;
    return viewportWidth < 920;
  }, [preferences.readerSpreadMode, viewportWidth]);

  // Content Engine state
  const needsRemoteChapterLoad =
    book.format === 'chapters' &&
    book.chapters.length === 0 &&
    Boolean(book.gutenbergId || (book.dataSource === 'supabase_db' && book.selectedEditionId));
  const [loadingContent, setLoadingContent] = useState<boolean>(
    book.format === 'pdf' ||
      (book.format === 'epub' && book.chapters.length === 0) ||
      needsRemoteChapterLoad
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resolvedChapters, setResolvedChapters] = useState<SavieChapter[]>(book.chapters);
  const [pdfPageCount, setPdfPageCount] = useState<number>(book.pageCount || 1);
  const [inBookQuery, setInBookQuery] = useState<string>('');
  const pdfEngineRef = useRef<SaviePdfEngine | null>(null);

  const leftCanvasRef = useRef<HTMLCanvasElement>(null);
  const rightCanvasRef = useRef<HTMLCanvasElement>(null);
  const leftPageBoxRef = useRef<HTMLDivElement>(null);
  const rightPageBoxRef = useRef<HTMLDivElement>(null);

  const textPages = useMemo(
    () =>
      paginateTextChapters(
        resolvedChapters,
        preferences.readerFontSize,
        preferences.readerLineHeight,
        isSinglePage
      ),
    [isSinglePage, preferences.readerFontSize, preferences.readerLineHeight, resolvedChapters]
  );

  const totalPages = book.format === 'pdf' ? Math.max(1, pdfPageCount) : textPages.length;

  const initialPage = useMemo(() => {
    const saved = savedProgress?.currentPage ?? 1;
    return Math.max(1, Math.min(totalPages, saved));
  }, [savedProgress?.currentPage, totalPages]);

  // Current 1-indexed page (in spread mode, left page is always odd: 1, 3, 5...)
  const [currentPage, setCurrentPage] = useState<number>(initialPage);

  useEffect(() => {
    setCurrentPage((p) => Math.max(1, Math.min(totalPages, p)));
  }, [totalPages]);

  const leftPageNum = useMemo(() => {
    if (isSinglePage) return currentPage;
    return currentPage % 2 === 0 ? Math.max(1, currentPage - 1) : currentPage;
  }, [currentPage, isSinglePage]);

  const rightPageNum = useMemo(() => {
    if (isSinglePage) return null;
    return leftPageNum + 1 <= totalPages ? leftPageNum + 1 : null;
  }, [isSinglePage, leftPageNum, totalPages]);

  // Drawers & Popovers & Distraction-free reading mode
  const [drawer, setDrawer] = useState<'none' | 'toc' | 'bookmarks' | 'settings'>('none');
  const [focusMode, setFocusMode] = useState(false);
  const [bookmarks, setBookmarks] = useState<SavieBookmark[]>([]);
  const [highlights, setHighlights] = useState<SavieHighlight[]>([]);
  const [selectionPopup, setSelectionPopup] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);

  // Page Flip Animation & Interactive Drag-to-Flip
  const [flipAnim, setFlipAnim] = useState<'none' | 'next' | 'prev'>('none');
  const [dragFlipAngle, setDragFlipAngle] = useState<number | null>(null);
  const [dragFlipSide, setDragFlipSide] = useState<'next' | 'prev' | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; side: 'next' | 'prev'; width: number } | null>(
    null
  );
  const bookStageRef = useRef<HTMLDivElement>(null);

  // Load bookmarks & highlights
  useEffect(() => {
    void loadBookBookmarks(user?.id ?? null, book.bookKey).then(setBookmarks);
    void loadBookHighlights(user?.id ?? null, book.bookKey).then(setHighlights);
  }, [book.bookKey, user?.id]);

  // Load PDF, EPUB, Project Gutenberg Public Domain, or Supabase Edition Chapters
  useEffect(() => {
    let active = true;

    const initBookSource = async () => {
      if (book.format === 'chapters') {
        if (!book.canRead) {
          setLoadError(
            'Tác phẩm này thuộc diện bảo hộ bản quyền. SAVIE chỉ cung cấp thông tin thư mục xác thực và không sử dụng tóm tắt làm chương sách.'
          );
          setLoadingContent(false);
          return;
        }
        if (book.chapters.length > 0) {
          setResolvedChapters(book.chapters);
          setLoadingContent(false);
          return;
        }
        if (book.gutenbergId) {
          setLoadingContent(true);
          setLoadError(null);
          try {
            const imported = await importGutenbergBook(
              book.gutenbergId,
              book.legalSourceUrl || undefined
            );
            if (!active) return;
            if (imported.chapters.length === 0) {
              setLoadError('Không tìm thấy chương hợp lệ trong bản toàn văn Project Gutenberg.');
            } else {
              setResolvedChapters(imported.chapters);
            }
          } catch (err) {
            if (!active) return;
            setLoadError(
              err instanceof Error
                ? err.message
                : 'Không thể tải toàn văn hợp pháp từ Project Gutenberg.'
            );
          } finally {
            if (active) setLoadingContent(false);
          }
          return;
        }
        if (book.dataSource === 'supabase_db' && book.selectedEditionId) {
          setLoadingContent(true);
          setLoadError(null);
          try {
            const dbChapters = await fetchAuthorizedEditionChapters(book.selectedEditionId);
            if (!active) return;
            if (dbChapters.length === 0) {
              setLoadError('Ấn bản này chưa có chương nguyên tác được nạp trong cơ sở dữ liệu.');
            } else {
              setResolvedChapters(dbChapters);
            }
          } catch (err) {
            if (!active) return;
            setLoadError(
              err instanceof Error ? err.message : 'Không thể nạp chương từ cơ sở dữ liệu.'
            );
          } finally {
            if (active) setLoadingContent(false);
          }
          return;
        }
        setResolvedChapters([]);
        setLoadingContent(false);
        return;
      }

      if (book.format === 'epub' && book.chapters.length > 0 && !book.storagePath && !book.localBuffer) {
        setResolvedChapters(book.chapters);
        setLoadingContent(false);
        return;
      }

      setLoadingContent(true);
      setLoadError(null);
      try {
        const buffer = await fetchPrivateBookBuffer(book);
        if (!active) return;

        if (book.format === 'pdf') {
          const engine = new SaviePdfEngine();
          const num = await engine.load(buffer);
          if (!active) {
            await engine.dispose();
            return;
          }
          pdfEngineRef.current = engine;
          setPdfPageCount(num);
        } else {
          const parsed = await parseEpubBuffer(buffer);
          if (!active) return;
          setResolvedChapters(parsed.chapters);
        }
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : 'Không thể nạp nội dung cuốn sách này.'
        );
      } finally {
        if (active) setLoadingContent(false);
      }
    };

    void initBookSource();

    return () => {
      active = false;
      const eng = pdfEngineRef.current;
      pdfEngineRef.current = null;
      if (eng) void eng.dispose();
    };
  }, [book]);

  // Render active PDF pages into left/right canvases when opened
  useEffect(() => {
    if (book.format !== 'pdf' || !coverOpened || loadingContent || !pdfEngineRef.current) return;
    let cancelled = false;

    const renderSides = async () => {
      const engine = pdfEngineRef.current;
      if (!engine) return;

      if (leftCanvasRef.current && leftPageBoxRef.current) {
        const box = leftPageBoxRef.current.getBoundingClientRect();
        if (box.width > 40 && box.height > 40 && !cancelled) {
          await engine.renderPageToCanvas(
            leftPageNum,
            leftCanvasRef.current,
            box.width - 16,
            box.height - 28
          );
        }
      }

      if (rightPageNum && rightCanvasRef.current && rightPageBoxRef.current && !cancelled) {
        const box = rightPageBoxRef.current.getBoundingClientRect();
        if (box.width > 40 && box.height > 40) {
          await engine.renderPageToCanvas(
            rightPageNum,
            rightCanvasRef.current,
            box.width - 16,
            box.height - 28
          );
        }
      }
    };

    void renderSides();
    return () => {
      cancelled = true;
    };
  }, [book.format, coverOpened, leftPageNum, loadingContent, rightPageNum, viewportWidth, isSinglePage]);

  // Sync reading progress whenever opened page changes
  useEffect(() => {
    if (!coverOpened || loadingContent) return;
    const locator =
      book.format === 'pdf'
        ? `pdf:${leftPageNum}`
        : `ch:${textPages[leftPageNum - 1]?.chapterIdx ?? 0}:p:${leftPageNum}`;

    const timer = window.setTimeout(() => {
      onSyncProgress(book, leftPageNum, totalPages, locator);
    }, 320);

    return () => window.clearTimeout(timer);
  }, [book, coverOpened, leftPageNum, loadingContent, onSyncProgress, textPages, totalPages]);

  const openBookFromCover = useCallback((jumpPage?: number) => {
    if (jumpPage) setCurrentPage(Math.max(1, Math.min(totalPages, jumpPage)));
    if (preferences.reduceMotion || !preferences.pageFlipAnimation) {
      setCoverOpened(true);
      return;
    }
    setCoverSwinging(true);
    window.setTimeout(() => {
      setCoverOpened(true);
      setCoverSwinging(false);
    }, 640);
  }, [preferences.pageFlipAnimation, preferences.reduceMotion, totalPages]);

  const step = isSinglePage ? 1 : 2;
  const canGoPrev = leftPageNum > 1;
  const canGoNext = isSinglePage ? leftPageNum < totalPages : leftPageNum + 1 < totalPages;

  const triggerTurn = useCallback(
    (dir: 'next' | 'prev') => {
      if (!coverOpened) {
        openBookFromCover();
        return;
      }
      if (dir === 'next' && !canGoNext) return;
      if (dir === 'prev' && !canGoPrev) return;

      const animate = preferences.pageFlipAnimation && !preferences.reduceMotion;
      if (animate) {
        setFlipAnim(dir);
        window.setTimeout(() => {
          setCurrentPage((p) =>
            dir === 'next' ? Math.min(totalPages, p + step) : Math.max(1, p - step)
          );
          setFlipAnim('none');
        }, 280);
      } else {
        setCurrentPage((p) =>
          dir === 'next' ? Math.min(totalPages, p + step) : Math.max(1, p - step)
        );
      }
    },
    [
      canGoNext,
      canGoPrev,
      coverOpened,
      openBookFromCover,
      preferences.pageFlipAnimation,
      preferences.reduceMotion,
      step,
      totalPages,
    ]
  );

  const handleCloseWithAnimation = useCallback(() => {
    if (closingBook) return;
    if (coverOpened && !preferences.reduceMotion) {
      setClosingBook(true);
      window.setTimeout(() => {
        onClose();
      }, 240);
    } else {
      onClose();
    }
  }, [closingBook, coverOpened, onClose, preferences.reduceMotion]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (drawer !== 'none') setDrawer('none');
        else handleCloseWithAnimation();
        return;
      }
      if (e.key === 'ArrowRight') triggerTurn('next');
      if (e.key === 'ArrowLeft') triggerTurn('prev');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer, handleCloseWithAnimation, triggerTurn]);

  // Interactive Drag-to-Flip & Mobile Swipe handlers
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!coverOpened || drawer !== 'none') return;
    // Ignore drags starting inside buttons or text-selection mode if user clicked text directly on non-edge
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('select')) return;

    const rect = bookStageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = e.clientX - rect.left;
    const edgeMargin = Math.max(64, rect.width * 0.24);

    if (relX > rect.width - edgeMargin && canGoNext) {
      dragStartRef.current = { x: e.clientX, y: e.clientY, side: 'next', width: rect.width };
    } else if (relX < edgeMargin && canGoPrev) {
      dragStartRef.current = { x: e.clientX, y: e.clientY, side: 'prev', width: rect.width };
    } else {
      dragStartRef.current = null;
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = Math.abs(e.clientY - start.y);
    if (Math.abs(dx) < 12 || dy > Math.abs(dx) * 1.4) return;

    const span = Math.max(140, start.width * 0.45);
    if (start.side === 'next' && dx < 0) {
      const pct = Math.min(1, Math.abs(dx) / span);
      setDragFlipSide('next');
      setDragFlipAngle(-pct * 170);
    } else if (start.side === 'prev' && dx > 0) {
      const pct = Math.min(1, dx / span);
      setDragFlipSide('prev');
      setDragFlipAngle(pct * 170);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start) return;

    const dx = e.clientX - start.x;
    const threshold = 48;

    setDragFlipAngle(null);
    setDragFlipSide(null);

    if (start.side === 'next' && dx < -threshold && canGoNext) {
      triggerTurn('next');
    } else if (start.side === 'prev' && dx > threshold && canGoPrev) {
      triggerTurn('prev');
    }
  };

  // Text selection highlighter (EPUB / chapters)
  const handleTextMouseUp = () => {
    if (book.format === 'pdf') return;
    const sel = window.getSelection();
    const raw = sel?.toString().trim() || '';
    if (raw.length < 4 || raw.length > 360) {
      setSelectionPopup(null);
      return;
    }
    const range = sel?.getRangeAt(0);
    const rect = range?.getBoundingClientRect();
    if (!rect) return;
    setSelectionPopup({
      text: raw,
      x: Math.min(window.innerWidth - 190, Math.max(16, rect.left + rect.width / 2 - 80)),
      y: Math.max(68, rect.top - 48),
    });
  };

  const handleAddHighlight = async (color: SavieHighlight['color']) => {
    if (!selectionPopup) return;
    const chIdx = textPages[leftPageNum - 1]?.chapterIdx ?? 0;
    const updated = await addBookHighlight(user?.id ?? null, {
      bookKey: book.bookKey,
      pageNumber: leftPageNum,
      chapterIdx: chIdx,
      selectedText: selectionPopup.text,
      color,
    });
    setHighlights(updated);
    setSelectionPopup(null);
    window.getSelection()?.removeAllRanges();
    showToast('Đã lưu đoạn tô sáng.', 'success');
  };

  const currentPageBookmarked = bookmarks.some((b) => b.pageNumber === leftPageNum);

  const handleToggleBookmark = async () => {
    if (currentPageBookmarked) {
      const next = await removeBookBookmark(user?.id ?? null, book.bookKey, leftPageNum);
      setBookmarks(next);
      showToast(`Đã gỡ dấu trang ${leftPageNum}.`);
    } else {
      const chIdx = book.format === 'pdf' ? leftPageNum - 1 : textPages[leftPageNum - 1]?.chapterIdx ?? 0;
      const chTitle =
        book.format === 'pdf'
          ? `Trang ${leftPageNum}`
          : textPages[leftPageNum - 1]?.chapterTitle || `Trang ${leftPageNum}`;
      const next = await addBookBookmark(user?.id ?? null, {
        bookKey: book.bookKey,
        pageNumber: leftPageNum,
        chapterIdx: chIdx,
        note: chTitle,
      });
      setBookmarks(next);
      showToast(`Đã đánh dấu trang ${leftPageNum}.`, 'success');
    }
  };

  const inBookSearchResults = useMemo(() => {
    const q = normalizeVietnamese(inBookQuery);
    if (!q || q.length < 2 || book.format === 'pdf') return [];
    const hits: Array<{ pageNumber: number; chapterTitle: string; snippet: string }> = [];
    for (let i = 0; i < textPages.length; i++) {
      const page = textPages[i];
      for (const p of page.paragraphs) {
        if (normalizeVietnamese(p).includes(q)) {
          hits.push({
            pageNumber: i + 1,
            chapterTitle: page.chapterTitle,
            snippet: p.slice(0, 150) + (p.length > 150 ? '…' : ''),
          });
          break;
        }
      }
      if (hits.length >= 25) break;
    }
    return hits;
  }, [book.format, inBookQuery, textPages]);

  const leftData = textPages[leftPageNum - 1];
  const rightData = rightPageNum ? textPages[rightPageNum - 1] : null;
  const activeChapterIdx = leftData?.chapterIdx ?? 0;

  const jumpToChapterOffset = (delta: number) => {
    if (book.format === 'pdf' || resolvedChapters.length === 0) return;
    const nextIdx = Math.max(0, Math.min(resolvedChapters.length - 1, activeChapterIdx + delta));
    const pageIdx = textPages.findIndex((tp) => tp.chapterIdx === nextIdx);
    if (pageIdx >= 0) {
      setCurrentPage(pageIdx + 1);
      setCoverOpened(true);
    }
  };

  const spaceStyle = SPACE_BACKGROUNDS[preferences.readerSpaceBg] || SPACE_BACKGROUNDS['savie-navy'];
  const paperStyle = PAPER_SURFACES[preferences.readerPaperBg] || PAPER_SURFACES.ivory;
  const fontFamilyCss =
    preferences.readerFontFamily === 'fraunces'
      ? 'var(--savie-serif)'
      : preferences.readerFontFamily === 'sans'
        ? 'var(--savie-sans)'
        : 'var(--savie-lora)';

  const progressPct = Math.min(100, Math.round((leftPageNum / totalPages) * 100));

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col ${spaceStyle.bgClass} ${spaceStyle.textClass} transition-colors duration-300 select-none`}
    >
      {/* Minimal Studio Reader Top Bar (hidden during distraction-free focus mode) */}
      {!focusMode || loadingContent || loadError ? (
        <header className="h-14 px-3 md:px-6 flex items-center justify-between gap-3 border-b border-black/10 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleCloseWithAnimation}
              aria-label="Đóng sách"
              title="Đóng sách (X)"
              className="h-10 px-3 rounded-xl bg-black/10 hover:bg-black/20 dark:bg-white/10 dark:hover:bg-white/20 inline-flex items-center gap-1.5 text-xs font-semibold shrink-0"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Đóng sách</span>
            </button>
            <div className="min-w-0">
              <h1 className="font-savie-serif text-sm md:text-base font-semibold truncate">
                {book.title}
              </h1>
              <p className="text-[11px] opacity-75 truncate">
                {book.author} · {book.format.toUpperCase()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  readerPaperBg: preferences.readerPaperBg === 'charcoal' ? 'ivory' : 'charcoal',
                  readerSpaceBg: preferences.readerPaperBg === 'charcoal' ? 'savie-navy' : 'night-ink',
                })
              }
              className="h-10 w-10 rounded-xl inline-flex items-center justify-center bg-black/10 dark:bg-white/10"
              title="Chuyển nhanh chế độ Sáng / Tối"
              aria-label="Chuyển sáng tối"
            >
              {preferences.readerPaperBg === 'charcoal' ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setDrawer((d) => (d === 'toc' ? 'none' : 'toc'))}
              className={`h-10 w-10 md:w-auto md:px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-medium ${
                drawer === 'toc' ? 'bg-blue-700 text-white' : 'bg-black/10 dark:bg-white/10'
              }`}
              title="Mục lục & Tìm trong sách"
              aria-label="Mục lục"
            >
              <List className="w-4 h-4" />
              <span className="hidden md:inline">Mục lục &amp; Tìm</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleBookmark()}
              className={`h-10 w-10 rounded-xl inline-flex items-center justify-center ${
                currentPageBookmarked ? 'bg-amber-500 text-white' : 'bg-black/10 dark:bg-white/10'
              }`}
              title={currentPageBookmarked ? 'Gỡ dấu trang' : 'Đánh dấu trang này'}
              aria-label="Đánh dấu trang"
            >
              <Bookmark className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setDrawer((d) => (d === 'bookmarks' ? 'none' : 'bookmarks'))}
              className={`h-10 w-10 rounded-xl inline-flex items-center justify-center ${
                drawer === 'bookmarks' ? 'bg-blue-700 text-white' : 'bg-black/10 dark:bg-white/10'
              }`}
              title="Dấu trang & Tô sáng"
              aria-label="Dấu trang và tô sáng"
            >
              <BookMarked className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setDrawer((d) => (d === 'settings' ? 'none' : 'settings'))}
              className={`h-10 w-10 md:w-auto md:px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-medium ${
                drawer === 'settings' ? 'bg-blue-700 text-white' : 'bg-black/10 dark:bg-white/10'
              }`}
              title="Tùy chỉnh cỡ chữ, khoảng cách dòng & giấy"
              aria-label="Cài đặt đọc sách"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden md:inline">Tùy chỉnh</span>
            </button>

            {coverOpened && (
              <button
                type="button"
                onClick={() => {
                  setDrawer('none');
                  setFocusMode(true);
                }}
                className="h-10 w-10 md:w-auto md:px-3 rounded-xl bg-black/10 hover:bg-black/20 dark:bg-white/10 dark:hover:bg-white/20 inline-flex items-center justify-center gap-1.5 text-xs font-medium"
                title="Ẩn thanh công cụ để tập trung đọc"
                aria-label="Ẩn thanh công cụ"
              >
                <EyeOff className="w-4 h-4" />
                <span className="hidden lg:inline">Ẩn thanh</span>
              </button>
            )}
          </div>
        </header>
      ) : (
        <button
          type="button"
          onClick={() => setFocusMode(false)}
          className="fixed top-3 right-3 z-50 h-10 px-3 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-white border border-white/15 shadow-lg inline-flex items-center gap-1.5 text-xs font-medium"
          title="Hiện lại thanh công cụ"
          aria-label="Hiện thanh công cụ"
        >
          <Eye className="w-4 h-4" />
          <span>Hiện thanh công cụ</span>
        </button>
      )}

      {/* Main Centered 3D Book Stage */}
      <main
        ref={bookStageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onMouseUp={handleTextMouseUp}
        className="relative flex-1 flex items-center justify-center px-3 sm:px-6 md:px-10 py-3 md:py-5 overflow-hidden savie-reader-perspective"
      >
        {loadingContent ? (
          <div className="bg-[var(--savie-surface)] text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center max-w-sm shadow-xl">
            <div className="w-9 h-9 border-2 border-blue-700 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="font-savie-serif text-base font-semibold">Đang mở sách 3D…</p>
            <p className="text-xs text-slate-500 mt-1">
              {book.format === 'pdf'
                ? 'Đang nạp bộ dựng trang PDF nguyên bản.'
                : book.gutenbergId
                  ? 'Đang tải và tách chương toàn văn hợp pháp từ Project Gutenberg.'
                  : 'Đang giải nén các chương sách.'}
            </p>
          </div>
        ) : loadError ? (
          <div className="bg-[var(--savie-surface)] text-slate-900 dark:text-white border border-red-200 dark:border-red-900 rounded-2xl p-6 text-center max-w-md shadow-xl space-y-3">
            <p className="font-savie-serif text-lg font-semibold text-red-700 dark:text-red-400">
              Không thể mở nội dung sách
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{loadError}</p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {book.legalSourceUrl && isSafeHttpUrl(book.legalSourceUrl) && (
                <a
                  href={book.legalSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 px-4 rounded-xl border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Nguồn xuất bản gốc</span>
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-5 rounded-xl bg-blue-700 text-white text-xs font-semibold"
              >
                Quay lại
              </button>
            </div>
          </div>
        ) : !coverOpened ? (
          /* Stage 1: 3D Closed Front Cover Entry Screen */
          <div className="relative flex flex-col items-center justify-center">
            <div
              onClick={() => openBookFromCover(initialPage)}
              className={`relative w-[270px] sm:w-[320px] aspect-[2/3] rounded-r-2xl rounded-l-md shadow-[0_28px_70px_rgba(0,0,0,0.45)] cursor-pointer savie-cover-leaf ${
                coverSwinging ? '[transform:rotateY(-158deg)_scale(1.04)] opacity-30' : ''
              }`}
              style={{
                backgroundColor: book.primaryColor,
                color: book.secondaryColor,
                borderLeft: '12px solid rgba(0,0,0,0.22)',
              }}
            >
              {book.frontCoverUrl ? (
                <img
                  src={book.frontCoverUrl}
                  alt={`Bìa sách ${book.title}`}
                  className="w-full h-full object-cover rounded-r-2xl"
                />
              ) : (
                <div className="w-full h-full p-7 flex flex-col justify-between text-center border border-white/20 rounded-r-2xl">
                  <span className="text-[11px] uppercase tracking-[0.18em] opacity-80">
                    {book.genre}
                  </span>
                  <div>
                    <h2 className="font-savie-serif text-2xl sm:text-3xl font-semibold leading-snug">
                      {book.title}
                    </h2>
                    <p className="text-sm opacity-85 mt-2">{book.author}</p>
                  </div>
                  <span className="text-[11px] opacity-65">SAVIE · {book.publishedYear}</span>
                </div>
              )}

              {/* Stacked fore-edge thickness illusion on right */}
              <div
                aria-hidden="true"
                className="absolute top-2 bottom-2 -right-2.5 w-2.5 rounded-r-sm"
                style={{
                  background: `repeating-linear-gradient(to right, ${book.paperEdgeColor}, ${book.paperEdgeColor} 2px, rgba(0,0,0,0.12) 3px)`,
                }}
              />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => openBookFromCover(1)}
                className="min-h-[44px] px-6 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-lg"
              >
                <BookOpen className="w-4 h-4" />
                <span>Mở bìa sách</span>
              </button>

              {initialPage > 1 && (
                <button
                  type="button"
                  onClick={() => openBookFromCover(initialPage)}
                  className="min-h-[44px] px-5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-sm font-semibold shadow-lg"
                >
                  Tiếp tục từ trang {initialPage}
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Stage 2: 3D Open Hardcover Book Spread */
          <div
            className={`relative w-full max-w-[1140px] h-full max-h-[760px] flex items-center justify-center transition-all duration-200 ${
              closingBook ? 'scale-95 opacity-0' : 'scale-100 opacity-100'
            }`}
          >
            {/* Outer Hardcover Binding Frame */}
            <div
              className="relative w-full h-full rounded-2xl p-2 sm:p-3.5 shadow-[0_30px_80px_rgba(0,0,0,0.45)] flex items-stretch savie-book-shell"
              style={{
                backgroundColor: book.primaryColor || '#1D4ED8',
              }}
            >
              {/* Left & Right Stacked Paper Edge Strips */}
              <div
                aria-hidden="true"
                className="hidden sm:block w-2.5 rounded-l-lg shrink-0"
                style={{
                  background: `repeating-linear-gradient(to right, ${paperStyle.bgHex}, ${paperStyle.bgHex} 2px, rgba(0,0,0,0.14) 3px)`,
                }}
              />

              {/* Inner Pages Container */}
              <div
                className={`relative flex-1 grid ${
                  isSinglePage ? 'grid-cols-1' : 'grid-cols-2'
                } rounded-xl overflow-hidden shadow-inner`}
                style={{ backgroundColor: paperStyle.bgHex, color: paperStyle.inkHex }}
              >
                {/* Left (or Single) Page */}
                <div
                  ref={leftPageBoxRef}
                  className="relative flex flex-col justify-between p-5 sm:p-8 md:p-10 overflow-y-auto"
                >
                  {book.format === 'pdf' ? (
                    <div className="flex-1 flex items-center justify-center overflow-hidden">
                      <canvas
                        ref={leftCanvasRef}
                        className="max-w-full max-h-full rounded shadow-sm"
                      />
                    </div>
                  ) : (
                    <div className="flex-1 select-text">
                      <div
                        className="text-[11px] uppercase tracking-wider font-semibold mb-4"
                        style={{ color: paperStyle.mutedHex }}
                      >
                        {leftData?.partTitle ? `${leftData.partTitle} · ` : ''}
                        {leftData?.chapterTitle}
                      </div>
                      <div
                        className="space-y-4"
                        style={{
                          fontFamily: fontFamilyCss,
                          fontSize: `${preferences.readerFontSize}px`,
                          lineHeight: preferences.readerLineHeight,
                        }}
                      >
                        {leftData?.paragraphs.map((p, idx) => (
                          <p key={idx} className="text-justify">
                            {renderParagraphWithHighlights(p, highlights)}
                          </p>
                        ))}
                      </div>
                      {leftData && leftData.footnotes.length > 0 && (
                        <div className="mt-6 pt-3 border-t border-black/15 space-y-1 text-xs opacity-80">
                          <p className="font-semibold uppercase tracking-wider text-[10px]">
                            Chú thích
                          </p>
                          {leftData.footnotes.map((fn, i) => (
                            <p key={i}>{fn}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    className="mt-4 pt-2 flex items-center justify-between text-[11px]"
                    style={{ color: paperStyle.mutedHex }}
                  >
                    <span className="truncate max-w-[70%]">{book.title}</span>
                    <span className="font-semibold">Trang {leftPageNum}</span>
                  </div>

                  {/* Subtle Spine Gutter Shadow on Right Edge (when in 2-page spread) */}
                  {!isSinglePage && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-0 w-10"
                      style={{
                        background:
                          'linear-gradient(to left, rgba(15,23,42,0.16), rgba(15,23,42,0.03) 45%, transparent)',
                      }}
                    />
                  )}
                </div>

                {/* Right Page (Desktop/Tablet Spread) */}
                {!isSinglePage && (
                  <div
                    ref={rightPageBoxRef}
                    className="relative flex flex-col justify-between p-5 sm:p-8 md:p-10 overflow-y-auto border-l border-black/10"
                  >
                    {/* Subtle Spine Gutter Shadow on Left Edge */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-10"
                      style={{
                        background:
                          'linear-gradient(to right, rgba(15,23,42,0.16), rgba(15,23,42,0.03) 45%, transparent)',
                      }}
                    />

                    {rightPageNum ? (
                      <>
                        {book.format === 'pdf' ? (
                          <div className="flex-1 flex items-center justify-center overflow-hidden">
                            <canvas
                              ref={rightCanvasRef}
                              className="max-w-full max-h-full rounded shadow-sm"
                            />
                          </div>
                        ) : (
                          <div className="flex-1 select-text">
                            <div
                              className="text-[11px] uppercase tracking-wider font-semibold mb-4"
                              style={{ color: paperStyle.mutedHex }}
                            >
                              {rightData?.partTitle ? `${rightData.partTitle} · ` : ''}
                              {rightData?.chapterTitle}
                            </div>
                            <div
                              className="space-y-4"
                              style={{
                                fontFamily: fontFamilyCss,
                                fontSize: `${preferences.readerFontSize}px`,
                                lineHeight: preferences.readerLineHeight,
                              }}
                            >
                              {rightData?.paragraphs.map((p, idx) => (
                                <p key={idx} className="text-justify">
                                  {renderParagraphWithHighlights(p, highlights)}
                                </p>
                              ))}
                            </div>
                            {rightData && rightData.footnotes.length > 0 && (
                              <div className="mt-6 pt-3 border-t border-black/15 space-y-1 text-xs opacity-80">
                                <p className="font-semibold uppercase tracking-wider text-[10px]">
                                  Chú thích
                                </p>
                                {rightData.footnotes.map((fn, i) => (
                                  <p key={i}>{fn}</p>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        <div
                          className="mt-4 pt-2 flex items-center justify-between text-[11px]"
                          style={{ color: paperStyle.mutedHex }}
                        >
                          <span className="truncate max-w-[70%]">{book.author}</span>
                          <span className="font-semibold">Trang {rightPageNum}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center text-center px-6 opacity-60">
                        <BookOpen className="w-8 h-8 mb-2" />
                        <p className="font-savie-serif text-lg font-semibold">Hết sách</p>
                        <p className="text-xs mt-1">
                          Bạn đã đến trang cuối của {book.title}.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Animated Turning Page Leaf Overlay (Click / Button / Keyboard) */}
                {flipAnim !== 'none' && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 ${
                      isSinglePage
                        ? 'inset-x-0'
                        : flipAnim === 'next'
                          ? 'right-0 w-1/2'
                          : 'left-0 w-1/2'
                    } savie-flip-leaf ${
                      flipAnim === 'next' ? 'savie-anim-flip-next' : 'savie-anim-flip-prev'
                    }`}
                    style={{ backgroundColor: paperStyle.bgHex }}
                  />
                )}

                {/* Live Interactive Drag-to-Flip Leaf */}
                {dragFlipAngle !== null && dragFlipSide && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 ${
                      isSinglePage
                        ? 'inset-x-0'
                        : dragFlipSide === 'next'
                          ? 'right-0 w-1/2'
                          : 'left-0 w-1/2'
                    } shadow-2xl`}
                    style={{
                      backgroundColor: paperStyle.bgHex,
                      transformOrigin: dragFlipSide === 'next' ? 'left center' : 'right center',
                      transform: `rotateY(${dragFlipAngle}deg)`,
                      borderLeft: '1px solid rgba(15,23,42,0.12)',
                    }}
                  />
                )}
              </div>

              {/* Right Paper Stack Edge */}
              <div
                aria-hidden="true"
                className="hidden sm:block w-2.5 rounded-r-lg shrink-0"
                style={{
                  background: `repeating-linear-gradient(to right, ${paperStyle.bgHex}, ${paperStyle.bgHex} 2px, rgba(0,0,0,0.14) 3px)`,
                }}
              />
            </div>

            {/* Side Click Turn Arrows */}
            {canGoPrev && (
              <button
                type="button"
                onClick={() => triggerTurn('prev')}
                aria-label="Lật trang trước"
                className="absolute left-1 md:-left-4 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-white/90 text-slate-900 shadow-lg border border-slate-200 flex items-center justify-center hover:scale-105 transition-transform"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            {canGoNext && (
              <button
                type="button"
                onClick={() => triggerTurn('next')}
                aria-label="Lật trang tiếp"
                className="absolute right-1 md:-right-4 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-white/90 text-slate-900 shadow-lg border border-slate-200 flex items-center justify-center hover:scale-105 transition-transform"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
      </main>

      {/* Bottom Scrubber, Chapter Quick Switch & Reading Progress Bar */}
      {!focusMode && coverOpened && !loadingContent && !loadError && (
        <footer className="h-14 px-3 md:px-8 border-t border-black/10 dark:border-white/10 flex items-center gap-2 sm:gap-4 shrink-0">
          {book.format !== 'pdf' && resolvedChapters.length > 1 && (
            <button
              type="button"
              disabled={activeChapterIdx <= 0}
              onClick={() => jumpToChapterOffset(-1)}
              className="hidden sm:inline-block text-xs font-medium opacity-80 hover:opacity-100 disabled:opacity-30 whitespace-nowrap"
              title="Về đầu chương trước"
            >
              Ch. trước
            </button>
          )}

          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => triggerTurn('prev')}
            className="text-xs font-medium opacity-85 hover:opacity-100 disabled:opacity-35 whitespace-nowrap"
          >
            ← Trang trước
          </button>

          <div className="flex-1 flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={totalPages}
              value={leftPageNum}
              onChange={(e) => setCurrentPage(Number(e.target.value))}
              aria-label="Thanh chuyển nhanh số trang"
              className="w-full accent-blue-600 cursor-pointer"
            />
            <span className="text-xs font-semibold whitespace-nowrap">
              {leftPageNum}
              {rightPageNum ? `–${rightPageNum}` : ''} / {totalPages} ({progressPct}%)
            </span>
          </div>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => triggerTurn('next')}
            className="text-xs font-medium opacity-85 hover:opacity-100 disabled:opacity-35 whitespace-nowrap"
          >
            Trang sau →
          </button>

          {book.format !== 'pdf' && resolvedChapters.length > 1 && (
            <button
              type="button"
              disabled={activeChapterIdx >= resolvedChapters.length - 1}
              onClick={() => jumpToChapterOffset(1)}
              className="hidden sm:inline-block text-xs font-medium opacity-80 hover:opacity-100 disabled:opacity-30 whitespace-nowrap"
              title="Sang chương tiếp theo"
            >
              Ch. sau
            </button>
          )}
        </footer>
      )}

      {/* Text Highlight Popover */}
      {selectionPopup && (
        <div
          className="fixed z-50 bg-slate-900 text-white rounded-xl shadow-xl px-2.5 py-1.5 flex items-center gap-2 border border-slate-700"
          style={{ left: selectionPopup.x, top: selectionPopup.y }}
        >
          <Highlighter className="w-3.5 h-3.5 text-amber-300" />
          <span className="text-[11px] font-medium">Tô sáng:</span>
          {HIGHLIGHT_SWATCHES.map((sw) => (
            <button
              key={sw.id}
              type="button"
              onClick={() => void handleAddHighlight(sw.id)}
              title={sw.label}
              aria-label={`Tô sáng màu ${sw.label}`}
              className="w-5 h-5 rounded-full border border-white/40"
              style={{ backgroundColor: sw.bg }}
            />
          ))}
        </div>
      )}

      {/* Slide-over Sidebar Drawer: TOC + In-Book Search / Bookmarks / Settings */}
      {drawer !== 'none' && (
        <div className="fixed inset-y-0 right-0 z-50 w-full max-w-sm bg-[var(--savie-surface)] text-slate-900 dark:text-white border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
          <div className="h-14 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-savie-serif text-base font-semibold">
              {drawer === 'toc'
                ? 'Mục lục & Tìm trong sách'
                : drawer === 'bookmarks'
                  ? 'Dấu trang & Tô sáng'
                  : 'Tùy chỉnh không gian đọc SAVIE'}
            </h2>
            <button
              type="button"
              onClick={() => setDrawer('none')}
              className="h-9 w-9 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Đóng bảng bên"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
            {drawer === 'toc' && (
              <>
                {book.format === 'pdf' ? (
                  <div>
                    <p className="text-xs text-slate-500 mb-3">
                      Chọn số trang PDF ({totalPages} trang):
                    </p>
                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: Math.min(totalPages, 120) }, (_, i) => i + 1).map(
                        (p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => {
                              setCurrentPage(p);
                              setCoverOpened(true);
                              setDrawer('none');
                            }}
                            className={`h-9 rounded-lg border text-xs font-semibold ${
                              p === leftPageNum || p === rightPageNum
                                ? 'bg-blue-700 text-white border-blue-700'
                                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {p}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* In-Book Text Search */}
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="search"
                        value={inBookQuery}
                        onChange={(e) => setInBookQuery(e.target.value)}
                        placeholder="Tìm từ khóa trong nội dung sách…"
                        aria-label="Tìm kiếm trong nội dung sách"
                        className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                      />
                    </div>

                    {inBookQuery.trim().length >= 2 ? (
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Kết quả tìm trong sách ({inBookSearchResults.length})
                        </p>
                        {inBookSearchResults.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            Không tìm thấy đoạn văn chứa “{inBookQuery.trim()}”.
                          </p>
                        ) : (
                          inBookSearchResults.map((hit, idx) => (
                            <button
                              key={`${hit.pageNumber}-${idx}`}
                              type="button"
                              onClick={() => {
                                setCurrentPage(hit.pageNumber);
                                setCoverOpened(true);
                                setDrawer('none');
                              }}
                              className="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-600 space-y-1"
                            >
                              <div className="flex items-center justify-between text-[11px] text-blue-700 dark:text-blue-400 font-semibold">
                                <span className="truncate">{hit.chapterTitle}</span>
                                <span>Tr. {hit.pageNumber}</span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                                {hit.snippet}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {resolvedChapters.map((ch, idx) => {
                          const firstPageIdx = textPages.findIndex((tp) => tp.chapterIdx === idx);
                          const targetPage = firstPageIdx >= 0 ? firstPageIdx + 1 : 1;
                          const prevPart = idx > 0 ? resolvedChapters[idx - 1].partTitle : undefined;
                          const showPartHeader = ch.partTitle && ch.partTitle !== prevPart;
                          const isCurrent = idx === activeChapterIdx;

                          return (
                            <React.Fragment key={`${ch.title}-${idx}`}>
                              {showPartHeader && (
                                <p className="pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                                  {ch.partTitle}
                                </p>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setCurrentPage(targetPage);
                                  setCoverOpened(true);
                                  setDrawer('none');
                                }}
                                className={`w-full text-left px-3.5 py-2.5 rounded-xl border flex flex-col gap-1 transition-colors ${
                                  isCurrent
                                    ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/40'
                                    : 'border-slate-200/80 dark:border-slate-800 hover:border-blue-600'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-medium text-xs truncate">{ch.title}</span>
                                  <span className="text-[11px] text-slate-500 shrink-0">
                                    Tr. {targetPage}
                                  </span>
                                </div>
                                {ch.subsections && ch.subsections.length > 0 && (
                                  <p className="text-[11px] text-slate-500 truncate">
                                    {ch.subsections.map((s) => s.title).join(' · ')}
                                  </p>
                                )}
                              </button>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {drawer === 'bookmarks' && (
              <>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Dấu trang đã lưu ({bookmarks.length})
                  </h3>
                  {bookmarks.length === 0 ? (
                    <p className="text-xs text-slate-500">Chưa có dấu trang nào.</p>
                  ) : (
                    <div className="space-y-2">
                      {bookmarks.map((b) => (
                        <div
                          key={b.id}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setCurrentPage(b.pageNumber);
                              setCoverOpened(true);
                              setDrawer('none');
                            }}
                            className="text-left min-w-0 flex-1"
                          >
                            <p className="font-semibold text-xs">Trang {b.pageNumber}</p>
                            <p className="text-[11px] text-slate-500 truncate">{b.note}</p>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void removeBookBookmark(
                                user?.id ?? null,
                                book.bookKey,
                                b.pageNumber
                              ).then(setBookmarks)
                            }
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                            aria-label="Xóa dấu trang"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Đoạn văn đã tô sáng ({highlights.length})
                  </h3>
                  {highlights.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Bôi đen đoạn văn khi đọc EPUB / chương hồi để tô sáng.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {highlights.map((h) => (
                        <div
                          key={h.id}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setCurrentPage(h.pageNumber);
                              setCoverOpened(true);
                              setDrawer('none');
                            }}
                            className="text-left min-w-0 flex-1"
                          >
                            <p className="text-xs italic line-clamp-2">“{h.selectedText}”</p>
                            <p className="text-[11px] text-slate-500 mt-1">Trang {h.pageNumber}</p>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void removeBookHighlight(user?.id ?? null, book.bookKey, h.id).then(
                                setHighlights
                              )
                            }
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                            aria-label="Xóa tô sáng"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {drawer === 'settings' && (
              <div className="space-y-5">
                {/* Space Background Color */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    Màu không gian nền
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(SPACE_BACKGROUNDS) as ReaderSpaceBg[]).map((key) => {
                      const item = SPACE_BACKGROUNDS[key];
                      const active = preferences.readerSpaceBg === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => updatePreferences({ readerSpaceBg: key })}
                          className={`p-2.5 rounded-xl border text-left flex items-center gap-2 text-xs font-medium ${
                            active
                              ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                            style={{ backgroundColor: item.swatch }}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Paper Color */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    Màu giấy trang sách
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(PAPER_SURFACES) as ReaderPaperBg[]).map((key) => {
                      const item = PAPER_SURFACES[key];
                      const active = preferences.readerPaperBg === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => updatePreferences({ readerPaperBg: key })}
                          className={`p-2.5 rounded-xl border text-left flex items-center gap-2 text-xs font-medium ${
                            active
                              ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                            style={{ backgroundColor: item.swatch }}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Spread Mode */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    Chế độ hiển thị trang
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'auto', label: 'Tự động' },
                        { id: 'spread', label: '2 trang' },
                        { id: 'single', label: '1 trang' },
                      ] as { id: ReaderSpreadMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updatePreferences({ readerSpreadMode: m.id })}
                        className={`h-9 rounded-xl border text-xs font-medium ${
                          preferences.readerSpreadMode === m.id
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* EPUB / Text Typography Controls */}
                {book.format !== 'pdf' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                        Kiểu chữ
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'lora', label: 'Lora Serif' },
                            { id: 'fraunces', label: 'Fraunces' },
                            { id: 'sans', label: 'Hiện đại' },
                          ] as { id: ReaderFontFamily; label: string }[]
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => updatePreferences({ readerFontFamily: f.id })}
                            className={`h-9 rounded-xl border text-xs font-medium ${
                              preferences.readerFontFamily === f.id
                                ? 'bg-blue-700 text-white border-blue-700'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                        <span>Cỡ chữ</span>
                        <span>{preferences.readerFontSize} px</span>
                      </div>
                      <input
                        type="range"
                        min={13}
                        max={24}
                        value={preferences.readerFontSize}
                        onChange={(e) =>
                          updatePreferences({ readerFontSize: Number(e.target.value) })
                        }
                        className="w-full accent-blue-700"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                        <span>Giãn dòng</span>
                        <span>{preferences.readerLineHeight.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={1.35}
                        max={2.15}
                        step={0.05}
                        value={preferences.readerLineHeight}
                        onChange={(e) =>
                          updatePreferences({ readerLineHeight: Number(e.target.value) })
                        }
                        className="w-full accent-blue-700"
                      />
                    </div>
                  </>
                )}

                {/* Page Flip Animation Toggle */}
                <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 cursor-pointer">
                  <span className="text-xs font-semibold">Hiệu ứng lật trang 3D</span>
                  <input
                    type="checkbox"
                    checked={preferences.pageFlipAnimation}
                    onChange={(e) => updatePreferences({ pageFlipAnimation: e.target.checked })}
                    className="w-4 h-4 accent-blue-700"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
