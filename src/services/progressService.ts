import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ReadingStatus,
  SavieBookmark,
  SavieHighlight,
  SavieReadingProgress,
} from '../types/savie';

const PROGRESS_KEY = 'savie-progress-map-v2';
const BOOKMARKS_PREFIX = 'savie-bm-v2:';
const HIGHLIGHTS_PREFIX = 'savie-hl-v2:';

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

export function loadLocalProgressMap(): Record<string, SavieReadingProgress> {
  return readJson<Record<string, SavieReadingProgress>>(PROGRESS_KEY, {});
}

export function saveLocalProgressEntry(entry: SavieReadingProgress): Record<string, SavieReadingProgress> {
  const prev = loadLocalProgressMap();
  const next = { ...prev, [entry.bookKey]: entry };
  writeJson(PROGRESS_KEY, next);
  return next;
}

export async function fetchCloudProgressMap(
  userId: string
): Promise<Record<string, SavieReadingProgress>> {
  const local = loadLocalProgressMap();
  if (!isSupabaseConfigured || !supabase) return local;

  const { data, error } = await supabase
    .from('reading_progress')
    .select('*')
    .eq('user_id', userId)
    .order('last_read_at', { ascending: false });

  if (error || !data) return local;

  const merged: Record<string, SavieReadingProgress> = { ...local };
  for (const row of data) {
    const cloudEntry: SavieReadingProgress = {
      bookKey: row.book_key,
      bookTitle: row.book_title,
      bookAuthor: row.book_author,
      status: row.status,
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
  writeJson(PROGRESS_KEY, merged);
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
    rating?: number;
  }
): Promise<Record<string, SavieReadingProgress>> {
  const currentMap = loadLocalProgressMap();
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

  const nextEntry: SavieReadingProgress = {
    bookKey: params.bookKey,
    bookTitle: params.bookTitle,
    bookAuthor: params.bookAuthor,
    status,
    rating: params.rating ?? prev?.rating ?? 0,
    currentPage,
    totalPages,
    locator: params.locator !== undefined ? params.locator : (prev?.locator ?? null),
    progressPercent,
    lastReadAt: new Date().toISOString(),
  };

  const nextMap = saveLocalProgressEntry(nextEntry);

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

export async function loadBookBookmarks(userId: string | null, bookKey: string): Promise<SavieBookmark[]> {
  const local = readJson<SavieBookmark[]>(BOOKMARKS_PREFIX + bookKey, []);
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
  writeJson(BOOKMARKS_PREFIX + bookKey, mapped);
  return mapped;
}

export async function addBookBookmark(
  userId: string | null,
  bookmark: Omit<SavieBookmark, 'id' | 'createdAt'>
): Promise<SavieBookmark[]> {
  const local = readJson<SavieBookmark[]>(BOOKMARKS_PREFIX + bookmark.bookKey, []);
  const item: SavieBookmark = {
    ...bookmark,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const next = [item, ...local.filter((b) => b.pageNumber !== bookmark.pageNumber)];
  writeJson(BOOKMARKS_PREFIX + bookmark.bookKey, next);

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
  const local = readJson<SavieBookmark[]>(BOOKMARKS_PREFIX + bookKey, []);
  const next = local.filter((b) => b.pageNumber !== pageNumber);
  writeJson(BOOKMARKS_PREFIX + bookKey, next);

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
  const local = readJson<SavieHighlight[]>(HIGHLIGHTS_PREFIX + bookKey, []);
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
  writeJson(HIGHLIGHTS_PREFIX + bookKey, mapped);
  return mapped;
}

export async function addBookHighlight(
  userId: string | null,
  highlight: Omit<SavieHighlight, 'id' | 'createdAt'>
): Promise<SavieHighlight[]> {
  const local = readJson<SavieHighlight[]>(HIGHLIGHTS_PREFIX + highlight.bookKey, []);
  const item: SavieHighlight = {
    ...highlight,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const next = [item, ...local];
  writeJson(HIGHLIGHTS_PREFIX + highlight.bookKey, next);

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
  const local = readJson<SavieHighlight[]>(HIGHLIGHTS_PREFIX + bookKey, []);
  const next = local.filter((h) => h.id !== highlightId);
  writeJson(HIGHLIGHTS_PREFIX + bookKey, next);

  if (userId && isSupabaseConfigured && supabase) {
    await supabase
      .from('highlights')
      .delete()
      .eq('user_id', userId)
      .eq('id', highlightId);
  }
  return next;
}
