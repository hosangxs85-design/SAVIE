import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { CATALOG_BOOKS } from '../src/data/books';
import {
  applyEditionSelectionToBook,
  mapLegacyBookToSavie,
  toProxyCoverUrl,
} from '../src/lib/bookHelpers';
import {
  evaluateEditionMatch,
  isValidIsbnFormat,
  summarizeBookCompleteness,
} from '../src/lib/bibliographicMatcher';
import {
  parseLegalHtmlToChapters,
  parseLegalPlainTextToChapters,
  stripProjectGutenbergBoilerplate,
} from '../src/lib/chapterParser';

async function run() {
  console.log('=== SAVIE Real Bibliographic Data & Full-Text Verification ===');

  // 1. Audit CATALOG_BOOKS: zero AI-generated covers and zero summary pseudo-chapters
  const booksSrc = fs.readFileSync(path.resolve('src/data/books.ts'), 'utf8');
  assert.equal(booksSrc.includes('src/assets/images/'), false, 'Catalog must not import AI cover images');
  assert.ok(CATALOG_BOOKS.length >= 10, 'Catalog must have verified works');

  const mapped = CATALOG_BOOKS.map(mapLegacyBookToSavie);
  for (const b of mapped) {
    assert.notEqual(
      b.coverSource,
      'generated_auxiliary',
      `Book "${b.title}" must never use generated_auxiliary coverSource`
    );
    if (b.frontCoverUrl) {
      assert.ok(
        b.frontCoverUrl.startsWith('/api/books/cover-proxy?url=') ||
          b.frontCoverUrl.startsWith('https://'),
        `Cover for "${b.title}" must use verified URL or cover proxy`
      );
    } else {
      assert.equal(b.coverSource, 'unverified_placeholder');
      assert.equal(b.verification.coverStatus, 'unverified');
    }
    if (!b.canRead) {
      assert.equal(
        b.chapters.length,
        0,
        `Copyright-restricted book "${b.title}" must NOT carry fabricated chapters`
      );
      assert.equal(b.contentDistributionKind, 'restricted_info_only');
    } else {
      assert.ok(
        Boolean(b.gutenbergId) || b.chapters.length > 0,
        `Readable catalog book "${b.title}" must reference Gutenberg full text or verified chapters`
      );
    }
  }
  console.log(`[PASS] 1. Audited ${mapped.length} catalog works: zero AI covers, zero fake summary chapters`);

  // 2. Work vs Edition switching & Proxy cover conversion
  const multiEditionBook = mapped.find((b) => (b.editions?.length || 0) >= 2);
  assert.ok(multiEditionBook, 'Catalog must include at least one multi-edition Work');
  const firstId = multiEditionBook!.selectedEditionId;
  const secondEd = multiEditionBook!.editions!.find((e) => e.id !== firstId)!;
  const switched = applyEditionSelectionToBook(multiEditionBook!, secondEd.id);
  assert.equal(switched.selectedEditionId, secondEd.id);
  assert.equal(switched.publisher, secondEd.publisher);
  assert.equal(switched.isbn13, secondEd.isbn13);

  assert.equal(
    toProxyCoverUrl('https://covers.openlibrary.org/b/id/12622062-L.jpg?default=false')?.startsWith(
      '/api/books/cover-proxy?url='
    ),
    true,
    'Open Library cover URLs are proxied through /api/books/cover-proxy'
  );
  console.log('[PASS] 2. Work vs Edition separation & switching');

  // 3. Bibliographic Matcher & ISBN validation & Verification completeness summary
  assert.equal(isValidIsbnFormat('978-0-14-143951-8'), true);
  assert.equal(isValidIsbnFormat('978-0-14-143951-9'), false);

  const goodMatch = evaluateEditionMatch(
    {
      title: 'The Secret Garden',
      author: 'Frances Hodgson Burnett',
      isbn: '9781074566227',
      language: 'English',
    },
    {
      title: 'The Secret Garden',
      authors: ['Frances Hodgson Burnett'],
      isbn13: '9781074566227',
      language: 'en',
      coverUrl: 'https://covers.openlibrary.org/b/id/12622062-L.jpg',
    }
  );
  assert.equal(goodMatch.accepted, true);
  assert.equal(goodMatch.exactIsbnMatch, true);

  const badMismatch = evaluateEditionMatch(
    {
      title: 'Mắt biếc',
      author: 'Nguyễn Nhật Ánh',
      isbn: '9786042000000',
    },
    {
      title: 'Cookbook Recipes 2024',
      authors: ['Unrelated Author'],
      isbn13: '9781234567897',
      coverUrl: 'https://covers.openlibrary.org/b/id/1-L.jpg',
    }
  );
  assert.equal(badMismatch.accepted, false, 'Mismatched edition must be rejected');

  const completeness = summarizeBookCompleteness(mapped[0].verification);
  assert.ok(completeness.label.length > 0);
  console.log('[PASS] 3. Bibliographic matcher, ISBN check & verification completeness');

  // 4. Legal Chapter Parser (Gutenberg boilerplate stripping + Parts/Chapters/Subsections/Footnotes)
  const sampleGutenbergTxt = `
The Project Gutenberg eBook of Sample Work
*** START OF THE PROJECT GUTENBERG EBOOK SAMPLE WORK ***
PART I: THE BEGINNING

CHAPTER 1: FIRST STEPS
Section 1.1: Dawn

This is the first real paragraph of the chapter.[1]

This is the second paragraph continuing the story with enough prose to be indexed cleanly.

CHAPTER 2: SECOND STEPS

Another paragraph for chapter two.

Footnotes:
[1] First explanatory footnote from the original work.
*** END OF THE PROJECT GUTENBERG EBOOK SAMPLE WORK ***
Produced by Project Gutenberg Volunteers.
`;
  const stripped = stripProjectGutenbergBoilerplate(sampleGutenbergTxt);
  assert.equal(stripped.stripped, true);
  assert.equal(stripped.cleaned.includes('START OF THE PROJECT GUTENBERG'), false);

  const parsedTxt = parseLegalPlainTextToChapters(sampleGutenbergTxt);
  assert.equal(parsedTxt.strippedBoilerplate, true);
  assert.equal(parsedTxt.chapters.length, 2);
  assert.equal(parsedTxt.chapters[0].partTitle, 'PART I: THE BEGINNING');
  assert.equal(parsedTxt.chapters[0].subsections?.[0]?.title, 'Section 1.1: Dawn');
  assert.ok(parsedTxt.chapters[1].footnotes && parsedTxt.chapters[1].footnotes.length >= 1);

  const sampleHtml = `
    <html><body>
      <header class="pg-boilerplate">Project Gutenberg Header Boilerplate</header>
      <div class="chapter">
        <h2>CHAPTER I. Down the Rabbit-Hole</h2>
        <p>Alice was beginning to get very tired of sitting by her sister on the bank.</p>
        <h3>1.1 Falling Slowly</h3>
        <p>Down, down, down. Would the fall never come to an end?</p>
      </div>
      <footer class="pg-boilerplate">End of the Project Gutenberg EBook</footer>
    </body></html>
  `;
  const parsedHtml = parseLegalHtmlToChapters(sampleHtml);
  assert.equal(parsedHtml.chapters.length, 1);
  assert.equal(parsedHtml.chapters[0].title, 'CHAPTER I. Down the Rabbit-Hole');
  assert.equal(parsedHtml.chapters[0].subsections?.[0]?.title, '1.1 Falling Slowly');
  assert.equal(parsedHtml.chapters[0].content.length, 3);
  assert.ok(parsedHtml.chapters[0].content.some((c) => c.includes('Alice was beginning')));
  console.log('[PASS] 4. Legal HTML & TXT chapter parser (Parts, Subsections, Footnotes, Boilerplate removal)');

  // 5. Live HTTP API verification against local Express server (port 3000)
  const baseUrl = process.env.SAVIE_TEST_BASE_URL || 'http://127.0.0.1:3000';
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200, '/api/health must return 200');
  const healthJson = (await healthRes.json()) as { ok: boolean; service: string };
  assert.equal(healthJson.ok, true);

  const searchRes = await fetch(`${baseUrl}/api/books/search?title=The+Secret+Garden&author=Frances+Hodgson+Burnett`);
  assert.equal(searchRes.status, 200, '/api/books/search must return 200');
  const searchJson = (await searchRes.json()) as { results: Array<{ workTitle: string }> };
  assert.ok(Array.isArray(searchJson.results) && searchJson.results.length > 0, 'Live bibliographic search returned candidates');

  const editionsRes = await fetch(`${baseUrl}/api/books/editions?workKey=${encodeURIComponent('/works/OL69612W')}`);
  assert.equal(editionsRes.status, 200, '/api/books/editions must return 200');
  const editionsJson = (await editionsRes.json()) as { editions: unknown[] };
  assert.ok(Array.isArray(editionsJson.editions) && editionsJson.editions.length > 0, 'Live work editions lookup succeeded');

  const gutenbergSearchRes = await fetch(`${baseUrl}/api/books/gutenberg/search?q=Secret+Garden`);
  assert.equal(gutenbergSearchRes.status, 200, '/api/books/gutenberg/search must return 200');

  const gutenbergImportRes = await fetch(`${baseUrl}/api/books/gutenberg/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gutenbergId: 11 }),
  });
  assert.equal(gutenbergImportRes.status, 200, '/api/books/gutenberg/import must return 200');
  const imported = (await gutenbergImportRes.json()) as {
    gutenbergId: number;
    title: string;
    chapters: unknown[];
    totalWords: number;
    strippedBoilerplate: boolean;
  };
  assert.equal(imported.gutenbergId, 11);
  assert.ok(imported.title.includes('Alice'), `Expected Alice title, got ${imported.title}`);
  assert.equal(imported.strippedBoilerplate, true);
  assert.ok(imported.chapters.length >= 12, `Expected >=12 chapters for Alice #11, got ${imported.chapters.length}`);
  assert.ok(imported.totalWords > 20000, `Expected >20k real words for Alice #11, got ${imported.totalWords}`);

  const proxyRes = await fetch(
    `${baseUrl}/api/books/cover-proxy?url=${encodeURIComponent('https://covers.openlibrary.org/b/id/12622062-L.jpg?default=false')}`
  );
  assert.equal(proxyRes.status, 200, '/api/books/cover-proxy must stream real Open Library cover');
  assert.ok((proxyRes.headers.get('content-type') || '').startsWith('image/'));

  const blockedProxyRes = await fetch(
    `${baseUrl}/api/books/cover-proxy?url=${encodeURIComponent('http://127.0.0.1:3000/api/health')}`
  );
  assert.ok(
    blockedProxyRes.status === 400 || blockedProxyRes.status === 403,
    `Cover proxy must reject non-allowlisted / local URLs with 400/403, got ${blockedProxyRes.status}`
  );

  console.log('[PASS] 5. Live Express API verification (health, search, editions, gutenberg, cover-proxy allowlist)');
  console.log('ALL REAL BIBLIOGRAPHIC & FULL-TEXT TESTS PASSED.');
}

run().catch((err) => {
  console.error('REAL BOOKS VERIFICATION FAILED:', err);
  process.exit(1);
});
