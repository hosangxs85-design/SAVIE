import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { useViewportMode } from './hooks/useViewportMode';
import {
  isBookActivelyReading,
  matchesBookQuery,
  pickRandomBook,
  resolveEffectiveDisplayMode,
} from './lib/bookHelpers';
import { fetchPublicCatalogBooks } from './services/bookService';
import {
  deletePersonalBook,
  fetchCloudPersonalBooks,
  loadLocalPersonalBooks,
} from './services/personalBookService';
import {
  fetchCloudProgressMap,
  loadLocalProgressMap,
  syncReadingProgress,
} from './services/progressService';
import type {
  ReadingStatus,
  SavieAccountTab,
  SavieBook,
  SavieReadingProgress,
  SavieRouteView,
} from './types/savie';
import { AppErrorBoundary } from './components/common/AppErrorBoundary';
import { NotFoundView } from './components/common/NotFoundView';
import { SavieHeader } from './components/layout/SavieHeader';
import { SavieHomeView } from './components/home/SavieHomeView';
import { Library2DView } from './components/library/Library2DView';
import { ReadingListView } from './components/library/ReadingListView';
import { LibraryShelf3D, type CategoryFilterId } from './components/shelf/LibraryShelf3D';
import { Showcase3DView } from './components/shelf/Showcase3DView';
import { BookDetailStudio } from './components/detail/BookDetailStudio';
import { SavieReader3D } from './components/reader/SavieReader3D';
import { AccountView } from './components/profile/AccountView';
import { LibraryAdminView } from './components/admin/LibraryAdminView';
import { AuthView } from './components/auth/AuthView';
import { PersonalBookUploadModal } from './components/upload/PersonalBookUploadModal';

function resolveInitialRoute(): SavieRouteView {
  if (typeof window === 'undefined') return 'home';
  const pathname = window.location.pathname;
  if (pathname !== '/' && pathname !== '/index.html') {
    return 'not-found';
  }
  const qView = new URLSearchParams(window.location.search).get('view');
  if (!qView || qView === 'home') return 'home';
  if (
    qView === 'library' ||
    qView === 'reading' ||
    qView === 'account' ||
    qView === 'admin' ||
    qView === 'auth'
  ) {
    return qView;
  }
  return 'not-found';
}

