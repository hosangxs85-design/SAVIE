export type SavieRouteView = 'library' | 'detail' | 'reader' | 'account' | 'auth';

export type BookOrigin = 'public_catalog' | 'personal_private';
export type BookDataSource = 'supabase_db' | 'local_sample' | 'local_device';

export type CoverSourceKind =
  | 'published'
  | 'curated_illustration'
  | 'user_uploaded'
  | 'generated_auxiliary';

export type CoverMaterialType = 'linen' | 'matte-paper' | 'leather' | 'glossy';

export type BookFormat = 'chapters' | 'pdf' | 'epub';

export interface SavieChapter {
  title: string;
  content: string[];
  html?: string;
}

export interface SavieBook {
  id: string;
  bookKey: string;
  origin: BookOrigin;
  dataSource: BookDataSource;
  ownerId: string | null;

  title: string;
  subtitle: string;
  author: string;
  genre: string;
  publisher: string;
  publishedYear: string;
  description: string;
  language: string;
  pageCount: number | null;
  categoryGroup: 1 | 2 | 3 | 4 | 5;

  // Physical 3D Book Model properties
  thicknessMm: number;
  primaryColor: string;
  secondaryColor: string;
  paperEdgeColor: string;
  coverMaterial: CoverMaterialType;
  motif?: 'circle' | 'arch' | 'lines' | 'botanical' | 'grid' | 'stars' | 'waves' | 'diamond';

  // Cover assets & provenance
  frontCoverUrl: string | null;
  spineUrl: string | null;
  backCoverUrl: string | null;
  coverSource: CoverSourceKind;
  spineGenerated: boolean;
  backGenerated: boolean;

  // Content & Permissions
  format: BookFormat;
  chapters: SavieChapter[];
  storagePath: string | null;
  fileSizeBytes: number | null;
  localBuffer?: ArrayBuffer;

  copyrightInfo: string;
  readingPermissionLabel: string;
  canRead: boolean;
  canDownload: boolean;
  visibility: 'public' | 'private';
}

export type ReadingStatus = 'none' | 'want' | 'reading' | 'done';

export interface SavieReadingProgress {
  bookKey: string;
  bookTitle: string;
  bookAuthor: string;
  status: ReadingStatus;
  rating: number;
  currentPage: number;
  totalPages: number;
  locator: string | null;
  progressPercent: number;
  lastReadAt: string;
}

export interface SavieBookmark {
  id: string;
  bookKey: string;
  pageNumber: number;
  chapterIdx: number;
  note: string;
  createdAt: string;
}

export interface SavieHighlight {
  id: string;
  bookKey: string;
  pageNumber: number;
  chapterIdx: number;
  selectedText: string;
  color: 'amber' | 'sky' | 'rose' | 'mint';
  createdAt: string;
}

export type ThemeMode = 'light' | 'paper' | 'dark';
export type ReaderSpaceBg = 'savie-navy' | 'studio-blue' | 'warm-library' | 'night-ink';
export type ReaderPaperBg = 'ivory' | 'white' | 'sepia' | 'charcoal';
export type ReaderFontFamily = 'lora' | 'fraunces' | 'sans';
export type ReaderSpreadMode = 'auto' | 'single' | 'spread';
export type EffectsQuality = 'lite' | 'standard' | 'high';

export interface SaviePreferences {
  themeMode: ThemeMode;
  readerSpaceBg: ReaderSpaceBg;
  readerPaperBg: ReaderPaperBg;
  readerFontSize: number;
  readerFontFamily: ReaderFontFamily;
  readerLineHeight: number;
  readerSpreadMode: ReaderSpreadMode;
  pageFlipAnimation: boolean;
  reduceMotion: boolean;
  effectsQuality: EffectsQuality;
}

export interface SavieUserProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'reader' | 'curator' | 'admin';
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_SAVIE_PREFERENCES: SaviePreferences = {
  themeMode: 'light',
  readerSpaceBg: 'savie-navy',
  readerPaperBg: 'ivory',
  readerFontSize: 17,
  readerFontFamily: 'lora',
  readerLineHeight: 1.7,
  readerSpreadMode: 'auto',
  pageFlipAnimation: true,
  reduceMotion: false,
  effectsQuality: 'standard',
};
