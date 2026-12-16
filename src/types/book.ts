export type BookGroupId = 0 | 1 | 2 | 3 | 4 | 5;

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
