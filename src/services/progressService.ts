import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ReadingStatus,
  SavieBookmark,
  SavieHighlight,
  SavieReadingProgress,
} from '../types/savie';

const LEGACY_GUEST_PROGRESS_KEY = 'savie-progress-map-v2';

function scopeSuffix(userId: string | null | undefined): string {
  return userId ? `u:${userId}` : 'guest';
}

function progressStorageKey(userId: string | null | undefined): string {
  return userId ? `savie-progress-v2:${scopeSuffix(userId)}` : LEGACY_GUEST_PROGRESS_KEY;
}

function bookmarksStorageKey(userId: string | null | undefined, bookKey: string): string {
  return `savie-bm-v2:${scopeSuffix(userId)}:${bookKey}`;
}

function highlightsStorageKey(userId: string | null | undefined, bookKey: string): string {
  return `savie-hl-v2:${scopeSuffix(userId)}:${bookKey}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota
  }
}

export function loadLocalProgressMap(
  userId?: string | null
): Record<string, SavieReadingProgress> {
  const raw = readJson<Record<string, Partial<SavieReadingProgress>>>(progressStorageKey(userId), {});
  const normalized: Record<string, SavieReadingProgress> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!v) continue;
    normalized[k] = {
      bookKey: v.bookKey || k,
      bookTitle: v.bookTitle || '',
      bookAuthor: v.bookAuthor || '',
      status: v.status || 'none',
      isFavorite: Boolean(v.isFavorite),
      rating: v.rating ?? 0,
      currentPage: v.currentPage ?? 1,
      totalPages: v.totalPages ?? 1,
      locator: v.locator ?? null,
      progressPercent: v.progressPercent ?? 0,
      lastReadAt: v.lastReadAt || new Date(0).toISOString(),
    };
  }
  return normalized;
}

export function saveLocalProgressEntry(
  userId: string | null | undefined,
  entry: SavieReadingProgress
): Record<string, SavieReadingProgress> {
  const key = progressStorageKey(userId);
  const prev = loadLocalProgressMap(userId);
  const next = { ...prev, [entry.bookKey]: entry };
  writeJson(key, next);
  return next;
}

export async function fetchCloudProgressMap(
  userId: string
): Promise<Record<string, SavieReadingProgress>> {
  const scopedLocal = loadLocalProgressMap(userId);
  if (!isSupabaseConfigured || !supabase) return scopedLocal;

  const { data, error } = await supabase
    .from('reading_progress')
    .select('*')
    .eq('user_id', userId)
    .order('last_read_at', { ascending: false });

  if (error || !data) return scopedLocal;

  const merged: Record<string, SavieReadingProgress> = { ...scopedLocal };
  for (const row of data) {
    const cloudEntry: SavieReadingProgress = {
      bookKey: row.book_key,
      bookTitle: row.book_title,
      bookAuthor: row.book_author,
      status: row.status,
      isFavorite: Boolean((row as { is_favorite?: boolean }).is_favorite),
      rating: row.rating,
      currentPage: row.current_page,
      totalPages: row.total_pages,
      locator: row.locator,
      progressPercent: Number(row.progress_percent),
      lastReadAt: row.last_read_at,
    };
    const existing = merged[row.book_key];
    if (!existing || new Date(cloudEntry.lastReadAt) >= new Date(existing.lastReadAt)) {
      merged[row.book_key] = cloudEntry;
    }
  }
  writeJson(progressStorageKey(userId), merged);
  return merged;
}

export async function syncReadingProgress(
  userId: string | null,
  params: {
    bookKey: string;
    bookTitle: string;
    bookAuthor: string;
    personalBookId?: string | null;
    bookId?: string | null;
    currentPage?: number;
    totalPages?: number;
    locator?: string | null;
    status?: ReadingStatus;
    isFavorite?: boolean;
    rating?: number;
  }
): Promise<Record<string, SavieReadingProgress>> {
  const currentMap = loadLocalProgressMap(userId);
  const prev = currentMap[params.bookKey];
  const currentPage = Math.max(1, params.currentPage ?? prev?.currentPage ?? 1);
  const totalPages = Math.max(1, params.totalPages ?? prev?.totalPages ?? 1);
  const progressPercent = Math.min(100, Math.round((currentPage / totalPages) * 100));

  let status: ReadingStatus = params.status ?? prev?.status ?? 'none';
  if (params.status === undefined && params.currentPage !== undefined) {
    if (totalPages > 2 && currentPage >= totalPages) {
      status = 'done';
    } else if (status === 'none' || status === 'want') {
      status = 'reading';
    }
  }

  const isFavorite =
    params.isFavorite !== undefined ? params.isFavorite : Boolean(prev?.isFavorite);

  const nextEntry: SavieReadingProgress = {
    bookKey: params.bookKey,
    bookTitle: params.bookTitle,
    bookAuthor: params.bookAuthor,
    status,
    isFavorite,
    rating: params.rating ?? prev?.rating ?? 0,
    currentPage,
    totalPages,
    locator: params.locator !== undefined ? params.locator : (prev?.locator ?? null),
    progressPercent,
    lastReadAt: new Date().toISOString(),
  };

  const nextMap = saveLocalProgressEntry(userId, nextEntry);

  if (userId && isSupabaseConfigured && supabase) {
    await supabase.from('reading_progress').upsert(
      {
        user_id: userId,
        book_key: nextEntry.bookKey,
        book_title: nextEntry.bookTitle,
        book_author: nextEntry.bookAuthor,
        book_id: params.bookId || null,
        personal_book_id: params.personalBookId || null,
        status: nextEntry.status,
        is_favorite: nextEntry.isFavorite,
        rating: nextEntry.rating,
        current_page: nextEntry.currentPage,
        total_pages: nextEntry.totalPages,
        locator: nextEntry.locator,
        progress_percent: nextEntry.progressPercent,
        last_read_at: nextEntry.lastReadAt,
      },
      { onConflict: 'user_id,book_key' }
    );
  }

  return nextMap;
}

export async function loadBookBookmarks(
  userId: string | null,
  bookKey: string
): Promise<SavieBookmark[]> {
  const storageKey = bookmarksStorageKey(userId, bookKey);
  const local = readJson<SavieBookmark[]>(storageKey, []);
  if (!userId || !isSupabaseConfigured || !supabase) return local;

  const { data, error } = await supabase
    .from('bookmarks')
    .select('*')
    .eq('user_id', userId)
    .eq('book_key', bookKey)
    .order('created_at', { ascending: false });

  if (error || !data) return local;
  const mapped: SavieBookmark[] = data.map((r) => ({
    id: r.id,
    bookKey: r.book_key,
    pageNumber: r.page_number,
    chapterIdx: r.chapter_idx,
    note: r.note,
    createdAt: r.created_at,
  }));
  writeJson(storageKey, mapped);
  return mapped;
}

export async function addBookBookmark(
  userId: string | null,
  bookmark: Omit<SavieBookmark, 'id' | 'createdAt'>
): Promise<SavieBookmark[]> {
  const storageKey = bookmarksStorageKey(userId, bookmark.bookKey);
  const local = readJson<SavieBookmark[]>(storageKey, []);
  const item: SavieBookmark = {
    ...bookmark,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const next = [item, ...local.filter((b) => b.pageNumber !== bookmark.pageNumber)];
  writeJson(storageKey, next);

  if (userId && isSupabaseConfigured && supabase) {
    await supabase.from('bookmarks').insert({
      id: item.id,
      user_id: userId,
      book_key: item.bookKey,
      page_number: item.pageNumber,
      chapter_idx: item.chapterIdx,
      note: item.note,
    });
  }
  return next;
}

export async function removeBookBookmark(
  userId: string | null,
  bookKey: string,
  pageNumber: number
): Promise<SavieBookmark[]> {
  const storageKey = bookmarksStorageKey(userId, bookKey);
  const local = readJson<SavieBookmark[]>(storageKey, []);
  const next = local.filter((b) => b.pageNumber !== pageNumber);
  writeJson(storageKey, next);

  if (userId && isSupabaseConfigured && supabase) {
    await supabase
      .from('bookmarks')
      .delete()
      .eq('user_id', userId)
      .eq('book_key', bookKey)
      .eq('page_number', pageNumber);
  }
  return next;
}

export async function loadBookHighlights(
  userId: string | null,
  bookKey: string
): Promise<SavieHighlight[]> {
  const storageKey = highlightsStorageKey(userId, bookKey);
  const local = readJson<SavieHighlight[]>(storageKey, []);
  if (!userId || !isSupabaseConfigured || !supabase) return local;

  const { data, error } = await supabase
    .from('highlights')
    .select('*')
    .eq('user_id', userId)
    .eq('book_key', bookKey)
    .order('created_at', { ascending: false });

  if (error || !data) return local;
  const mapped: SavieHighlight[] = data.map((r) => ({
    id: r.id,
    bookKey: r.book_key,
    pageNumber: r.page_number,
    chapterIdx: r.chapter_idx,
    selectedText: r.selected_text,
    color: r.color,
    createdAt: r.created_at,
  }));
  writeJson(storageKey, mapped);
  return mapped;
}

export async function addBookHighlight(
  userId: string | null,
  highlight: Omit<SavieHighlight, 'id' | 'createdAt'>
): Promise<SavieHighlight[]> {
  const storageKey = highlightsStorageKey(userId, highlight.bookKey);
  const local = readJson<SavieHighlight[]>(storageKey, []);
  const item: SavieHighlight = {
    ...highlight,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const next = [item, ...local];
  writeJson(storageKey, next);

  if (userId && isSupabaseConfigured && supabase) {
    await supabase.from('highlights').insert({
      id: item.id,
      user_id: userId,
      book_key: item.bookKey,
      page_number: item.pageNumber,
      chapter_idx: item.chapterIdx,
      selected_text: item.selectedText,
      color: item.color,
    });
  }
  return next;
}

export async function removeBookHighlight(
  userId: string | null,
  bookKey: string,
  highlightId: string
): Promise<SavieHighlight[]> {
  const storageKey = highlightsStorageKey(userId, bookKey);
  const local = readJson<SavieHighlight[]>(storageKey, []);
  const next = local.filter((h) => h.id !== highlightId);
  writeJson(storageKey, next);

  if (userId && isSupabaseConfigured && supabase) {
    await supabase
      .from('highlights')
      .delete()
      .eq('user_id', userId)
      .eq('id', highlightId);
  }
  return next;
}
