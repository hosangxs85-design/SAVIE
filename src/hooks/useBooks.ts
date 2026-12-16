import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchPublicCatalogBooks } from '../services/bookService';
import type { BookDataOrigin, SavieBook } from '../types/savie';

export function useBooks() {
  const [books, setBooks] = useState<SavieBook[]>([]);
  const [origin, setOrigin] = useState<BookDataOrigin>('local_sample');
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPublicCatalogBooks();
      setBooks(res.books);
      setOrigin(res.origin);
      setNotice(res.warningMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu sách.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const genres = useMemo(
    () => Array.from(new Set(books.map((b) => b.genre).filter(Boolean))).sort(),
    [books]
  );

  const languages = useMemo(
    () => Array.from(new Set(books.map((b) => b.language).filter(Boolean))).sort(),
    [books]
  );

  return {
    books,
    origin,
    notice,
    loading,
    error,
    genres,
    languages,
    reload: load,
  };
}
