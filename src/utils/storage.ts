import type {
  Book,
  BookRequestItem,
  BookStatus,
  BookUserMeta,
  BookmarkItem,
  HighlightItem,
  RecentBookEntry,
} from '../types/book';

const STATUS_MAP_KEY = 'kv-book-meta-v1';
const RECENT_KEY = 'reader-recent-books-v1';
const DAILY_KEY = 'tk-read-daily-v1';
const BOOKMARKS_PREFIX = 'kv-bm-v1:';
const HIGHLIGHTS_PREFIX = 'kv-hl-v1:';
const PROGRESS_PREFIX = 'kv-prog-v1:';
const REQUESTS_KEY = 'kv-book-requests-v1';
const THEME_KEY = 'library-color-mode-v1';
const LITE_KEY = 'kv-lite-v1';
const FONT_SIZE_KEY = 'kv-reader-font-v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function loadThemeDark(): boolean {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark';
  } catch {
    return false;
  }
}

export function saveThemeDark(isDark: boolean): void {
  try {
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
  } catch {
    // ignore
  }
}

export function loadLiteMode(): boolean {
  try {
    return localStorage.getItem(LITE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveLiteMode(isLite: boolean): void {
  try {
    localStorage.setItem(LITE_KEY, isLite ? '1' : '0');
  } catch {
    // ignore
  }
}

export function loadReaderFontSize(): number {
  try {
    const n = Number(localStorage.getItem(FONT_SIZE_KEY));
    return Number.isFinite(n) && n >= 13 && n <= 24 ? n : 17;
  } catch {
    return 17;
  }
}

export function saveReaderFontSize(px: number): void {
  try {
    localStorage.setItem(FONT_SIZE_KEY, String(px));
  } catch {
    // ignore
  }
}

export function loadAllBookMeta(): Record<string, BookUserMeta> {
  return readJson<Record<string, BookUserMeta>>(STATUS_MAP_KEY, {});
}

export function saveBookMeta(bookKey: string, patch: Partial<BookUserMeta>): Record<string, BookUserMeta> {
  const all = loadAllBookMeta();
  const prev = all[bookKey] || { status: 'none' as BookStatus, rating: 0 };
  const next: Record<string, BookUserMeta> = {
    ...all,
    [bookKey]: {
      ...prev,
      ...patch,
      updatedAt: Date.now(),
    },
  };
  writeJson(STATUS_MAP_KEY, next);
  return next;
}

export function getBookMetaKey(book: Pick<Book, 'bookId' | 'personal' | 'personalId'>): string {
  return book.personal && book.personalId ? `p:${book.personalId}` : `b:${book.bookId}`;
}

export function loadBookmarks(bookKey: string): BookmarkItem[] {
  return readJson<BookmarkItem[]>(BOOKMARKS_PREFIX + bookKey, []);
}

export function saveBookmarks(bookKey: string, items: BookmarkItem[]): void {
  writeJson(BOOKMARKS_PREFIX + bookKey, items);
}

export function loadHighlights(bookKey: string): HighlightItem[] {
  return readJson<HighlightItem[]>(HIGHLIGHTS_PREFIX + bookKey, []);
}

export function saveHighlights(bookKey: string, items: HighlightItem[]): void {
  writeJson(HIGHLIGHTS_PREFIX + bookKey, items);
}

export function loadBookPageProgress(bookKey: string): number {
  try {
    const n = Number(localStorage.getItem(PROGRESS_PREFIX + bookKey));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function saveBookPageProgress(bookKey: string, page: number): void {
  try {
    localStorage.setItem(PROGRESS_PREFIX + bookKey, String(page));
  } catch {
    // ignore
  }
}

export function loadRecentBooks(): RecentBookEntry[] {
  return readJson<RecentBookEntry[]>(RECENT_KEY, []);
}

export function recordRecentBook(entry: RecentBookEntry): RecentBookEntry[] {
  const prev = loadRecentBooks().filter((x) => x.bookId !== entry.bookId || x.personalId !== entry.personalId);
  const next = [entry, ...prev].slice(0, 5);
  writeJson(RECENT_KEY, next);
  return next;
}

export function todayDayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDailyReadingSeconds(seconds: number): void {
  const map = readJson<Record<string, number>>(DAILY_KEY, {});
  const key = todayDayKey();
  map[key] = (map[key] || 0) + seconds;
  writeJson(DAILY_KEY, map);
}

export function loadDailyReadingStats(): {
  todaySec: number;
  streakDays: number;
  week: { label: string; sec: number }[];
  weekTotalSec: number;
} {
  const map = readJson<Record<string, number>>(DAILY_KEY, {});
  const todaySec = map[todayDayKey()] || 0;

  let streakDays = 0;
  const cursor = new Date();
  if ((map[todayDayKey(cursor)] || 0) < 60) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while ((map[todayDayKey(cursor)] || 0) >= 60 && streakDays < 365) {
    streakDays++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const names = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const week: { label: string; sec: number }[] = [];
  let weekTotalSec = 0;
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const sec = map[todayDayKey(dt)] || 0;
    weekTotalSec += sec;
    week.push({ label: names[dt.getDay()], sec });
  }

  return { todaySec, streakDays, week, weekTotalSec };
}

export function loadBookRequests(): BookRequestItem[] {
  return readJson<BookRequestItem[]>(REQUESTS_KEY, []);
}

export function addBookRequest(item: Omit<BookRequestItem, 'id' | 'createdAt'>): BookRequestItem[] {
  const prev = loadBookRequests();
  const next: BookRequestItem[] = [
    {
      ...item,
      id: `req-${Date.now()}`,
      createdAt: Date.now(),
    },
    ...prev,
  ];
  writeJson(REQUESTS_KEY, next);
  return next;
}

// === IndexedDB for Personal PDF / TXT Books ===
const DB_NAME = 'khoaverse-personal-db';
const STORE_NAME = 'personal-books';

interface StoredPersonalBookRecord {
  id: string;
  bookId: number;
  title: string;
  author: string;
  year: string;
  synopsis: string;
  colors: [string, string];
  isPdf: boolean;
  pageCount: number;
  chapters: { title: string; content: string[] }[];
  coverDataUrl?: string;
  pdfBuffer?: ArrayBuffer;
  createdAt: number;
}

function openPersonalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadPersonalBooks(): Promise<Book[]> {
  try {
    const db = await openPersonalDb();
    const records: StoredPersonalBookRecord[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StoredPersonalBookRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    records.sort((a, b) => b.createdAt - a.createdAt);
    return records.map((rec) => ({
      bookId: rec.bookId,
      personalId: rec.id,
      personal: true,
      title: rec.title,
      sub: rec.isPdf ? `PDF cá nhân · ${rec.pageCount} trang` : 'Tài liệu cá nhân',
      genre: rec.isPdf ? 'PDF' : 'Văn bản',
      year: rec.year,
      synopsis: rec.synopsis,
      colors: rec.colors,
      author: rec.author || 'Tủ sách của bạn',
      group: 5,
      coverImage: rec.coverDataUrl,
      motif: 'lines',
      moods: [],
      chapters: rec.chapters,
      pdfData: rec.pdfBuffer,
      pageCount: rec.pageCount,
      isPdf: rec.isPdf,
    }));
  } catch {
    return [];
  }
}

export async function savePersonalBookRecord(book: Book): Promise<void> {
  const db = await openPersonalDb();
  const record: StoredPersonalBookRecord = {
    id: book.personalId || `p-${Date.now()}`,
    bookId: book.bookId,
    title: book.title,
    author: book.author,
    year: String(book.year),
    synopsis: book.synopsis,
    colors: book.colors,
    isPdf: Boolean(book.isPdf),
    pageCount: book.pageCount || book.chapters.length,
    chapters: book.chapters,
    coverDataUrl: book.coverImage,
    pdfBuffer: book.pdfData,
    createdAt: Date.now(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deletePersonalBookRecord(personalId: string): Promise<void> {
  const db = await openPersonalDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(personalId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
