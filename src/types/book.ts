import type {
  SavieChapter,
  SavieEdition,
  SavieVerificationInfo,
} from './savie';

export type BookGroupId = 0 | 1 | 2 | 3 | 4 | 5;

export interface BookChapter {
  title: string;
  content: string[];
  partTitle?: string;
}

export interface Book {
  bookId: number;
  title: string;
  originalTitle?: string;
  sub: string;
  genre: string;
  year: number | string;
  originalLanguage?: string;
  synopsis: string;
  colors: [string, string];
  author: string;
  group: Exclude<BookGroupId, 0>;
  coverImage?: string | null;
  coverImageSourceUrl?: string | null;
  coverProvider?: string;
  dataSourceUrl?: string | null;
  openLibraryWorkKey?: string | null;
  isbn10?: string;
  isbn13?: string;
  publisher?: string;
  language?: string;
  dimensions?: string;
  gutenbergId?: number | null;
  legalSourceUrl?: string | null;
  copyrightInfo?: string;
  canRead?: boolean;
  editions?: Omit<SavieEdition, 'workId'>[];
  verification?: SavieVerificationInfo;
  motif?: 'circle' | 'arch' | 'lines' | 'botanical' | 'grid' | 'stars' | 'waves' | 'diamond';
  moods: string[];
  chapters: Array<BookChapter | SavieChapter>;
  personal?: boolean;
  personalId?: string;
  pdfData?: ArrayBuffer;
  pageCount?: number;
  isPdf?: boolean;
}
