import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  addBookToUserLibrary,
  fetchUserLibraryBooks,
  removeBookFromUserLibrary,
} from '../services/userLibraryService';
import type { SavieBook, UserBookEntry } from '../types/savie';

export function useUserLibrary() {
  const { user, supabaseReady } = useAuth();
  const { notify } = useToast();
  const [entries, setEntries] = useState<UserBookEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!user || !supabaseReady) {
      setEntries([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchUserLibraryBooks(user.id);
      setEntries(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải thư viện cá nhân.');
    } finally {
      setLoading(false);
    }
  }, [supabaseReady, user]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const isSaved = useCallback(
    (bookId: string) => entries.some((e) => e.bookId === bookId),
    [entries]
  );

  const saveBook = useCallback(
    async (book: SavieBook): Promise<boolean> => {
      if (!user) {
        notify('Vui lòng đăng nhập tài khoản SAVIE để lưu sách vào thư viện cá nhân.', 'info');
        return false;
      }
      try {
        const added = await addBookToUserLibrary(user.id, book);
        setEntries((prev) => [added, ...prev]);
        notify(`Đã lưu "${book.title}" vào thư viện cá nhân.`, 'success');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Không thể lưu sách.', 'error');
        return false;
      }
    },
    [notify, user]
  );

  const removeBook = useCallback(
    async (userBookId: string): Promise<boolean> => {
      if (!user) return false;
      try {
        await removeBookFromUserLibrary(user.id, userBookId);
        setEntries((prev) => prev.filter((e) => e.id !== userBookId));
        notify('Đã gỡ sách khỏi thư viện cá nhân.', 'success');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Không thể gỡ sách.', 'error');
        return false;
      }
    },
    [notify, user]
  );

  return {
    entries,
    loading,
    error,
    isSaved,
    saveBook,
    removeBook,
    reload,
  };
}
