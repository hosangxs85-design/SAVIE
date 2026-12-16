import { mapSupabaseError, SavieServiceError } from '../lib/errors';
import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabase';
import type { Database, ReadingPreferencesJson, ThemePreference } from '../types/database';
import type { SavieBook, UserBookEntry, UserPreferencesState } from '../types/savie';
import { parseBookMetadata } from './bookService';

const LOCAL_PREFS_KEY = 'savie-preferences-v1';

export const DEFAULT_PREFERENCES: UserPreferencesState = {
  theme: 'light',
  reading: {
    fontSize: 17,
    fontFamily: 'serif',
    lineHeight: 1.7,
    reduceMotion: false,
    effectsQuality: 'standard',
  },
};

export function loadLocalPreferences(): UserPreferencesState {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferencesState>;
    return {
      theme: parsed.theme === 'dark' || parsed.theme === 'paper' ? parsed.theme : 'light',
      reading: {
        ...DEFAULT_PREFERENCES.reading,
        ...(parsed.reading || {}),
      },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function saveLocalPreferences(prefs: UserPreferencesState): void {
  try {
    localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchUserPreferences(userId: string): Promise<UserPreferencesState> {
  if (!isSupabaseConfigured || !supabase) return loadLocalPreferences();
  try {
    const { data, error } = await supabase
      .from('user_preferences')
      .select('theme, reading_preferences')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      const local = loadLocalPreferences();
      return local;
    }
    const merged: UserPreferencesState = {
      theme: data.theme,
      reading: {
        ...DEFAULT_PREFERENCES.reading,
        ...(data.reading_preferences as Partial<ReadingPreferencesJson>),
      },
    };
    saveLocalPreferences(merged);
    return merged;
  } catch (err) {
    throw mapSupabaseError(err, 'Không thể tải tùy chọn cá nhân.');
  }
}

export async function saveUserPreferences(
  userId: string | null,
  prefs: UserPreferencesState
): Promise<UserPreferencesState> {
  saveLocalPreferences(prefs);
  if (!userId || !isSupabaseConfigured || !supabase) {
    return prefs;
  }
  try {
    const { error } = await supabase.from('user_preferences').upsert(
      {
        user_id: userId,
        theme: prefs.theme as ThemePreference,
        reading_preferences: prefs.reading,
      },
      { onConflict: 'user_id' }
    );
    if (error) throw error;
    return prefs;
  } catch (err) {
    throw mapSupabaseError(err, 'Không thể đồng bộ tùy chọn lên Supabase.');
  }
}

type BookRow = Database['public']['Tables']['books']['Row'];

export async function fetchUserLibraryBooks(userId: string): Promise<UserBookEntry[]> {
  const client = requireSupabase();
  try {
    const { data, error } = await client
      .from('user_books')
      .select('id, user_id, book_id, source, added_at, books (*)')
      .eq('user_id', userId)
      .order('added_at', { ascending: false });

    if (error) throw error;
    if (!data) return [];

    const entries: UserBookEntry[] = [];
    for (const row of data) {
      const joinedBook = (row as unknown as { books: BookRow | null }).books;
      if (!joinedBook) continue;
      entries.push({
        id: row.id,
        userId: row.user_id,
        bookId: row.book_id,
        source: row.source,
        addedAt: row.added_at,
        book: parseBookMetadata(joinedBook),
      });
    }
    return entries;
  } catch (err) {
    throw mapSupabaseError(err, 'Không thể tải thư viện cá nhân.');
  }
}

export async function addBookToUserLibrary(
  userId: string,
  book: SavieBook
): Promise<UserBookEntry> {
  const client = requireSupabase();
  if (book.dataOrigin !== 'supabase') {
    throw new SavieServiceError(
      'Sách này đang thuộc danh mục mẫu cục bộ. Hãy chạy migration + seed bảng public.books trên Supabase để lưu vào thư viện đám mây.',
      'SAMPLE_BOOK_NOT_IN_DB'
    );
  }

  try {
    const { data, error } = await client
      .from('user_books')
      .insert({
        user_id: userId,
        book_id: book.id,
        source: 'catalog',
      })
      .select('id, user_id, book_id, source, added_at')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new SavieServiceError('Cuốn sách này đã có trong thư viện cá nhân của bạn.', 'ALREADY_SAVED');
      }
      throw error;
    }

    return {
      id: data.id,
      userId: data.user_id,
      bookId: data.book_id,
      source: data.source,
      addedAt: data.added_at,
      book,
    };
  } catch (err) {
    throw mapSupabaseError(err, 'Không thể thêm sách vào thư viện.');
  }
}

export async function removeBookFromUserLibrary(
  userId: string,
  userBookId: string
): Promise<void> {
  const client = requireSupabase();
  try {
    const { error } = await client
      .from('user_books')
      .delete()
      .eq('id', userBookId)
      .eq('user_id', userId);

    if (error) throw error;
  } catch (err) {
    throw mapSupabaseError(err, 'Không thể xóa sách khỏi thư viện cá nhân.');
  }
}
