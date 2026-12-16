import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import { ToastProvider, useToast } from './context/ToastContext';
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
  SavieBook,
  SavieReadingProgress,
  SavieRouteView,
} from './types/savie';
import { SavieHeader } from './components/layout/SavieHeader';
import { LibraryShelf3D, type CategoryFilterId } from './components/shelf/LibraryShelf3D';
import { BookDetailStudio } from './components/detail/BookDetailStudio';
import { SavieReader3D } from './components/reader/SavieReader3D';
import { AccountView } from './components/profile/AccountView';
import { AuthView } from './components/auth/AuthView';
import { PersonalBookUploadModal } from './components/upload/PersonalBookUploadModal';

function SavieShell() {
  const { user, recoveryMode, emailVerifiedNotice, callbackError, clearNotices } = useAuth();
  const { preferences } = usePreferences();
  const { showToast } = useToast();

  const [activeView, setActiveView] = useState<SavieRouteView>(() => {
    if (typeof window !== 'undefined') {
      const qView = new URLSearchParams(window.location.search).get('view');
      if (qView === 'auth' || qView === 'account') return qView;
    }
    return 'library';
  });

  const [publicBooks, setPublicBooks] = useState<SavieBook[]>([]);
  const [personalBooks, setPersonalBooks] = useState<SavieBook[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, SavieReadingProgress>>(() =>
    loadLocalProgressMap()
  );

  const [activeCategory, setActiveCategory] = useState<CategoryFilterId>(0);
  const [selectedShelfBookKey, setSelectedShelfBookKey] = useState<string | null>(null);
  const [detailBook, setDetailBook] = useState<SavieBook | null>(null);
  const [readingBook, setReadingBook] = useState<SavieBook | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  // Switch to auth view automatically if returning from password recovery or OAuth/email verification link
  useEffect(() => {
    if (recoveryMode || callbackError || emailVerifiedNotice) {
      setActiveView('auth');
    }
  }, [callbackError, emailVerifiedNotice, recoveryMode]);

  // Load public catalog (Supabase or honest local sample fallback)
  useEffect(() => {
    let active = true;
    void fetchPublicCatalogBooks().then(({ books }) => {
      if (active) setPublicBooks(books);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load personal books (cloud when signed in, plus local IndexedDB) and sync progress map
  useEffect(() => {
    let active = true;

    const loadUserData = async () => {
      const localPersonal = await loadLocalPersonalBooks();
      let cloudPersonal: SavieBook[] = [];
      if (user?.id) {
        try {
          cloudPersonal = await fetchCloudPersonalBooks(user.id);
        } catch (err) {
          if (active) {
            showToast(
              err instanceof Error ? err.message : 'Không thể tải sách cá nhân từ đám mây.',
              'error'
            );
          }
        }
        const mergedProgress = await fetchCloudProgressMap(user.id);
        if (active) setProgressMap(mergedProgress);
      } else if (active) {
        setProgressMap(loadLocalProgressMap());
      }

      if (active) {
        setPersonalBooks([...cloudPersonal, ...localPersonal]);
      }
    };

    void loadUserData();
    return () => {
      active = false;
    };
  }, [showToast, user?.id]);

  const allBooks = useMemo(
    () => [...publicBooks, ...personalBooks],
    [personalBooks, publicBooks]
  );

  const handleOpenDetail = useCallback((book: SavieBook) => {
    setDetailBook(book);
    setActiveView('detail');
  }, []);

  const handleStartReading = useCallback(
    (book: SavieBook) => {
      if (!book.canRead) {
        showToast('Cuốn sách này hiện không có quyền đọc.', 'error');
        return;
      }
      setReadingBook(book);
      setActiveView('reader');
    },
    [showToast]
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
    (book: SavieBook, patch: { status?: ReadingStatus; rating?: number }) => {
      void syncReadingProgress(user?.id ?? null, {
        bookKey: book.bookKey,
        bookTitle: book.title,
        bookAuthor: book.author,
        bookId: book.dataSource === 'supabase_db' && book.origin === 'public_catalog' ? book.id : null,
        personalBookId:
          book.dataSource === 'supabase_db' && book.origin === 'personal_private' ? book.id : null,
        status: patch.status,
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
        if (selectedShelfBookKey === book.bookKey) setSelectedShelfBookKey(null);
        if (detailBook?.bookKey === book.bookKey) {
          setDetailBook(null);
          setActiveView('library');
        }
        showToast('Đã xóa sách cá nhân.', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Không thể xóa sách.', 'error');
      }
    },
    [detailBook?.bookKey, selectedShelfBookKey, showToast]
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
    setActiveView(view);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--savie-bg)] text-[var(--savie-ink)]">
      {activeView !== 'reader' && (
        <SavieHeader
          activeView={activeView}
          onNavigate={handleNavigate}
          onOpenUpload={() => setUploadOpen(true)}
          personalCount={personalBooks.length}
        />
      )}

      {activeView === 'library' && (
        <LibraryShelf3D
          books={allBooks}
          progressMap={progressMap}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          onOpenDetail={handleOpenDetail}
          onStartReading={handleStartReading}
          onOpenUpload={() => setUploadOpen(true)}
          selectedBookKey={selectedShelfBookKey}
          onSelectBookKey={setSelectedShelfBookKey}
          effectsQuality={preferences.effectsQuality}
          reduceMotion={preferences.reduceMotion}
        />
      )}

      {activeView === 'detail' && detailBook && (
        <BookDetailStudio
          book={detailBook}
          progress={progressMap[detailBook.bookKey]}
          effectsQuality={preferences.effectsQuality}
          reduceMotion={preferences.reduceMotion}
          onBackToShelf={() => setActiveView('library')}
          onStartReading={handleStartReading}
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
            setActiveView(detailBook ? 'detail' : 'library');
          }}
          onSyncProgress={handleSyncReaderProgress}
        />
      )}

      {activeView === 'account' && (
        <AccountView
          allBooks={allBooks}
          personalBooks={personalBooks}
          progressMap={progressMap}
          onBackToLibrary={() => setActiveView('library')}
          onGoAuth={() => setActiveView('auth')}
          onOpenUpload={() => setUploadOpen(true)}
          onOpenDetail={handleOpenDetail}
          onStartReading={handleStartReading}
          onDeletePersonalBook={handleDeletePersonalBook}
        />
      )}

      {activeView === 'auth' && (
        <AuthView
          onSuccess={() => setActiveView('account')}
          onBackToLibrary={() => setActiveView('library')}
        />
      )}

      <PersonalBookUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onBookUploaded={(newBook) => {
          setPersonalBooks((prev) => [newBook, ...prev]);
          setActiveCategory(5);
          setSelectedShelfBookKey(newBook.bookKey);
          setActiveView('library');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <PreferencesProvider>
          <SavieShell />
        </PreferencesProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
