import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Copy,
  Highlighter,
  Moon,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import type { Book, BookmarkItem, HighlightItem } from '../types/book';
import {
  addDailyReadingSeconds,
  getBookMetaKey,
  loadBookPageProgress,
  loadBookmarks,
  loadDailyReadingStats,
  loadHighlights,
  loadReaderFontSize,
  saveBookPageProgress,
  saveBookmarks,
  saveHighlights,
  saveReaderFontSize,
} from '../utils/storage';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface BookReaderProps {
  book: Book;
  isDark: boolean;
  onToggleTheme: () => void;
  onClose: () => void;
  onProgressStatus: (book: Book, status: 'reading' | 'done') => void;
  onRecordRecent: (book: Book, page: number, totalPages: number) => void;
}

interface PaginatedPage {
  chapterIdx: number;
  chapterTitle: string;
  paragraphs: string[];
  pdfPageNum?: number;
}

const HIGHLIGHT_COLORS: { id: HighlightItem['color']; label: string; bg: string }[] = [
  { id: 'amber', label: 'Vàng', bg: '#fde68a' },
  { id: 'sky', label: 'Xanh dương', bg: '#bae6fd' },
  { id: 'rose', label: 'Hồng', bg: '#fecdd3' },
  { id: 'mint', label: 'Xanh lá', bg: '#bbf7d0' },
];

function paginateChapters(book: Book, fontSize: number, isMobile: boolean): PaginatedPage[] {
  if (book.isPdf && book.pdfData && book.pageCount) {
    return Array.from({ length: book.pageCount }, (_, i) => ({
      chapterIdx: i,
      chapterTitle: `Trang ${i + 1}`,
      paragraphs: book.chapters[i]?.content || [],
      pdfPageNum: i + 1,
    }));
  }

  const charsPerPage = isMobile
    ? Math.max(480, Math.round(920 * (17 / fontSize)))
    : Math.max(600, Math.round(1150 * (17 / fontSize)));

  const pages: PaginatedPage[] = [];
  book.chapters.forEach((ch, chapterIdx) => {
    let bucket: string[] = [];
    let count = 0;

    for (const para of ch.content) {
      if (count + para.length > charsPerPage && bucket.length > 0) {
        pages.push({
          chapterIdx,
          chapterTitle: ch.title,
          paragraphs: bucket,
        });
        bucket = [para];
        count = para.length;
      } else {
        bucket.push(para);
        count += para.length;
      }
    }

    if (bucket.length > 0 || ch.content.length === 0) {
      pages.push({
        chapterIdx,
        chapterTitle: ch.title,
        paragraphs: bucket,
      });
    }
  });

  return pages.length
    ? pages
    : [{ chapterIdx: 0, chapterTitle: book.title, paragraphs: [book.synopsis] }];
}

function PdfCanvasPage({
  pdfDoc,
  pageNum,
}: {
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  pageNum: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendering, setRendering] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      if (!pdfDoc || !canvasRef.current) return;
      setRendering(true);
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;
        const canvas = canvasRef.current;
        const parentW = canvas.parentElement?.clientWidth || 420;
        const unscaled = page.getViewport({ scale: 1 });
        const scale = Math.min(2.2, Math.max(0.8, (parentW - 24) / unscaled.width));
        const viewport = page.getViewport({ scale });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      } finally {
        if (!cancelled) setRendering(false);
      }
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum]);

  return (
    <div className="relative flex flex-col items-center justify-center min-h-[260px]">
      {rendering && <span className="text-xs opacity-60 mb-2">Đang hiển thị trang PDF {pageNum}…</span>}
      <canvas ref={canvasRef} className="max-w-full h-auto rounded shadow-sm bg-white" />
    </div>
  );
}

