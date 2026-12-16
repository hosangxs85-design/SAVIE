export type BookGroupId = 0 | 1 | 2 | 3 | 4 | 5;

export type BookStatus = 'want' | 'reading' | 'done' | 'none';

export interface BookChapter {
  title: string;
  content: string[];
}

export interface Book {
  bookId: number;
  title: string;
  sub: string;
  genre: string;
  year: number | string;
  synopsis: string;
  colors: [string, string];
  author: string;
  group: Exclude<BookGroupId, 0>;
  coverImage?: string;
  motif?: 'circle' | 'arch' | 'lines' | 'botanical' | 'grid' | 'stars' | 'waves' | 'diamond';
  moods: string[];
  chapters: BookChapter[];
  personal?: boolean;
  personalId?: string;
  pdfData?: ArrayBuffer;
  pageCount?: number;
  isPdf?: boolean;
}

export interface BookUserMeta {
  status: BookStatus;
  rating: number;
  updatedAt?: number;
}

export interface BookmarkItem {
  page: number;
  chapterIdx: number;
  note?: string;
  createdAt: number;
}

export interface HighlightItem {
  id: string;
  page: number;
  chapterIdx: number;
  text: string;
  color: 'amber' | 'sky' | 'rose' | 'mint';
  note?: string;
  createdAt: number;
}

export interface RecentBookEntry {
  bookId: number;
  title: string;
  author: string;
  page: number;
  totalPages: number;
  updatedAt: number;
  personalId?: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  duration: string;
  kind: 'builtin' | 'custom';
  url?: string;
  presetIndex?: number;
}

export interface BookRequestItem {
  id: string;
  book: string;
  author: string;
  reason: string;
  createdAt: number;
}

export interface ShelfFilterState {
  status: 'all' | 'want' | 'reading' | 'done' | 'unread';
  minRating: number;
  author: string;
  query: string;
}
