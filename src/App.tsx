import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATALOG_BOOKS, TAB_GROUPS } from './data/books';
import type {
  Book,
  BookGroupId,
  BookUserMeta,
  RecentBookEntry,
  ShelfFilterState,
} from './types/book';
import {
  deletePersonalBookRecord,
  getBookMetaKey,
  loadAllBookMeta,
  loadLiteMode,
  loadPersonalBooks,
  loadRecentBooks,
  loadThemeDark,
  recordRecentBook,
  saveBookMeta,
  saveLiteMode,
  saveThemeDark,
} from './utils/storage';
import { Shelf3D } from './components/Shelf3D';
import { BookDetailModal } from './components/BookDetailModal';
import { BookReader } from './components/BookReader';
import { PersonalLibrarySheet } from './components/PersonalLibrarySheet';
import { BottomDock } from './components/BottomDock';
import { KhoaKhoaBubble } from './components/KhoaKhoaBubble';
import { AudiobookModal } from './components/AudiobookModal';
import { DonateModal } from './components/DonateModal';

export default function App() {
  const [personalBooks, setPersonalBooks] = useState<Book[]>([]);
  const [activeGroup, setActiveGroup] = useState<BookGroupId>(0);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  const [isDark, setIsDark] = useState<boolean>(() => loadThemeDark());
  const [isLite, setIsLite] = useState<boolean>(() => loadLiteMode());

  const [metaMap, setMetaMap] = useState<Record<string, BookUserMeta>>(() => loadAllBookMeta());
  const [recentBooks, setRecentBooks] = useState<RecentBookEntry[]>(() => loadRecentBooks());
  const [filterState, setFilterState] = useState<ShelfFilterState>({
    status: 'all',
    minRating: 0,
    author: '',
    query: '',
  });

  // Modals / Overlays
  const [detailBook, setDetailBook] = useState<Book | null>(null);
  const [readingBook, setReadingBook] = useState<Book | null>(null);
  const [addPdfOpen, setAddPdfOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const [audiobookOpen, setAudiobookOpen] = useState(false);
  const [audiobookTarget, setAudiobookTarget] = useState<Book | null>(null);

  // Tab indicator ref
  const tabsRef = useRef<HTMLDivElement>(null);
  const tabBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indStyle, setIndStyle] = useState<{ width: number; left: number }>({ width: 0, left: 0 });

  // Sync theme & lite classes on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('theme-dark', isDark);
    saveThemeDark(isDark);
  }, [isDark]);

  useEffect(() => {
    document.documentElement.classList.toggle('lite', isLite);
    saveLiteMode(isLite);
  }, [isLite]);

  // Load personal PDF/TXT books from IndexedDB
  useEffect(() => {
    void loadPersonalBooks().then((loaded) => setPersonalBooks(loaded));
  }, []);

  const allBooks = useMemo(() => [...CATALOG_BOOKS, ...personalBooks], [personalBooks]);

  const displayedBooks = useMemo(() => {
    if (activeGroup === 0) return allBooks;
    if (activeGroup === 5) return personalBooks;
    return allBooks.filter((b) => b.group === activeGroup);
  }, [activeGroup, allBooks, personalBooks]);

  // Keep activeIndex in bounds when switching tabs
  useEffect(() => {
    if (activeIndex >= displayedBooks.length) {
      setActiveIndex(0);
    }
  }, [displayedBooks.length, activeIndex]);

  // Measure sliding tab indicator
  const updateTabIndicator = useCallback(() => {
    const idx = TAB_GROUPS.findIndex((t) => t.id === activeGroup);
    const btn = tabBtnRefs.current[idx];
    const container = tabsRef.current;
    if (!btn || !container) return;
    setIndStyle({
      width: btn.offsetWidth,
      left: btn.offsetLeft,
    });
  }, [activeGroup]);

  useEffect(() => {
    updateTabIndicator();
    window.addEventListener('resize', updateTabIndicator);
    return () => window.removeEventListener('resize', updateTabIndicator);
  }, [updateTabIndicator]);

  // Keyboard navigation on shelf
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (detailBook || readingBook || addPdfOpen || donateOpen || audiobookOpen) return;
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }
      if (displayedBooks.length === 0) return;
      if (e.key === 'ArrowLeft') {
        setActiveIndex((i) => (i - 1 + displayedBooks.length) % displayedBooks.length);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((i) => (i + 1) % displayedBooks.length);
      } else if (e.key === 'Enter') {
        const cur = displayedBooks[activeIndex];
        if (cur) setDetailBook(cur);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, addPdfOpen, audiobookOpen, detailBook, displayedBooks, donateOpen, readingBook]);

  const activeBook = displayedBooks[activeIndex] || displayedBooks[0] || null;

  const handleUpdateMeta = (book: Book, patch: Partial<BookUserMeta>) => {
    const key = getBookMetaKey(book);
    setMetaMap(saveBookMeta(key, patch));
  };

  const handleProgressStatus = useCallback((book: Book, status: 'reading' | 'done') => {
    const key = getBookMetaKey(book);
    setMetaMap((prev) => {
      const existing = prev[key]?.status || 'none';
      if (existing === 'done' && status === 'reading') return prev;
      if (existing === status) return prev;
      return saveBookMeta(key, { status });
    });
  }, []);

  const handleRecordRecent = useCallback((book: Book, page: number, totalPages: number) => {
    const updated = recordRecentBook({
      bookId: book.bookId,
      personalId: book.personalId,
      title: book.title,
      author: book.author,
      page,
      totalPages,
      updatedAt: Date.now(),
    });
    setRecentBooks(updated);
  }, []);

  const handleJumpToBook = (target: Book) => {
    if (activeGroup !== 0 && target.group !== activeGroup) {
      setActiveGroup(0);
      const idx = allBooks.findIndex(
        (b) => b.bookId === target.bookId && b.personalId === target.personalId
      );
      setActiveIndex(Math.max(0, idx));
    } else {
      const idx = displayedBooks.findIndex(
        (b) => b.bookId === target.bookId && b.personalId === target.personalId
      );
      setActiveIndex(Math.max(0, idx));
    }
  };

  const hasFilterActive =
    filterState.status !== 'all' || filterState.minRating > 0 || Boolean(filterState.author);

  const isBookDimmed = useCallback(
    (b: Book) => {
      if (!hasFilterActive) return false;
      const m = metaMap[getBookMetaKey(b)];
      const st = m?.status || 'none';
      const rating = m?.rating || 0;
      if (filterState.status === 'unread' && st !== 'none') return true;
      if (
        filterState.status !== 'all' &&
        filterState.status !== 'unread' &&
        st !== filterState.status
      ) {
        return true;
      }
      if (filterState.minRating > 0 && rating < filterState.minRating) return true;
      if (filterState.author && b.author !== filterState.author) return true;
      return false;
    },
    [filterState, hasFilterActive, metaMap]
  );

  const handleDeletePersonalBook = async (book: Book) => {
    if (!book.personalId) return;
    await deletePersonalBookRecord(book.personalId);
    setPersonalBooks((prev) => prev.filter((p) => p.personalId !== book.personalId));
    setDetailBook(null);
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Top Bar */}
      <header className="bar">
        <button
          type="button"
          className="box lbl"
          id="donBtn"
          aria-haspopup="dialog"
          aria-label="Ủng hộ web phát triển"
          onClick={() => setDonateOpen(true)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <defs>
              <linearGradient id="donG" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ff3b5c" />
                <stop offset=".25" stopColor="#ff8a1f" />
                <stop offset=".5" stopColor="#31d56b" />
                <stop offset=".75" stopColor="#19c6e6" />
                <stop offset="1" stopColor="#b04cff" />
              </linearGradient>
            </defs>
            <path
              fill="url(#donG)"
              d="M12 21s-7.5-4.6-9.6-9.2C.9 8.5 2.7 5 6.1 5c2 0 3.5 1.1 4.4 2.6h3C14.4 6.1 15.9 5 17.9 5c3.4 0 5.2 3.5 3.7 6.8C19.5 16.4 12 21 12 21z"
            />
          </svg>
          <span>
            Ủng hộ web<span className="more"> phát triển</span>
          </span>
        </button>

        <div className="logo">
          <span className="kv-brand-lockup">
            <svg
              viewBox="0 0 28 24"
              className="w-6 h-5 text-[#1F3FB0] dark:text-[#9eb4ff] shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="M2 5.5C2 4.4 2.9 3.5 4 3.5h6.5c1.9 0 3.5 1.2 3.5 3v14c0-1.4-1.4-2.5-3.2-2.5H4c-1.1 0-2-.9-2-2V5.5z" />
              <path d="M26 5.5c0-1.1-.9-2-2-2h-6.5c-1.9 0-3.5 1.2-3.5 3v14c0-1.4 1.4-2.5 3.2-2.5H24c1.1 0 2-.9 2-2V5.5z" />
            </svg>
            <span className="kv-brand-text">
              <b>Khoaverse</b>
              <i>SINCE 2026</i>
            </span>
          </span>
        </div>

        <button
          type="button"
          id="audioPreorder"
          className="box lbl"
          onClick={() => {
            setAudiobookTarget(activeBook);
            setAudiobookOpen(true);
          }}
        >
          <span aria-hidden="true">🎧</span>
          <span>PRE-ORDER tài khoản sách nói</span>
        </button>
      </header>

      {/* Category Tabs + Add PDF */}
      <div className="tabs-wrap">
        <nav className="tabs" id="tabs" ref={tabsRef} aria-label="Nhóm sách">
          <span
            className="ind"
            style={{
              width: indStyle.width,
              transform: `translateX(${indStyle.left}px)`,
            }}
          />
          {TAB_GROUPS.map((tab, idx) => (
            <button
              key={tab.id}
              type="button"
              ref={(el) => {
                tabBtnRefs.current[idx] = el;
              }}
              className={`lbl ${activeGroup === tab.id ? 'on' : ''}`}
              onClick={() => {
                setActiveGroup(tab.id);
                setActiveIndex(0);
              }}
            >
              {tab.label}
              {tab.id === 5 && personalBooks.length > 0 ? ` (${personalBooks.length})` : ''}
            </button>
          ))}
        </nav>

        <button
          type="button"
          className="box lbl pb-add-btn"
          id="pbAdd"
          onClick={() => setAddPdfOpen(true)}
        >
          ＋ Thêm sách PDF
        </button>
      </div>

      {/* 3D Interactive Bookshelf */}
      <Shelf3D
        books={displayedBooks}
        activeBookIndex={activeIndex}
        onActiveChange={setActiveIndex}
        onOpenDetail={(b) => setDetailBook(b)}
        metaMap={metaMap}
        isLite={isLite}
        hasFilterDim={isBookDimmed}
      />

      {/* Active Book Caption */}
      {activeBook && (
        <div className="cap" id="cap" aria-live="polite">
          <div className="c1 truncate max-w-full">{activeBook.title}</div>
          <div className="lbl c2">{activeBook.sub}</div>
          <div className="c3">
            {activeBook.author} · {activeBook.genre} · {activeBook.year || '2026'}
          </div>
        </div>
      )}

      {/* Prev / Next Navigation Arrows */}
      {displayedBooks.length > 1 && (
        <>
          <button
            type="button"
            className="ar"
            id="pv"
            style={{ left: 16 }}
            aria-label="Sách trước"
            onClick={() =>
              setActiveIndex((i) => (i - 1 + displayedBooks.length) % displayedBooks.length)
            }
          >
            <svg viewBox="0 0 18 10">
              <path d="M5 1L1 5L5 9M1 5H17" />
            </svg>
          </button>

          <button
            type="button"
            className="ar"
            id="nx"
            style={{ right: 16 }}
            aria-label="Sách tiếp theo"
            onClick={() => setActiveIndex((i) => (i + 1) % displayedBooks.length)}
          >
            <svg viewBox="0 0 18 10">
              <path d="M13 1L17 5L13 9M17 5H1" />
            </svg>
          </button>
        </>
      )}

      <footer className="foot lbl">
        <span>Khoaverse · Kệ sách 3D · Điện thoại &amp; PC</span>
      </footer>

      <div className="grain" aria-hidden="true" />

      {/* Bottom Floating Dock */}
      <BottomDock
        allBooks={allBooks}
        metaMap={metaMap}
        recentBooks={recentBooks}
        filterState={filterState}
        onFilterChange={setFilterState}
        onJumpToBook={handleJumpToBook}
        onOpenBookDetail={(b) => {
          handleJumpToBook(b);
          setDetailBook(b);
        }}
        onOpenAudiobook={() => {
          setAudiobookTarget(activeBook);
          setAudiobookOpen(true);
        }}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
        isLite={isLite}
        onToggleLite={() => setIsLite((v) => !v)}
      />

      {/* KhoaKhoa Mood Picker Bubble */}
      <KhoaKhoaBubble
        books={allBooks}
        onOpenBook={(b) => {
          handleJumpToBook(b);
          setDetailBook(b);
        }}
      />

      {/* Book Detail View */}
      <BookDetailModal
        book={detailBook}
        meta={detailBook ? metaMap[getBookMetaKey(detailBook)] : undefined}
        onClose={() => setDetailBook(null)}
        onStartReading={(b) => {
          setDetailBook(null);
          setReadingBook(b);
        }}
        onListenAudiobook={(b) => {
          setAudiobookTarget(b);
          setAudiobookOpen(true);
        }}
        onUpdateMeta={handleUpdateMeta}
        onDeletePersonalBook={handleDeletePersonalBook}
      />

      {/* 3D Flip Book Reader */}
      {readingBook && (
        <BookReader
          book={readingBook}
          isDark={isDark}
          onToggleTheme={() => setIsDark((v) => !v)}
          onClose={() => setReadingBook(null)}
          onProgressStatus={handleProgressStatus}
          onRecordRecent={handleRecordRecent}
        />
      )}

      {/* Personal PDF Upload Sheet */}
      <PersonalLibrarySheet
        open={addPdfOpen}
        onClose={() => setAddPdfOpen(false)}
        onBookAdded={(newBook) => {
          setPersonalBooks((prev) => [newBook, ...prev]);
          setActiveGroup(5);
          setActiveIndex(0);
        }}
      />

      {/* Audiobook Player Modal */}
      <AudiobookModal
        open={audiobookOpen}
        books={allBooks}
        initialBook={audiobookTarget}
        onClose={() => setAudiobookOpen(false)}
      />

      {/* Liquid Glass Donate QR Modal */}
      <DonateModal open={donateOpen} onClose={() => setDonateOpen(false)} />
    </div>
  );
}