export const BookReader: React.FC<BookReaderProps> = ({
  book,
  isDark,
  onToggleTheme,
  onClose,
  onProgressStatus,
  onRecordRecent,
}) => {
  const bookKey = getBookMetaKey(book);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const [fontSize, setFontSize] = useState<number>(() => loadReaderFontSize());
  const [pageIdx, setPageIdx] = useState<number>(() => loadBookPageProgress(bookKey));
  const [flipDir, setFlipDir] = useState<'next' | 'prev' | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'toc' | 'bm' | 'hl' | 'stats'>('toc');
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => loadBookmarks(bookKey));
  const [highlights, setHighlights] = useState<HighlightItem[]>(() => loadHighlights(bookKey));
  const [sessionSec, setSessionSec] = useState(0);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfTextMode, setPdfTextMode] = useState(false);
  const [selPopup, setSelPopup] = useState<{ text: string; x: number; y: number } | null>(null);
  const [lampActive, setLampActive] = useState(false);

  const spreadRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Load PDF document if personal PDF
  useEffect(() => {
    if (!book.isPdf || !book.pdfData) {
      setPdfDoc(null);
      return;
    }
    let destroyed = false;
    const copy = book.pdfData.slice(0);
    const task = pdfjsLib.getDocument({ data: new Uint8Array(copy) });
    task.promise
      .then((doc) => {
        if (!destroyed) setPdfDoc(doc);
      })
      .catch(() => {
        if (!destroyed) setPdfDoc(null);
      });
    return () => {
      destroyed = true;
      void task.destroy();
    };
  }, [book]);

  const pages = useMemo(() => paginateChapters(book, fontSize, isMobile), [book, fontSize, isMobile]);
  const step = isMobile ? 1 : 2;
  const maxIdx = Math.max(0, pages.length - (isMobile ? 1 : pages.length % 2 === 0 ? 2 : 1));
  const safePageIdx = Math.min(pageIdx, maxIdx);

  // Save page progress & status
  useEffect(() => {
    const aligned = isMobile ? safePageIdx : safePageIdx - (safePageIdx % 2);
    saveBookPageProgress(bookKey, aligned);
    onRecordRecent(book, aligned + 1, pages.length);

    if (aligned + step >= pages.length) {
      onProgressStatus(book, 'done');
    } else if (aligned > 0) {
      onProgressStatus(book, 'reading');
    }
  }, [alignedIndexKey(safePageIdx, isMobile), bookKey, pages.length]);

  function alignedIndexKey(idx: number, mob: boolean) {
    return mob ? idx : idx - (idx % 2);
  }

  // Session reading timer + daily stats
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setSessionSec((s) => s + 1);
      addDailyReadingSeconds(1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const goPage = useCallback(
    (delta: number) => {
      setSelPopup(null);
      setPageIdx((prev) => {
        const base = isMobile ? prev : prev - (prev % 2);
        const next = Math.max(0, Math.min(maxIdx, base + delta * step));
        if (next !== prev) {
          setFlipDir(delta > 0 ? 'next' : 'prev');
          window.setTimeout(() => setFlipDir(null), 350);
        }
        return next;
      });
    },
    [isMobile, maxIdx, step]
  );

  const jumpToPage = (target: number) => {
    const aligned = isMobile ? target : target - (target % 2);
    setPageIdx(Math.max(0, Math.min(maxIdx, aligned)));
    setDrawerOpen(false);
  };

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (drawerOpen) setDrawerOpen(false);
        else onClose();
      } else if (e.key === 'ArrowRight') {
        goPage(1);
      } else if (e.key === 'ArrowLeft') {
        goPage(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, goPage, onClose]);

  const currentIdx = isMobile ? safePageIdx : safePageIdx - (safePageIdx % 2);
  const leftPage = pages[currentIdx];
  const rightPage = !isMobile ? pages[currentIdx + 1] : undefined;
  const pct = Math.min(100, Math.round(((currentIdx + (rightPage ? 2 : 1)) / pages.length) * 100));

  const isBookmarked = bookmarks.some(
    (b) => b.page === currentIdx + 1 || (rightPage && b.page === currentIdx + 2)
  );

  const toggleBookmark = () => {
    const targetPage = currentIdx + 1;
    let next: BookmarkItem[];
    if (isBookmarked) {
      next = bookmarks.filter((b) => b.page !== currentIdx + 1 && b.page !== currentIdx + 2);
    } else {
      next = [
        {
          page: targetPage,
          chapterIdx: leftPage?.chapterIdx || 0,
          note: leftPage?.chapterTitle || `Trang ${targetPage}`,
          createdAt: Date.now(),
        },
        ...bookmarks,
      ];
    }
    setBookmarks(next);
    saveBookmarks(bookKey, next);
  };

  const handleTextSelection = () => {
    const sel = window.getSelection();
    const text = sel?.toString().trim();
    if (!text || text.length < 4 || !sel?.rangeCount) {
      setSelPopup(null);
      return;
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setSelPopup({
      text: text.slice(0, 260),
      x: Math.min(window.innerWidth - 220, Math.max(16, rect.left + rect.width / 2 - 105)),
      y: Math.max(64, rect.top - 48),
    });
  };

  const addHighlight = (color: HighlightItem['color']) => {
    if (!selPopup) return;
    const item: HighlightItem = {
      id: `hl-${Date.now()}`,
      page: currentIdx + 1,
      chapterIdx: leftPage?.chapterIdx || 0,
      text: selPopup.text,
      color,
      createdAt: Date.now(),
    };
    const next = [item, ...highlights];
    setHighlights(next);
    saveHighlights(bookKey, next);
    setSelPopup(null);
    window.getSelection()?.removeAllRanges();
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const dailyStats = drawerOpen && drawerTab === 'stats' ? loadDailyReadingStats() : null;

  const handleMouseMoveLamp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDark) return;
    setLampActive(true);
    document.documentElement.style.setProperty('--lamp-x', `${e.clientX}px`);
    document.documentElement.style.setProperty('--lamp-y', `${e.clientY}px`);
  };

  const renderPageContent = (pg: PaginatedPage, pageNum: number, side: 'l' | 'r') => (
    <div
      className={`pg ${side} ${lampActive ? 'lamp-active' : ''} ${
        flipDir === 'next' && side === 'r' ? 'flip-anim-next' : ''
      } ${flipDir === 'prev' && side === 'l' ? 'flip-anim-prev' : ''}`}
      style={{ fontSize: `${fontSize}px` }}
      onMouseUp={handleTextSelection}
      onTouchEnd={handleTextSelection}
    >
      <div className="pg-head">
        <span className="truncate max-w-[65%]">{book.title}</span>
        <span className="truncate max-w-[32%]">{pg.chapterTitle}</span>
      </div>

      {pg.pdfPageNum && pdfDoc && !pdfTextMode ? (
        <PdfCanvasPage pdfDoc={pdfDoc} pageNum={pg.pdfPageNum} />
      ) : (
        <div className="space-y-4">
          {pageNum === 1 && (
            <h3 className="font-serif text-xl font-semibold mb-2 text-center">{book.title}</h3>
          )}
          {pg.paragraphs.map((para, i) => (
            <p key={i} className="text-justify leading-relaxed">
              {para}
            </p>
          ))}
        </div>
      )}

      <div className="pg-foot">Trang {pageNum} / {pages.length}</div>
    </div>
  );

  return (
    <div
      className="rdr on"
      id="rdr"
      role="dialog"
      aria-modal="true"
      aria-label={`Đọc sách ${book.title}`}
      onMouseMove={handleMouseMoveLamp}
      onMouseLeave={() => setLampActive(false)}
      onTouchStart={(e) => {
        touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        if (!touchStartRef.current) return;
        const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
        const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
        touchStartRef.current = null;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx < 0) goPage(1);
          else goPage(-1);
        }
      }}
    >
      {/* Top Progress Bar */}
      <div id="rdprog">
        <i style={{ width: `${pct}%` }} />
      </div>

      {/* Close Button */}
      <button id="rdx" className="box lbl rounded-md" type="button" onClick={onClose}>
        ← Thoát đọc
      </button>

      {/* Main Spread */}
      <div className="rdr-stage">
        <button
          type="button"
          className="rnv"
          aria-label="Trang trước"
          disabled={currentIdx <= 0}
          onClick={() => goPage(-1)}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div ref={spreadRef} className={`bk-spread ${isMobile ? 'one' : 'two'}`}>
          {leftPage && renderPageContent(leftPage, currentIdx + 1, 'l')}
          {!isMobile && rightPage && renderPageContent(rightPage, currentIdx + 2, 'r')}
          {!isMobile && !rightPage && (
            <div className="pg r flex items-center justify-center opacity-50 italic text-sm">
              Hết sách — Cảm ơn bạn đã đọc cùng Khoaverse.
            </div>
          )}
        </div>

        <button
          type="button"
          className="rnv"
          aria-label="Trang sau"
          disabled={currentIdx + step >= pages.length}
          onClick={() => goPage(1)}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Text selection highlight popup */}
      {selPopup && (
        <div
          style={{ left: selPopup.x, top: selPopup.y }}
          className="fixed z-[140] flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-900 text-white shadow-xl border border-white/15"
        >
          <Highlighter className="w-3.5 h-3.5 opacity-80" />
          {HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              title={`Đánh dấu màu ${c.label}`}
              onClick={() => addHighlight(c.id)}
              className="w-5 h-5 rounded-full border border-white/40"
              style={{ backgroundColor: c.bg }}
            />
          ))}
          <button
            type="button"
            title="Sao chép đoạn văn"
            onClick={() => {
              void navigator.clipboard?.writeText(selPopup.text);
              setSelPopup(null);
            }}
            className="px-2 py-0.5 text-xs hover:bg-white/15 rounded-full inline-flex items-center gap-1"
          >
            <Copy className="w-3 h-3" />
            <span>Chép</span>
          </button>
        </div>
      )}

      {/* Bottom Floating Toolbar */}
      <div className="rdtools" role="toolbar" aria-label="Công cụ đọc sách">
        <button type="button" onClick={() => goPage(-1)} disabled={currentIdx <= 0} aria-label="Trang trước">
          ‹
        </button>
        <span className="px-2 text-[11px] font-semibold tabular-nums whitespace-nowrap">
          {currentIdx + 1}/{pages.length} · {pct}%
        </span>
        <button
          type="button"
          onClick={() => goPage(1)}
          disabled={currentIdx + step >= pages.length}
          aria-label="Trang sau"
        >
          ›
        </button>

        <span className="rd-split" />

        <button
          type="button"
          onClick={() => {
            const next = Math.max(13, fontSize - 1);
            setFontSize(next);
            saveReaderFontSize(next);
          }}
          aria-label="Giảm cỡ chữ"
        >
          A-
        </button>
        <button
          type="button"
          onClick={() => {
            const next = Math.min(24, fontSize + 1);
            setFontSize(next);
            saveReaderFontSize(next);
          }}
          aria-label="Tăng cỡ chữ"
        >
          A+
        </button>

        {book.isPdf && (
          <>
            <span className="rd-split" />
            <button
              type="button"
              onClick={() => setPdfTextMode((v) => !v)}
              className={pdfTextMode ? 'bg-black/10 dark:bg-white/15' : ''}
            >
              {pdfTextMode ? 'Xem PDF gốc' : 'Chế độ chữ'}
            </button>
          </>
        )}

        <span className="rd-split" />

        <button
          type="button"
          id="rdtheme"
          onClick={onToggleTheme}
          aria-label="Đổi nền đọc sáng/tối"
          title="Chế độ sáng / đèn đọc ban đêm"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={toggleBookmark}
          aria-label="Đánh dấu trang"
          title="Đánh dấu trang này"
          className={isBookmarked ? 'text-[#bd3f45]' : ''}
        >
          <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>

        <button
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          aria-label="Mục lục & ghi chú"
          title="Mục lục, dấu trang, highlight & tiến độ"
        >
          <BookMarked className="w-4 h-4" />
        </button>

        <span className="rd-split" />

        <span className="text-[11px] font-semibold tabular-nums px-1.5 opacity-75">
          ⏱ {formatTimer(sessionSec)}
        </span>
      </div>

      {/* Tabbed Drawer: Mục lục / Dấu trang / Highlight / Tiến độ */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[130] bg-black/40 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="w-full md:max-w-md max-h-[82dvh] bg-[#faf8f2] dark:bg-[#242934] text-slate-900 dark:text-slate-100 rounded-t-3xl md:rounded-2xl shadow-2xl border border-black/10 dark:border-white/15 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-black/10 dark:border-white/10">
              <strong className="font-serif text-lg truncate">{book.title}</strong>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-8 h-8 rounded-full grid place-items-center hover:bg-black/10 dark:hover:bg-white/10"
                aria-label="Đóng bảng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex border-b border-black/10 dark:border-white/10 text-xs font-semibold">
              {[
                { id: 'toc' as const, label: 'Mục lục' },
                { id: 'bm' as const, label: `Dấu trang (${bookmarks.length})` },
                { id: 'hl' as const, label: `Highlight (${highlights.length})` },
                { id: 'stats' as const, label: 'Tiến độ' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDrawerTab(t.id)}
                  className={`flex-1 py-2.5 border-b-2 transition-colors ${
                    drawerTab === t.id
                      ? 'border-[#1F3FB0] text-[#1F3FB0] dark:border-[#9eb4ff] dark:text-[#9eb4ff]'
                      : 'border-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-sm">
              {drawerTab === 'toc' &&
                book.chapters.map((ch, cIdx) => {
                  const targetPage = pages.findIndex((p) => p.chapterIdx === cIdx);
                  return (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={() => jumpToPage(Math.max(0, targetPage))}
                      className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-between gap-2"
                    >
                      <span className="font-medium truncate">{ch.title}</span>
                      <span className="text-xs opacity-60 tabular-nums shrink-0">
                        Tr. {Math.max(1, targetPage + 1)}
                      </span>
                    </button>
                  );
                })}

              {drawerTab === 'bm' &&
                (bookmarks.length === 0 ? (
                  <p className="text-center opacity-60 py-6 text-xs">
                    Chưa có dấu trang nào. Nhấn biểu tượng 🔖 trên thanh công cụ để đánh dấu.
                  </p>
                ) : (
                  bookmarks.map((b) => (
                    <div
                      key={b.page}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-black/5 dark:bg-white/5"
                    >
                      <button
                        type="button"
                        onClick={() => jumpToPage(b.page - 1)}
                        className="text-left flex-1 min-w-0"
                      >
                        <div className="font-semibold text-xs">Trang {b.page}</div>
                        <div className="text-xs opacity-70 truncate">{b.note}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = bookmarks.filter((x) => x.page !== b.page);
                          setBookmarks(next);
                          saveBookmarks(bookKey, next);
                        }}
                        className="p-1.5 opacity-60 hover:opacity-100"
                        aria-label="Xóa dấu trang"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                ))}

              {drawerTab === 'hl' &&
                (highlights.length === 0 ? (
                  <p className="text-center opacity-60 py-6 text-xs">
                    Bôi đen một đoạn văn bản trên trang sách để tô sáng hoặc sao chép.
                  </p>
                ) : (
                  highlights.map((h) => {
                    const swatch = HIGHLIGHT_COLORS.find((c) => c.id === h.color)?.bg || '#fde68a';
                    return (
                      <div
                        key={h.id}
                        className="p-3 rounded-xl bg-black/5 dark:bg-white/5 flex items-start gap-2.5"
                      >
                        <span
                          className="w-3 h-3 rounded-full mt-1 shrink-0"
                          style={{ backgroundColor: swatch }}
                        />
                        <button
                          type="button"
                          onClick={() => jumpToPage(h.page - 1)}
                          className="text-left flex-1 min-w-0"
                        >
                          <div className="text-xs font-semibold opacity-70">Trang {h.page}</div>
                          <p className="text-xs italic mt-0.5 line-clamp-3">“{h.text}”</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = highlights.filter((x) => x.id !== h.id);
                            setHighlights(next);
                            saveHighlights(bookKey, next);
                          }}
                          className="p-1 opacity-60 hover:opacity-100"
                          aria-label="Xóa highlight"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                ))}

              {drawerTab === 'stats' && dailyStats && (
                <div className="space-y-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-3xl font-serif font-semibold tabular-nums">{pct}%</span>
                    <span className="text-xs opacity-70 tabular-nums">
                      Trang {currentIdx + 1} / {pages.length}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div className="h-full bg-[#1F3FB0] dark:bg-[#9eb4ff]" style={{ width: `${pct}%` }} />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5">
                      <div className="opacity-65">Hôm nay</div>
                      <div className="font-semibold text-base mt-0.5 tabular-nums">
                        {Math.max(1, Math.round(dailyStats.todaySec / 60))} phút
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5">
                      <div className="opacity-65">Chuỗi đọc liên tục</div>
                      <div className="font-semibold text-base mt-0.5 tabular-nums">
                        {dailyStats.streakDays} ngày
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold opacity-75 mb-2">7 ngày gần đây</div>
                    <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2">
                      {(() => {
                        const max = Math.max(60, ...dailyStats.week.map((d) => d.sec));
                        return dailyStats.week.map((d, idx) => (
                          <div key={idx} className="flex flex-col items-center gap-1 h-full justify-end">
                            <div
                              className="w-full max-w-[20px] rounded-t bg-[#1F3FB0]/80 dark:bg-[#9eb4ff]/80"
                              style={{ height: `${Math.max(6, Math.round((d.sec / max) * 48))}px` }}
                              title={`${Math.round(d.sec / 60)} phút`}
                            />
                            <span className="text-[10px] opacity-65">{d.label}</span>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
