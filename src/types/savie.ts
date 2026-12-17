export type SavieRouteView =
  | 'home'
  | 'library'
  | 'reading'
  | 'detail'
  | 'reader'
  | 'account'
  | 'admin'
  | 'auth'
  | 'not-found';

export type SavieAccountTab = 'profile' | 'edit' | 'privacy' | 'settings' | 'faq';
export type SavieDisplayMode = '2d' | 'shelf3d' | 'showcase3d';

export type BookOrigin = 'public_catalog' | 'personal_private';
export type BookDataSource =
  | 'supabase_db'
  | 'local_sample'
  | 'local_device'
  | 'open_library'
  | 'google_books'
  | 'gutenberg'
  | 'admin_verified';

export type CoverSourceKind =
  | 'published'
  | 'curated_illustration'
  | 'user_uploaded'
  | 'generated_auxiliary'
  | 'unverified_placeholder';

export type CoverMaterialType = 'linen' | 'matte-paper' | 'leather' | 'glossy';

export type BookFormat = 'chapters' | 'pdf' | 'epub';

export type VerificationStatus =
  | 'verified'
  | 'partially_verified'
  | 'pending'
  | 'unverified'
  | 'restricted';

export interface VerificationSourceRecord {
  provider: 'Google Books' | 'Open Library' | 'Project Gutenberg' | 'User Upload' | 'Publisher / Admin';
  url: string;
  matchedBy: string;
  checkedAt: string;
}

export interface SavieVerificationInfo {
  metadataStatus: VerificationStatus;
  coverStatus: VerificationStatus;
  editionStatus: VerificationStatus;
  tocStatus: VerificationStatus;
  contentStatus: VerificationStatus;
  copyrightStatus: VerificationStatus;
  verificationSources: VerificationSourceRecord[];
  lastVerifiedAt: string | null;
}

export interface SavieChapterSubsection {
  title: string;
  anchor?: string;
}

export interface SavieChapter {
  id?: string;
  order?: number;
  partTitle?: string;
  title: string;
  subsections?: SavieChapterSubsection[];
  content: string[];
  html?: string;
  footnotes?: string[];
  pageStart?: number | null;
  pageEnd?: number | null;
  sourceUrl?: string | null;
  contentKind?: 'full_text' | 'authorized_excerpt' | 'table_of_contents';
}

export interface SavieEdition {
  id: string;
  workId: string;
  editionLabel: string;
  isbn10: string;
  isbn13: string;
  publisher: string;
  publishedYear: string;
  language: string;
  pageCount: number | null;
  dimensions: string;
  frontCoverUrl: string | null;
  spineUrl: string | null;
  backCoverUrl: string | null;
  coverImageSourceUrl: string | null;
  coverProvider: string;
  dataProvider: string;
  dataSourceUrl: string | null;
  coverVerified: boolean;
  hasEmbossOrFoilData?: boolean;
  verificationStatus: VerificationStatus;
  contentFormat: BookFormat | 'html' | 'info_only';
  legalSourceUrl: string | null;
  gutenbergId: number | null;
  canRead: boolean;
  canDownload: boolean;
  copyrightInfo: string;
}

export interface SavieWork {
  id: string;
  slug: string;
  title: string;
  originalTitle: string;
  authors: string[];
  genre: string;
  originalLanguage: string;
  compositionYear: string;
  description: string;
  summary: string;
  openLibraryWorkKey?: string | null;
  editions: SavieEdition[];
}

export interface SavieBook {
  id: string;
  bookKey: string;
  origin: BookOrigin;
  dataSource: BookDataSource;
  ownerId: string | null;

  // Work & Edition separation
  work?: SavieWork;
  selectedEditionId?: string;
  editions?: SavieEdition[];
  originalTitle?: string;
  isbn10?: string;
  isbn13?: string;
  dimensions?: string;
  gutenbergId?: number | null;
  legalSourceUrl?: string | null;
  coverImageSourceUrl?: string | null;
  coverProvider?: string;
  dataSourceUrl?: string | null;
  contentDistributionKind: 'full_text' | 'restricted_info_only' | 'personal_file';
  verification: SavieVerificationInfo;

  title: string;
  subtitle: string;
  author: string;
  genre: string;
  publisher: string;
  publishedYear: string;
  description: string;
  summary?: string;
  topics?: string[];
  keywords?: string[];
  publishStatus?: string;
  chapterCount?: number | null;
  latestChapterTitle?: string | null;
  updatedAt?: string;
  language: string;
  pageCount: number | null;
  categoryGroup: 1 | 2 | 3 | 4 | 5;

  // Physical 3D Book Model properties
  thicknessMm: number;
  primaryColor: string;
  secondaryColor: string;
  paperEdgeColor: string;
  coverMaterial: CoverMaterialType;
  hasEmbossOrFoilData?: boolean;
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
  isFavorite: boolean;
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
  enhancedDisplayEnabled: boolean;
  displayMode: SavieDisplayMode;
}

export interface SavieUserProfile {
  id: string;
  username: string;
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
  enhancedDisplayEnabled: false,
  displayMode: '2d',
};
