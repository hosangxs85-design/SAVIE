import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

import {
  mapLegacyBookToSavie,
  matchesBookQuery,
  pickRandomBook,
  resolveEffectiveDisplayMode,
} from '../src/lib/bookHelpers';
import { loadLocalProgressMap, syncReadingProgress } from '../src/services/progressService';
import { loadLocalPreferences, saveLocalPreferences } from '../src/services/preferencesService';
import type { Book } from '../src/types/book';
import { DEFAULT_SAVIE_PREFERENCES } from '../src/types/savie';

const SAMPLE_BOOK_FIXTURE: Book = {
  bookId: 1,
  title: 'Mắt biếc',
  sub: 'Tình cảm · Hoài niệm',
  genre: 'Truyện dài',
  year: 1990,
  synopsis: 'Câu chuyện về Ngạn và Hà Lan ở làng Đo Đo.',
  colors: ['#244c3c', '#f5eedc'],
  author: 'Nguyễn Nhật Ánh',
  group: 1,
  coverImage: '/assets/cover_mat_biec.jpg',
  motif: 'botanical',
  moods: ['buon', 'chualanh'],
  chapters: [
    { title: 'Lời mở đầu', content: ['Đoạn mở đầu'] },
    { title: 'Chương 1: Làng Đo Đo', content: ['Nội dung chương 1'] },
  ],
};

const SECOND_BOOK_FIXTURE: Book = {
  ...SAMPLE_BOOK_FIXTURE,
  bookId: 2,
  title: 'Hoàng tử bé',
  author: 'Antoine de Saint-Exupéry',
  genre: 'Văn học nước ngoài',
  group: 3,
  moods: ['chualanh'],
};

// Polyfill minimal localStorage for Node verification
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => {
    store.set(k, String(v));
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => store.clear(),
  key: (i: number) => Array.from(store.keys())[i] ?? null,
  get length() {
    return store.size;
  },
};