function SavieShell() {
  const { user, recoveryMode, emailVerifiedNotice, callbackError, clearNotices } = useAuth();
  const { preferences } = usePreferences();
  const { showToast } = useToast();
  const { isMobile } = useViewportMode();

  const [activeView, setActiveView] = useState<SavieRouteView>(() => resolveInitialRoute());
  const [accountTab, setAccountTab] = useState<SavieAccountTab>('profile');
  const [publicBooks, setPublicBooks] = useState<SavieBook[]>([]);
  const [personalBooks, setPersonalBooks] = useState<SavieBook[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, SavieReadingProgress>>(() =>
    loadLocalProgressMap(null)
  );

  const [activeCategory, setActiveCategory] = useState<CategoryFilterId>(0);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [selectedLibraryBookKey, setSelectedLibraryBookKey] = useState<string | null>(null);
  const [detailBook, setDetailBook] = useState<SavieBook | null>(null);
  const [readingBook, setReadingBook] = useState<SavieBook | null>(null);
  const [readerReturnView, setReaderReturnView] = useState<SavieRouteView>('library');
  const [uploadOpen, setUploadOpen] = useState(false);

  const previousUserIdRef = useRef<string | null | undefined>(undefined);

  // Resolve current display mode honoring PC vs Mobile (PE) rules & never changing while reading
  const resolvedDisplayMode = useMemo(
    () => resolveEffectiveDisplayMode(preferences, isMobile),
    [isMobile, preferences]
  );

  useEffect(() => {
    if (recoveryMode || callbackError || emailVerifiedNotice) {
      setActiveView('auth');
    }
  }, [callbackError, emailVerifiedNotice, recoveryMode]);

  useEffect(() => {
    let active = true;
    void fetchPublicCatalogBooks().then(({ books }) => {
      if (active) setPublicBooks(books);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const currentUserId = user?.id ?? null;

    if (
      previousUserIdRef.current !== undefined &&
      previousUserIdRef.current !== currentUserId
    ) {
      setPersonalBooks([]);
      setSelectedLibraryBookKey(null);
      if (detailBook?.origin === 'personal_private') setDetailBook(null);
      if (readingBook?.origin === 'personal_private') setReadingBook(null);
    }
    previousUserIdRef.current = currentUserId;

    const loadUserData = async () => {
      const localPersonal = await loadLocalPersonalBooks(currentUserId);
      let cloudPersonal: SavieBook[] = [];
      if (currentUserId) {
        try {
          cloudPersonal = await fetchCloudPersonalBooks(currentUserId);
        } catch (err) {
          if (active) {
            showToast(
              err instanceof Error ? err.message : 'Không thể tải sách cá nhân từ đám mây.',
              'error'
            );
          }
        }
        const mergedProgress = await fetchCloudProgressMap(currentUserId);
        if (active) setProgressMap(mergedProgress);
      } else if (active) {
        setProgressMap(loadLocalProgressMap(null));
      }

      if (active) {
        setPersonalBooks([...cloudPersonal, ...localPersonal]);
      }
    };

    void loadUserData();
    return () => {
      active = false;
    };
  }, [detailBook?.origin, readingBook?.origin, showToast, user?.id]);

  const allBooks = useMemo(
    () => [...publicBooks, ...personalBooks],
    [personalBooks, publicBooks]
  );

  const readingCount = useMemo(
    () => allBooks.filter((b) => isBookActivelyReading(progressMap[b.bookKey])).length,
    [allBooks, progressMap]
  );

  const handleOpenDetail = useCallback((book: SavieBook) => {
    setSelectedLibraryBookKey(book.bookKey);
    setDetailBook(book);
    setActiveView('detail');
  }, []);

  const handleStartReading = useCallback(
    (book: SavieBook, returnTo?: SavieRouteView) => {
      if (!book.canRead) {
        showToast('Cuốn sách này hiện không có quyền đọc.', 'error');
        return;
      }
      setReaderReturnView(returnTo || activeView);
      setReadingBook(book);
      setActiveView('reader');
    },
    [activeView, showToast]
  );

  const handleEnterShelf = useCallback(
    (opts?: { category?: CategoryFilterId; query?: string; selectedKey?: string | null }) => {
      if (opts?.category !== undefined) {
        setActiveCategory(opts.category);
      }
      if (opts?.query !== undefined) {
        setGlobalSearchQuery(opts.query);
      }
      setSelectedLibraryBookKey(opts?.selectedKey ?? null);
      setActiveView('library');
    },
    []
  );

  const handlePickRandomBook = useCallback(() => {
    const pool =
      globalSearchQuery.trim().length > 0
        ? allBooks.filter((b) => matchesBookQuery(b, globalSearchQuery))
        : allBooks;
    const picked = pickRandomBook(
      pool.length > 0 ? pool : allBooks,
      selectedLibraryBookKey || detailBook?.bookKey
    );
    if (!picked) {
      showToast('Hiện chưa có sách trong thư viện để chọn ngẫu nhiên.', 'info');
      return;
    }

    if (resolvedDisplayMode === '2d') {
      setDetailBook(picked);
      setSelectedLibraryBookKey(picked.bookKey);
      setActiveView('detail');
    } else {
      setActiveCategory(0);
      setSelectedLibraryBookKey(picked.bookKey);
      setActiveView('library');
    }
    showToast(`Gợi ý ngẫu nhiên: ${picked.title}`, 'info');
  }, [
    allBooks,
    detailBook?.bookKey,
    globalSearchQuery,
    resolvedDisplayMode,
    selectedLibraryBookKey,
    showToast,
  ]);

  const handleSelectSearchBook = useCallback(
    (book: SavieBook) => {
      if (resolvedDisplayMode === '2d') {
        handleOpenDetail(book);
      } else {
        setActiveCategory(0);
        setSelectedLibraryBookKey(book.bookKey);
        setActiveView('library');
      }
    },
    [handleOpenDetail, resolvedDisplayMode]
  );

  const handleSyncReaderProgress = useCallback(
    (book: SavieBook, currentPage: number, totalPages: number, locator?: string | null) => {
      void syncReadingProgress(user?.id ?? null, {
        bookKey: book.bookKey,
        bookTitle: book.title,
        bookAuthor: book.author,
        bookId: book.dataSource === 'supabase_db' && book.origin === 'public_catalog' ? book.id : null,
        personalBookId:
          book.dataSource === 'supabase_db' && book.origin === 'personal_private' ? book.id : null,
        currentPage,
        totalPages,
        locator,
      }).then((nextMap) => setProgressMap(nextMap));
    },
    [user?.id]
  );

  const handleUpdateProgressMeta = useCallback(
    (
      book: SavieBook,
      patch: { status?: ReadingStatus; isFavorite?: boolean; rating?: number }
    ) => {
      void syncReadingProgress(user?.id ?? null, {
        bookKey: book.bookKey,
        bookTitle: book.title,
        bookAuthor: book.author,
        bookId: book.dataSource === 'supabase_db' && book.origin === 'public_catalog' ? book.id : null,
        personalBookId:
          book.dataSource === 'supabase_db' && book.origin === 'personal_private' ? book.id : null,
        status: patch.status,
        isFavorite: patch.isFavorite,
        rating: patch.rating,
      }).then((nextMap) => setProgressMap(nextMap));
    },
    [user?.id]
  );

  const handleDeletePersonalBook = useCallback(
    async (book: SavieBook) => {
      try {
        await deletePersonalBook(book);
        setPersonalBooks((prev) => prev.filter((b) => b.bookKey !== book.bookKey));
        if (selectedLibraryBookKey === book.bookKey) setSelectedLibraryBookKey(null);
        if (detailBook?.bookKey === book.bookKey) {
          setDetailBook(null);
          setActiveView('library');
        }
        showToast('Đã xóa sách cá nhân.', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Không thể xóa sách.', 'error');
      }
    },
    [detailBook?.bookKey, selectedLibraryBookKey, showToast]
  );

  const handleNavigate = (view: SavieRouteView) => {
    clearNotices();
    if (view === 'detail' && !detailBook) {
      setActiveView('library');
      return;
    }
    if (view !== 'reader') {
      setReadingBook(null);
    }
    if (view === 'account') {
      setAccountTab('profile');
    }
    setActiveView(view);
  };

  const handleOpenAccountTab = (tab: SavieAccountTab) => {
    clearNotices();
    setReadingBook(null);
    setAccountTab(tab);
    setActiveView('account');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--savie-bg)] text-[var(--savie-ink)]">
      {activeView !== 'reader' && (
        <SavieHeader
          activeView={activeView}
          books={allBooks}
          searchQuery={globalSearchQuery}
          onSearchChange={(q) => setGlobalSearchQuery(q)}
          onSearchSubmit={(q) => {
            setGlobalSearchQuery(q);
            if (activeView !== 'library' && activeView !== 'reading') {
              setActiveView('library');
            }
          }}
          onPickRandomBook={handlePickRandomBook}
          onSelectSearchBook={handleSelectSearchBook}
          onNavigate={handleNavigate}
          onOpenAccountTab={handleOpenAccountTab}
          readingCount={readingCount}
        />
      )}

      {activeView === 'home' && (
        <SavieHomeView
          publicBooks={publicBooks}
          personalBooks={personalBooks}
          progressMap={progressMap}
          onEnterShelf={handleEnterShelf}
          onOpenDetail={handleOpenDetail}
          onStartReading={(b) => handleStartReading(b, 'home')}
          onOpenUpload={() => setUploadOpen(true)}
          onGoAccount={() => handleOpenAccountTab('profile')}
        />
      )}

      {/* Unified Library View switching cleanly across Mode 1 (2D), Mode 2 (Shelf 3D), Mode 3 (PC Showcase 3D) */}
      {activeView === 'library' && resolvedDisplayMode === '2d' && (
        <Library2DView
          books={allBooks}
          progressMap={progressMap}
          searchQuery={globalSearchQuery}
          onClearSearch={() => setGlobalSearchQuery('')}
          onOpenDetail={handleOpenDetail}
          onStartReading={(b) => handleStartReading(b, 'library')}
          onOpenUpload={() => setUploadOpen(true)}
          onOpenDisplaySettings={() => handleOpenAccountTab('settings')}
        />
      )}

      {activeView === 'library' && resolvedDisplayMode === 'shelf3d' && (
        <LibraryShelf3D
          books={allBooks}
          progressMap={progressMap}
          searchQuery={globalSearchQuery}
          onClearSearch={() => setGlobalSearchQuery('')}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          onOpenDetail={handleOpenDetail}
          onStartReading={(b) => handleStartReading(b, 'library')}
          onOpenUpload={() => setUploadOpen(true)}
          onUpdateProgressMeta={handleUpdateProgressMeta}
          selectedBookKey={selectedLibraryBookKey}
          onSelectBookKey={setSelectedLibraryBookKey}
          effectsQuality={preferences.effectsQuality}
          reduceMotion={preferences.reduceMotion}
        />
      )}

      {activeView === 'library' && resolvedDisplayMode === 'showcase3d' && (
        <Showcase3DView
          books={allBooks}
          progressMap={progressMap}
          searchQuery={globalSearchQuery}
          onClearSearch={() => setGlobalSearchQuery('')}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          onStartReading={(b) => handleStartReading(b, 'library')}
          onOpenUpload={() => setUploadOpen(true)}
          onUpdateProgressMeta={handleUpdateProgressMeta}
          selectedBookKey={selectedLibraryBookKey}
          onSelectBookKey={setSelectedLibraryBookKey}
          effectsQuality={preferences.effectsQuality}
          reduceMotion={preferences.reduceMotion}
        />
      )}

      {activeView === 'reading' && (
        <ReadingListView
          books={allBooks}
          progressMap={progressMap}
          searchQuery={globalSearchQuery}
          onOpenDetail={handleOpenDetail}
          onStartReading={(b) => handleStartReading(b, 'reading')}
          onUpdateProgressMeta={handleUpdateProgressMeta}
          onGoLibrary={() => handleNavigate('library')}
        />
      )}

      {activeView === 'detail' && detailBook && (
        <BookDetailStudio
          book={detailBook}
          progress={progressMap[detailBook.bookKey]}
          effectsQuality={preferences.effectsQuality}
          reduceMotion={preferences.reduceMotion}
          onBackToShelf={() => setActiveView('library')}
          onStartReading={(b) => handleStartReading(b, 'detail')}
          onUpdateProgressMeta={handleUpdateProgressMeta}
          onDeletePersonalBook={handleDeletePersonalBook}
        />
      )}

      {activeView === 'reader' && readingBook && (
        <SavieReader3D
          book={readingBook}
          savedProgress={progressMap[readingBook.bookKey]}
          onClose={() => {
            setReadingBook(null);
            // Preserve exact prior selected state (State B in Mode 2 or State 3 in Mode 3)
            if (readerReturnView === 'detail' && detailBook) {
              setActiveView('detail');
            } else if (
              readerReturnView === 'reading' ||
              readerReturnView === 'home' ||
              readerReturnView === 'account'
            ) {
              setActiveView(readerReturnView);
            } else {
              setActiveView('library');
            }
          }}
          onSyncProgress={handleSyncReaderProgress}
        />
      )}

      {activeView === 'account' && (
        <AccountView
          activeTab={accountTab}
          onTabChange={setAccountTab}
          isMobile={isMobile}
          allBooks={allBooks}
          personalBooks={personalBooks}
          progressMap={progressMap}
          onBackToLibrary={() => setActiveView('library')}
          onGoAuth={() => setActiveView('auth')}
          onOpenUpload={() => setUploadOpen(true)}
          onOpenAdmin={() => handleNavigate('admin')}
          onOpenDetail={handleOpenDetail}
          onStartReading={(b) => handleStartReading(b, 'account')}
          onDeletePersonalBook={handleDeletePersonalBook}
        />
      )}

      {activeView === 'admin' && (
        <LibraryAdminView
          books={publicBooks}
          onBackToLibrary={() => setActiveView('library')}
          onOpenDetail={handleOpenDetail}
          onBookSaved={(saved) =>
            setPublicBooks((prev) => [
              saved,
              ...prev.filter((b) => b.bookKey !== saved.bookKey),
            ])
          }
          onBookDeleted={(key) => {
            setPublicBooks((prev) => prev.filter((b) => b.bookKey !== key));
            if (selectedLibraryBookKey === key) setSelectedLibraryBookKey(null);
            if (detailBook?.bookKey === key) setDetailBook(null);
          }}
        />
      )}

      {activeView === 'auth' && (
        <AuthView
          onSuccess={() => handleOpenAccountTab('profile')}
          onBackToLibrary={() => setActiveView('library')}
        />
      )}

      {activeView === 'not-found' && (
        <NotFoundView
          onBackHome={() => handleNavigate('home')}
          onOpenLibrary={() => handleEnterShelf({ category: 0 })}
        />
      )}

      <PersonalBookUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onBookUploaded={(newBook) => {
          setPersonalBooks((prev) => [newBook, ...prev]);
          setActiveCategory(5);
          setGlobalSearchQuery('');
          setSelectedLibraryBookKey(newBook.bookKey);
          setActiveView('library');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <PreferencesProvider>
            <SavieShell />
          </PreferencesProvider>
        </AuthProvider>
      </ToastProvider>
    </AppErrorBoundary>
  );
}