async function run() {
  console.log('=== SAVIE 3-Mode Upgrade Verification Suite ===');

  // 1. Display Mode Resolution Rules (PC vs Mobile)
  assert.equal(
    resolveEffectiveDisplayMode({ enhancedDisplayEnabled: false, displayMode: 'showcase3d' }, false),
    '2d',
    'PC with enhanced display OFF must render Mode 1 (2d)'
  );
  assert.equal(
    resolveEffectiveDisplayMode({ enhancedDisplayEnabled: false, displayMode: 'shelf3d' }, true),
    '2d',
    'Mobile with enhanced display OFF must render Mode 1 (2d)'
  );
  assert.equal(
    resolveEffectiveDisplayMode({ enhancedDisplayEnabled: true, displayMode: 'showcase3d' }, false),
    'showcase3d',
    'PC with enhanced display ON and showcase3d selected must render Mode 3'
  );
  assert.equal(
    resolveEffectiveDisplayMode({ enhancedDisplayEnabled: true, displayMode: 'showcase3d' }, true),
    'shelf3d',
    'Mobile must NEVER activate showcase3d even if PC preference saved showcase3d'
  );
  assert.equal(
    resolveEffectiveDisplayMode({ enhancedDisplayEnabled: true, displayMode: '2d' }, false),
    'shelf3d',
    'PC with enhanced display ON defaults to Mode 2 (shelf3d) if mode was 2d'
  );
  console.log('[PASS] 1. PC vs Mobile display mode rules');

  // 2. Unified Catalog & Honest Metadata Mapping
  const savieBooks = [mapLegacyBookToSavie(SAMPLE_BOOK_FIXTURE), mapLegacyBookToSavie(SECOND_BOOK_FIXTURE)];
  assert.ok(savieBooks.length >= 2, 'Catalog must contain real mapped books');
  assert.equal(savieBooks[0].publisher, '', 'Must not invent fake publisher strings when missing');
  assert.equal(savieBooks[0].chapterCount, 2, 'Chapter count must derive from real chapters');
  assert.equal(
    savieBooks[0].latestChapterTitle,
    'Chương 1: Làng Đo Đo',
    'Latest chapter title derives from last chapter'
  );
  console.log('[PASS] 2. Unified Book catalog & honest metadata derivation');

  // 3. Global Search & Random Book Picker
  const searchHits = savieBooks.filter((b) => matchesBookQuery(b, 'mat biec'));
  assert.ok(
    searchHits.some((b) => b.title.includes('Mắt biếc')),
    'Vietnamese-insensitive global search finds Mắt biếc'
  );
  const picked = pickRandomBook(savieBooks, savieBooks[0].bookKey);
  assert.ok(picked && picked.bookKey !== savieBooks[0].bookKey, 'Random picker chooses another book');
  console.log('[PASS] 3. Global search & random book picker');

  // 4. Independent Favorite ★ + Mutually Exclusive Reading ● / Done ✓ + Legacy Defaults
  const legacyKey = 'savie-progress-v2:u:legacy-user';
  store.set(
    legacyKey,
    JSON.stringify({
      'catalog:1': {
        bookKey: 'catalog:1',
        bookTitle: 'Mắt biếc',
        bookAuthor: 'Nguyễn Nhật Ánh',
        status: 'reading',
        rating: 5,
        currentPage: 3,
        totalPages: 10,
        progressPercent: 30,
        lastReadAt: '2026-01-01T00:00:00.000Z',
      },
    })
  );
  const loadedLegacy = loadLocalProgressMap('legacy-user');
  assert.equal(loadedLegacy['catalog:1'].isFavorite, false, 'Legacy entries default isFavorite=false');

  // Toggle favorite independently while keeping reading status intact
  const afterFav = await syncReadingProgress('legacy-user', {
    bookKey: 'catalog:1',
    bookTitle: 'Mắt biếc',
    bookAuthor: 'Nguyễn Nhật Ánh',
    isFavorite: true,
  });
  assert.equal(afterFav['catalog:1'].isFavorite, true, 'Favorite turns ON');
  assert.equal(afterFav['catalog:1'].status, 'reading', 'Favorite does not overwrite Reading status');

  // Switch to Done -> Reading replaced by Done, Favorite remains ON
  const afterDone = await syncReadingProgress('legacy-user', {
    bookKey: 'catalog:1',
    bookTitle: 'Mắt biếc',
    bookAuthor: 'Nguyễn Nhật Ánh',
    status: 'done',
  });
  assert.equal(afterDone['catalog:1'].status, 'done', 'Status switches cleanly to Done');
  assert.equal(afterDone['catalog:1'].isFavorite, true, 'Favorite stays ON when marking Done');
  console.log('[PASS] 4. Independent Favorite & mutually exclusive Reading/Done + legacy safe load');

  // 5. Preferences Backward Compatibility
  store.set('savie-preferences-v2:u:legacy-user', JSON.stringify({ themeMode: 'dark' }));
  const legacyPrefs = loadLocalPreferences('legacy-user');
  assert.equal(legacyPrefs.enhancedDisplayEnabled, false, 'Legacy prefs default enhancedDisplayEnabled=false');
  assert.equal(legacyPrefs.displayMode, '2d', 'Legacy prefs default displayMode=2d');
  saveLocalPreferences({ ...DEFAULT_SAVIE_PREFERENCES, enhancedDisplayEnabled: true, displayMode: 'showcase3d' }, 'legacy-user');
  assert.equal(loadLocalPreferences('legacy-user').displayMode, 'showcase3d', 'Updated preferences persist');
  console.log('[PASS] 5. Preferences backward compatibility & persistence');

  // 6. Verify Additive Migration & Core Components Presence
  const migrationSql = fs.readFileSync(
    path.resolve('supabase/migrations/0003_savie_3mode_and_favorites.sql'),
    'utf8'
  );
  assert.ok(!/drop\s+table/i.test(migrationSql), 'Migration 0003 must never drop tables');
  assert.ok(migrationSql.includes('is_favorite'), 'Migration 0003 adds is_favorite');
  assert.ok(migrationSql.includes('enhanced_display_enabled'), 'Migration 0003 adds enhanced_display_enabled');
  assert.ok(migrationSql.includes('display_mode'), 'Migration 0003 adds display_mode');

  const headerSrc = fs.readFileSync(path.resolve('src/components/layout/SavieHeader.tsx'), 'utf8');
  assert.ok(headerSrc.includes('Trang chủ') && headerSrc.includes('Thư viện') && headerSrc.includes('Đang đọc'));
  assert.ok(headerSrc.includes('Hồ sơ cá nhân') && headerSrc.includes('Câu hỏi thường gặp'));

  const accountSrc = fs.readFileSync(path.resolve('src/components/profile/AccountView.tsx'), 'utf8');
  assert.ok(
    accountSrc.includes('Đây là phong cách hiển thị sách đặc trưng của SAVIE'),
    'Display settings exact copy verified'
  );
  console.log('[PASS] 6. Migration 0003 & UI structural contracts');

  console.log('ALL 6 VERIFICATION SUITES PASSED.');
}

run().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
