import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateEditionMatch, normalizeIsbn } from './src/lib/bibliographicMatcher.ts';
import { parseLegalHtmlToChapters, parseLegalPlainTextToChapters } from './src/lib/chapterParser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GOOGLE_BOOKS_API_KEY = (process.env.GOOGLE_BOOKS_API_KEY || '').trim();

const ALLOWED_EXTERNAL_HOSTS = new Set([
  'www.googleapis.com',
  'books.google.com',
  'books.googleusercontent.com',
  'openlibrary.org',
  'covers.openlibrary.org',
  'archive.org',
  'gutendex.com',
  'gutenberg.org',
  'www.gutenberg.org',
]);

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h === '[::1]' ||
    h.endsWith('.local') ||
    h === '169.254.169.254'
  ) {
    return true;
  }
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  const match172 = h.match(/^172\.(\d+)\./);
  if (match172 && Number(match172[1]) >= 16 && Number(match172[1]) <= 31) return true;
  return false;
}

function isAllowedExternalHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (isPrivateOrLoopbackHost(h)) return false;
  if (ALLOWED_EXTERNAL_HOSTS.has(h)) return true;
  if (h.endsWith('.archive.org') || h.endsWith('.googleusercontent.com')) return true;
  return false;
}

function parseSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const normalized = rawUrl.startsWith('http://books.google.com')
      ? rawUrl.replace(/^http:\/\//i, 'https://')
      : rawUrl.startsWith('http://covers.openlibrary.org')
        ? rawUrl.replace(/^http:\/\//i, 'https://')
        : rawUrl;
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return null;
    if (!isAllowedExternalHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function fetchExternalJson<T>(url: string, timeoutMs = 8000): Promise<{
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
}> {
  const safe = parseSafeExternalUrl(url);
  if (!safe) {
    return { ok: false, status: 400, data: null, error: 'URL nguồn ngoài không hợp lệ hoặc ngoài danh sách cho phép.' };
  }
  try {
    const res = await fetch(safe.toString(), {
      headers: {
        'User-Agent': 'SAVIE-OpenLibrary-Bot/2.3 (+https://savie.library.local)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: `Nguồn phản hồi HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  } catch (err) {
    return {
      ok: false,
      status: 504,
      data: null,
      error: err instanceof Error ? err.message : 'Lỗi kết nối nguồn dữ liệu sách.',
    };
  }
}

interface TtlCacheEntry<T> {
  expiresAt: number;
  value: T;
}

const searchCache = new Map<string, TtlCacheEntry<unknown>>();
const gutenbergImportCache = new Map<number, TtlCacheEntry<unknown>>();
const CACHE_TTL_MS = 15 * 60 * 1000;

function readCache<T>(map: Map<string | number, TtlCacheEntry<unknown>>, key: string | number): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value as T;
}

function writeCache<T>(map: Map<string | number, TtlCacheEntry<unknown>>, key: string | number, value: T): void {
  if (map.size > 200) {
    const firstKey = map.keys().next().value;
    if (firstKey !== undefined) map.delete(firstKey);
  }
  map.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseGutenbergRdfMetadata(rdfXml: string, gId: number): {
  title: string;
  authors: string[];
  languages: string[];
  subjects: string[];
  publicDomain: boolean;
  htmlUrl: string | null;
  textUrl: string | null;
  coverUrl: string | null;
} | null {
  if (!rdfXml.includes('<pgterms:ebook')) return null;
  const rightsMatch = rdfXml.match(/<dcterms:rights>([^<]+)<\/dcterms:rights>/i);
  const rightsText = (rightsMatch?.[1] || '').toLowerCase();
  const publicDomain = rightsText.includes('public domain');

  const titleMatch = rdfXml.match(/<dcterms:title>([\s\S]*?)<\/dcterms:title>/i);
  const title = titleMatch ? decodeXmlEntities(titleMatch[1].replace(/\s+/g, ' ')) : `Project Gutenberg #${gId}`;

  const authors: string[] = [];
  const creatorRe = /<pgterms:name>([^<]+)<\/pgterms:name>/gi;
  let cMatch: RegExpExecArray | null;
  while ((cMatch = creatorRe.exec(rdfXml)) !== null) {
    const name = decodeXmlEntities(cMatch[1]);
    if (name && !authors.includes(name)) authors.push(name);
  }

  const languages: string[] = [];
  const langRe = /<dcterms:language>[\s\S]*?<rdf:value[^>]*>([^<]+)<\/rdf:value>[\s\S]*?<\/dcterms:language>/gi;
  let lMatch: RegExpExecArray | null;
  while ((lMatch = langRe.exec(rdfXml)) !== null) {
    const lang = decodeXmlEntities(lMatch[1]);
    if (lang && !languages.includes(lang)) languages.push(lang);
  }

  const subjects: string[] = [];
  const subjRe = /<dcterms:subject>[\s\S]*?<rdf:value>([^<]+)<\/rdf:value>[\s\S]*?<\/dcterms:subject>/gi;
  let sMatch: RegExpExecArray | null;
  while ((sMatch = subjRe.exec(rdfXml)) !== null && subjects.length < 8) {
    const subj = decodeXmlEntities(sMatch[1]);
    if (subj && !subjects.includes(subj)) subjects.push(subj);
  }

  const fileUrls: string[] = [];
  const aboutRe = /<pgterms:file[^>]+rdf:about="(https?:\/\/www\.gutenberg\.org\/[^"]+)"/gi;
  let fMatch: RegExpExecArray | null;
  while ((fMatch = aboutRe.exec(rdfXml)) !== null) {
    fileUrls.push(fMatch[1].replace(/^http:\/\//i, 'https://'));
  }

  const htmlUrl =
    fileUrls.find((u) => u.endsWith('-images.html')) ||
    fileUrls.find((u) => u.endsWith('.html.images')) ||
    fileUrls.find((u) => u.endsWith('.html') || u.endsWith('.htm')) ||
    `https://www.gutenberg.org/cache/epub/${gId}/pg${gId}-images.html`;
  const textUrl =
    fileUrls.find((u) => u.endsWith('.txt.utf-8') || u.endsWith(`${gId}.txt`)) ||
    `https://www.gutenberg.org/cache/epub/${gId}/pg${gId}.txt`;
  const coverUrl =
    fileUrls.find((u) => u.includes('cover.medium.jpg')) ||
    `https://www.gutenberg.org/cache/epub/${gId}/pg${gId}.cover.medium.jpg`;

  return { title, authors, languages, subjects, publicDomain, htmlUrl, textUrl, coverUrl };
}

async function probeCoverReachability(rawUrl: string): Promise<{
  reachable: boolean;
  status: number;
  contentType: string;
  byteSize: number;
  finalUrl: string;
}> {
  const safe = parseSafeExternalUrl(rawUrl);
  if (!safe) {
    return { reachable: false, status: 400, contentType: '', byteSize: 0, finalUrl: rawUrl };
  }
  try {
    const res = await fetch(safe.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: { 'User-Agent': 'SAVIE-CoverVerifier/2.3' },
      signal: AbortSignal.timeout(7000),
    });
    const finalParsed = parseSafeExternalUrl(res.url);
    if (!finalParsed) {
      return { reachable: false, status: 403, contentType: '', byteSize: 0, finalUrl: rawUrl };
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok || !contentType.startsWith('image/')) {
      return {
        reachable: false,
        status: res.status,
        contentType,
        byteSize: 0,
        finalUrl: finalParsed.toString(),
      };
    }
    const buf = await res.arrayBuffer();
    // Open Library returns tiny 1x1 GIF/PNG (~43-800 bytes) on some missing covers when default=false is omitted
    const reachable = buf.byteLength >= 900;
    return {
      reachable,
      status: res.status,
      contentType,
      byteSize: buf.byteLength,
      finalUrl: finalParsed.toString(),
    };
  } catch {
    return { reachable: false, status: 0, contentType: '', byteSize: 0, finalUrl: rawUrl };
  }
}

interface NormalizedCandidateEdition {
  id: string;
  provider: 'Open Library' | 'Google Books';
  workKey: string | null;
  workTitle: string;
  authors: string[];
  editionLabel: string;
  isbn10: string;
  isbn13: string;
  publisher: string;
  publishedYear: string;
  language: string;
  pageCount: number | null;
  dimensions: string;
  description: string;
  categories: string[];
  coverUrl: string | null;
  coverProvider: string;
  dataSourceUrl: string;
  matchScore?: number;
  matchedFields?: string[];
  matchReason?: string;
}

interface OpenLibrarySearchResponse {
  numFound?: number;
  docs?: Array<{
    key?: string;
    title?: string;
    author_name?: string[];
    first_publish_year?: number;
    publish_year?: number[];
    publisher?: string[];
    isbn?: string[];
    language?: string[];
    cover_i?: number;
    number_of_pages_median?: number;
    subject?: string[];
  }>;
}

interface GoogleBooksVolumesResponse {
  totalItems?: number;
  items?: Array<{
    id?: string;
    selfLink?: string;
    volumeInfo?: {
      title?: string;
      subtitle?: string;
      authors?: string[];
      publisher?: string;
      publishedDate?: string;
      description?: string;
      industryIdentifiers?: Array<{ type?: string; identifier?: string }>;
      pageCount?: number;
      dimensions?: { height?: string; width?: string; thickness?: string };
      categories?: string[];
      language?: string;
      infoLink?: string;
      previewLink?: string;
      imageLinks?: {
        extraLarge?: string;
        large?: string;
        medium?: string;
        small?: string;
        thumbnail?: string;
        smallThumbnail?: string;
      };
    };
  }>;
}

function formatGoogleDimensions(dim?: { height?: string; width?: string; thickness?: string }): string {
  if (!dim) return '';
  return [dim.width, dim.height, dim.thickness].filter(Boolean).join(' × ');
}

function pickBestGoogleCover(links?: {
  extraLarge?: string;
  large?: string;
  medium?: string;
  small?: string;
  thumbnail?: string;
}): string | null {
  if (!links) return null;
  const raw = links.extraLarge || links.large || links.medium || links.small || links.thumbnail || null;
  if (!raw) return null;
  return raw.replace(/^http:\/\//i, 'https://').replace(/&edge=curl/gi, '');
}

async function createAppServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'SAVIE Bibliographic & Legal Content Server',
      googleBooksKeyConfigured: Boolean(GOOGLE_BOOKS_API_KEY),
    });
  });

  // 1. Unified Search across Open Library + Google Books
  app.get('/api/books/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    const title = String(req.query.title || '').trim();
    const author = String(req.query.author || '').trim();
    const isbn = normalizeIsbn(String(req.query.isbn || ''));
    const language = String(req.query.language || '').trim();
    const publisher = String(req.query.publisher || '').trim();
    const publishedYear = String(req.query.publishedYear || '').trim();

    if (!q && !title && !author && !isbn) {
      res.status(400).json({ error: 'Cần nhập từ khóa, tên sách, tác giả hoặc ISBN để tìm kiếm.' });
      return;
    }

    const olParams = new URLSearchParams();
    if (isbn) olParams.set('isbn', isbn);
    else {
      if (q) olParams.set('q', q);
      if (title) olParams.set('title', title);
      if (author) olParams.set('author', author);
    }
    olParams.set('limit', '10');
    olParams.set(
      'fields',
      'key,title,author_name,first_publish_year,publish_year,publisher,isbn,language,cover_i,number_of_pages_median,subject'
    );

    const gbParts: string[] = [];
    if (isbn) gbParts.push(`isbn:${isbn}`);
    else {
      if (title) gbParts.push(`intitle:${title}`);
      if (author) gbParts.push(`inauthor:${author}`);
      if (q && !title && !author) gbParts.push(q);
    }
    const gbParams = new URLSearchParams({
      q: gbParts.join(' '),
      maxResults: '10',
      printType: 'books',
    });
    if (GOOGLE_BOOKS_API_KEY) {
      gbParams.set('key', GOOGLE_BOOKS_API_KEY);
    }

    const [olRes, gbRes] = await Promise.all([
      fetchExternalJson<OpenLibrarySearchResponse>(
        `https://openlibrary.org/search.json?${olParams.toString()}`
      ),
      fetchExternalJson<GoogleBooksVolumesResponse>(
        `https://www.googleapis.com/books/v1/volumes?${gbParams.toString()}`
      ),
    ]);

    const candidates: NormalizedCandidateEdition[] = [];

    if (olRes.ok && olRes.data?.docs) {
      for (const doc of olRes.data.docs) {
        const isbns = Array.isArray(doc.isbn) ? doc.isbn : [];
        const isbn13 = isbns.find((x) => normalizeIsbn(x).length === 13) || '';
        const isbn10 = isbns.find((x) => normalizeIsbn(x).length === 10) || '';
        const coverUrl = doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`
          : isbn13
            ? `https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false`
            : null;
        const docTitle = doc.title || '';
        const docAuthors = doc.author_name || [];
        const docPub = doc.publisher?.[0] || '';
        const docYear = doc.first_publish_year
          ? String(doc.first_publish_year)
          : doc.publish_year?.[0]
            ? String(doc.publish_year[0])
            : '';
        const docLang = doc.language?.[0] || '';
        const workKey = doc.key || null;

        candidates.push({
          id: `ol:${workKey || docTitle}:${isbn13 || isbn10 || doc.cover_i || 'x'}`,
          provider: 'Open Library',
          workKey,
          workTitle: docTitle,
          authors: docAuthors,
          editionLabel: [docPub, docYear].filter(Boolean).join(' · ') || 'Open Library Record',
          isbn10,
          isbn13,
          publisher: docPub,
          publishedYear: docYear,
          language: docLang,
          pageCount: doc.number_of_pages_median || null,
          dimensions: '',
          description: '',
          categories: Array.isArray(doc.subject) ? doc.subject.slice(0, 6) : [],
          coverUrl,
          coverProvider: coverUrl ? 'Open Library Covers API' : '',
          dataSourceUrl: workKey
            ? `https://openlibrary.org${workKey}`
            : 'https://openlibrary.org',
        });
      }
    }

    if (gbRes.ok && gbRes.data?.items) {
      for (const item of gbRes.data.items) {
        const v = item.volumeInfo;
        if (!v?.title) continue;
        const ids = v.industryIdentifiers || [];
        const isbn13 =
          ids.find((i) => i.type === 'ISBN_13')?.identifier || '';
        const isbn10 =
          ids.find((i) => i.type === 'ISBN_10')?.identifier || '';
        const coverUrl = pickBestGoogleCover(v.imageLinks);
        candidates.push({
          id: `gb:${item.id || v.title}`,
          provider: 'Google Books',
          workKey: null,
          workTitle: v.title,
          authors: v.authors || [],
          editionLabel: [v.publisher, v.publishedDate?.slice(0, 4)]
            .filter(Boolean)
            .join(' · ') || 'Google Books Edition',
          isbn10,
          isbn13,
          publisher: v.publisher || '',
          publishedYear: v.publishedDate ? v.publishedDate.slice(0, 4) : '',
          language: v.language || '',
          pageCount: v.pageCount || null,
          dimensions: formatGoogleDimensions(v.dimensions),
          description: v.description || '',
          categories: v.categories || [],
          coverUrl,
          coverProvider: coverUrl ? 'Google Books API' : '',
          dataSourceUrl: v.infoLink || v.previewLink || `https://books.google.com/books?id=${item.id}`,
        });
      }
    }

    const matchQueryTitle = title || q;
    const scored = candidates.map((c) => {
      const evaluation = evaluateEditionMatch(
        {
          title: matchQueryTitle,
          author,
          isbn,
          language,
          publisher,
          publishedYear,
        },
        {
          title: c.workTitle,
          authors: c.authors,
          isbn10: c.isbn10,
          isbn13: c.isbn13,
          language: c.language,
          publisher: c.publisher,
          publishedYear: c.publishedYear,
          coverUrl: c.coverUrl,
        }
      );
      return {
        ...c,
        matchScore: evaluation.score,
        matchedFields: evaluation.matchedFields,
        matchReason: evaluation.reason,
      };
    });

    scored.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));

    res.json({
      query: { q, title, author, isbn },
      providers: {
        openLibrary: { ok: olRes.ok, status: olRes.status, error: olRes.error || null },
        googleBooks: { ok: gbRes.ok, status: gbRes.status, error: gbRes.error || null },
      },
      results: scored,
    });
  });

  // 2. Fetch all distinct editions for an Open Library Work
  app.get('/api/books/editions', async (req: Request, res: Response) => {
    const rawKey = String(req.query.workKey || '').trim();
    const match = rawKey.match(/^\/?works\/(OL\d+W)$/i);
    if (!match) {
      res.status(400).json({ error: 'Mã tác phẩm Open Library không hợp lệ (ví dụ /works/OL10263W).' });
      return;
    }
    const olWorkPath = `/works/${match[1]}`;
    const [workRes, edRes] = await Promise.all([
      fetchExternalJson<{
        title?: string;
        description?: string | { value?: string };
        subjects?: string[];
      }>(`https://openlibrary.org${olWorkPath}.json`),
      fetchExternalJson<{
        entries?: Array<{
          key?: string;
          title?: string;
          publishers?: string[];
          publish_date?: string;
          isbn_10?: string[];
          isbn_13?: string[];
          languages?: Array<{ key?: string }>;
          number_of_pages?: number;
          physical_dimensions?: string;
          covers?: number[];
        }>;
      }>(`https://openlibrary.org${olWorkPath}/editions.json?limit=25`),
    ]);

    if (!edRes.ok || !edRes.data) {
      res.status(edRes.status || 502).json({ error: edRes.error || 'Không thể tải danh sách ấn bản.' });
      return;
    }

    const editions = (edRes.data.entries || []).map((ed) => {
      const isbn13 = ed.isbn_13?.[0] || '';
      const isbn10 = ed.isbn_10?.[0] || '';
      const coverId = ed.covers?.find((id) => id > 0);
      const langCode = ed.languages?.[0]?.key?.split('/').pop() || '';
      const coverUrl = coverId
        ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg?default=false`
        : isbn13
          ? `https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false`
          : null;

      return {
        id: ed.key || `${olWorkPath}:${isbn13 || isbn10 || coverId || Math.random()}`,
        editionLabel: [ed.publishers?.[0], ed.publish_date, langCode.toUpperCase()]
          .filter(Boolean)
          .join(' · '),
        title: ed.title || workRes.data?.title || '',
        isbn10,
        isbn13,
        publisher: ed.publishers?.[0] || '',
        publishedYear: (ed.publish_date || '').match(/\d{4}/)?.[0] || ed.publish_date || '',
        language: langCode,
        pageCount: ed.number_of_pages || null,
        dimensions: ed.physical_dimensions || '',
        coverUrl,
        coverProvider: coverUrl ? 'Open Library Covers API' : '',
        dataProvider: 'Open Library Editions API',
        dataSourceUrl: ed.key ? `https://openlibrary.org${ed.key}` : `https://openlibrary.org${olWorkPath}`,
      };
    });

    const rawDesc = workRes.data?.description;
    const workDescription =
      typeof rawDesc === 'string' ? rawDesc : rawDesc?.value || '';

    res.json({
      workKey: olWorkPath,
      workTitle: workRes.data?.title || '',
      description: workDescription,
      subjects: workRes.data?.subjects?.slice(0, 10) || [],
      editions,
    });
  });

  // 3. Edition-Matched Cover Verification Endpoint (checks exact match + live image reachability)
  app.post('/api/books/verify-cover', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      title?: string;
      author?: string;
      isbn?: string;
      language?: string;
      publisher?: string;
      publishedYear?: string;
      candidateCoverUrl?: string;
      candidates?: Array<{
        title?: string;
        authors?: string[];
        isbn10?: string;
        isbn13?: string;
        language?: string;
        publisher?: string;
        publishedYear?: string;
        coverUrl?: string;
        coverProvider?: string;
        dataSourceUrl?: string;
      }>;
    };

    if (!body.title && !body.isbn && !body.candidateCoverUrl) {
      res.status(400).json({ error: 'Thiếu thông tin tác phẩm hoặc URL bìa để xác minh.' });
      return;
    }

    // Direct cover check mode when candidateCoverUrl is explicitly verified against edition criteria
    const candidates = Array.isArray(body.candidates) ? [...body.candidates] : [];
    if (body.candidateCoverUrl && candidates.length === 0) {
      candidates.push({
        title: body.title || '',
        authors: body.author ? [body.author] : [],
        isbn13: normalizeIsbn(body.isbn).length === 13 ? normalizeIsbn(body.isbn) : '',
        isbn10: normalizeIsbn(body.isbn).length === 10 ? normalizeIsbn(body.isbn) : '',
        language: body.language,
        publisher: body.publisher,
        publishedYear: body.publishedYear,
        coverUrl: body.candidateCoverUrl,
        coverProvider: 'Verified External Source',
      });
    }

    for (const candidate of candidates) {
      if (!candidate.coverUrl) continue;
      const evalResult = evaluateEditionMatch(
        {
          title: body.title || '',
          author: body.author,
          isbn: body.isbn,
          language: body.language,
          publisher: body.publisher,
          publishedYear: body.publishedYear,
        },
        {
          title: candidate.title || body.title || '',
          authors: candidate.authors || [],
          isbn10: candidate.isbn10,
          isbn13: candidate.isbn13,
          language: candidate.language,
          publisher: candidate.publisher,
          publishedYear: candidate.publishedYear,
          coverUrl: candidate.coverUrl,
        }
      );

      if (!evalResult.accepted) continue;

      const probe = await probeCoverReachability(candidate.coverUrl);
      if (probe.reachable) {
        res.json({
          coverStatus: 'verified',
          verified: true,
          coverUrl: probe.finalUrl,
          proxyCoverUrl: `/api/books/cover-proxy?url=${encodeURIComponent(probe.finalUrl)}`,
          coverProvider: candidate.coverProvider || 'Open Library / Google Books',
          dataSourceUrl: candidate.dataSourceUrl || probe.finalUrl,
          byteSize: probe.byteSize,
          contentType: probe.contentType,
          evaluation: evalResult,
        });
        return;
      }
    }

    res.json({
      coverStatus: 'unverified',
      verified: false,
      coverUrl: null,
      proxyCoverUrl: null,
      reason: 'Không tìm thấy ảnh bìa đạt chuẩn khớp ấn bản và truy cập hợp lệ.',
    });
  });

  // 4. CORS-Safe Cover Image Proxy for Three.js WebGL Textures & Verified Covers
  app.get('/api/books/cover-proxy', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    const safe = parseSafeExternalUrl(rawUrl);
    if (!safe) {
      res.status(400).json({ error: 'URL ảnh bìa không nằm trong danh sách nguồn sách được phép.' });
      return;
    }
    try {
      const upstream = await fetch(safe.toString(), {
        redirect: 'follow',
        headers: { 'User-Agent': 'SAVIE-CoverProxy/2.3' },
        signal: AbortSignal.timeout(8000),
      });
      const finalSafe = parseSafeExternalUrl(upstream.url);
      if (!finalSafe) {
        res.status(403).json({ error: 'Redirect tới miền không được phép.' });
        return;
      }
      const ctype = (upstream.headers.get('content-type') || '').toLowerCase();
      if (!upstream.ok || !ctype.startsWith('image/')) {
        res.status(404).json({ error: 'Ảnh bìa không khả dụng tại nguồn gốc.' });
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.byteLength < 900 || buf.byteLength > 10 * 1024 * 1024) {
        res.status(422).json({ error: 'Kích thước ảnh bìa không hợp lệ hoặc ảnh trống.' });
        return;
      }
      res.setHeader('Content-Type', ctype);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(502).json({ error: 'Không thể tải ảnh bìa từ nguồn xuất bản.' });
    }
  });

  // 5. Project Gutenberg Public-Domain Search (Gutendex + fast Open Library full-text fallback)
  app.get('/api/books/gutenberg/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.status(400).json({ error: 'Vui lòng nhập từ khóa tìm kiếm Project Gutenberg.' });
      return;
    }

    const cacheKey = `gb-search:${q.toLowerCase()}`;
    const cached = readCache<{ count: number; results: unknown[] }>(searchCache, cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const gutendexUrl = `https://gutendex.com/books/?search=${encodeURIComponent(q)}`;
    const olUrl = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&fields=key,title,author_name,language,subject,id_project_gutenberg,cover_i&limit=12`;

    const [gutendexRes, olRes] = await Promise.all([
      fetchExternalJson<{
        results?: Array<{
          id: number;
          title: string;
          authors: Array<{ name: string }>;
          subjects: string[];
          languages: string[];
          copyright: boolean;
          formats: Record<string, string>;
        }>;
      }>(gutendexUrl, 9000),
      fetchExternalJson<{
        docs?: Array<{
          title?: string;
          author_name?: string[];
          language?: string[];
          subject?: string[];
          id_project_gutenberg?: string[];
          cover_i?: number;
        }>;
      }>(olUrl, 7000),
    ]);

    const seenIds = new Set<number>();
    const items: Array<{
      gutenbergId: number;
      title: string;
      authors: string[];
      languages: string[];
      subjects: string[];
      copyrightFree: boolean;
      coverUrl: string | null;
      htmlUrl: string | null;
      textUrl: string | null;
      epubUrl: string | null;
      sourcePageUrl: string;
    }> = [];

    if (gutendexRes.ok && gutendexRes.data?.results) {
      for (const item of gutendexRes.data.results) {
        if (item.copyright !== false || seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        const formats = item.formats || {};
        items.push({
          gutenbergId: item.id,
          title: item.title,
          authors: item.authors.map((a) => a.name),
          languages: item.languages,
          subjects: item.subjects.slice(0, 6),
          copyrightFree: true,
          coverUrl: formats['image/jpeg'] || `https://www.gutenberg.org/cache/epub/${item.id}/pg${item.id}.cover.medium.jpg`,
          htmlUrl:
            formats['text/html'] ||
            formats['text/html; charset=utf-8'] ||
            Object.entries(formats).find(([k]) => k.startsWith('text/html'))?.[1] ||
            null,
          textUrl:
            formats['text/plain; charset=utf-8'] ||
            formats['text/plain; charset=us-ascii'] ||
            Object.entries(formats).find(([k]) => k.startsWith('text/plain'))?.[1] ||
            null,
          epubUrl: formats['application/epub+zip'] || null,
          sourcePageUrl: `https://www.gutenberg.org/ebooks/${item.id}`,
        });
      }
    }

    if (olRes.ok && olRes.data?.docs) {
      for (const doc of olRes.data.docs) {
        const gIds = Array.isArray(doc.id_project_gutenberg) ? doc.id_project_gutenberg : [];
        for (const rawId of gIds) {
          const gId = Number(rawId);
          if (!Number.isInteger(gId) || gId <= 0 || seenIds.has(gId)) continue;
          seenIds.add(gId);
          items.push({
            gutenbergId: gId,
            title: doc.title || `Gutenberg #${gId}`,
            authors: doc.author_name || [],
            languages: doc.language || ['en'],
            subjects: (doc.subject || []).slice(0, 6),
            copyrightFree: true,
            coverUrl: doc.cover_i
              ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`
              : `https://www.gutenberg.org/cache/epub/${gId}/pg${gId}.cover.medium.jpg`,
            htmlUrl: `https://www.gutenberg.org/cache/epub/${gId}/pg${gId}-images.html`,
            textUrl: `https://www.gutenberg.org/cache/epub/${gId}/pg${gId}.txt`,
            epubUrl: `https://www.gutenberg.org/ebooks/${gId}.epub3.images`,
            sourcePageUrl: `https://www.gutenberg.org/ebooks/${gId}`,
          });
        }
      }
    }

    if (items.length === 0 && !gutendexRes.ok && !olRes.ok) {
      res.status(502).json({ error: gutendexRes.error || olRes.error || 'Không thể kết nối kho sách Public Domain.' });
      return;
    }

    const payload = { count: items.length, results: items };
    writeCache(searchCache, cacheKey, payload);
    res.json(payload);
  });

  // 6. Import Legal Public-Domain Book Content & Split Chapters (Fast Gutenberg RDF + HTML/TXT, Gutendex fallback)
  app.post('/api/books/gutenberg/import', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      gutenbergId?: number;
      sourceUrl?: string;
    };

    const gId = Number(body.gutenbergId || 0);
    if (!Number.isInteger(gId) || gId <= 0) {
      res.status(400).json({ error: 'Mã sách Project Gutenberg không hợp lệ.' });
      return;
    }

    const cached = readCache<Record<string, unknown>>(gutenbergImportCache, gId);
    if (cached && !body.sourceUrl) {
      res.json(cached);
      return;
    }

    let meta: {
      title: string;
      authors: string[];
      languages: string[];
      subjects: string[];
      publicDomain: boolean;
      htmlUrl: string | null;
      textUrl: string | null;
      coverUrl: string | null;
    } | null = null;

    // Primary: fast official Project Gutenberg RDF (~0.6s)
    try {
      const rdfUrl = parseSafeExternalUrl(`https://www.gutenberg.org/cache/epub/${gId}/pg${gId}.rdf`);
      if (rdfUrl) {
        const rdfRes = await fetch(rdfUrl.toString(), {
          headers: { 'User-Agent': 'SAVIE-LegalImporter/2.3' },
          signal: AbortSignal.timeout(7000),
        });
        if (rdfRes.ok) {
          const rdfText = await rdfRes.text();
          meta = parseGutenbergRdfMetadata(rdfText, gId);
        }
      }
    } catch {
      // Fall through to Gutendex fallback
    }

    if (!meta) {
      const metaRes = await fetchExternalJson<{
        id: number;
        title: string;
        authors: Array<{ name: string }>;
        languages: string[];
        subjects: string[];
        copyright: boolean;
        formats: Record<string, string>;
      }>(`https://gutendex.com/books/${gId}`, 12000);

      if (!metaRes.ok || !metaRes.data) {
        res.status(metaRes.status || 502).json({
          error: metaRes.error || 'Không tìm thấy tác phẩm trên Project Gutenberg.',
        });
        return;
      }

      const formats = metaRes.data.formats || {};
      meta = {
        title: metaRes.data.title,
        authors: metaRes.data.authors.map((a) => a.name),
        languages: metaRes.data.languages,
        subjects: metaRes.data.subjects.slice(0, 8),
        publicDomain: metaRes.data.copyright === false,
        htmlUrl:
          formats['text/html'] ||
          formats['text/html; charset=utf-8'] ||
          Object.entries(formats).find(([k]) => k.startsWith('text/html'))?.[1] ||
          null,
        textUrl:
          formats['text/plain; charset=utf-8'] ||
          formats['text/plain; charset=us-ascii'] ||
          Object.entries(formats).find(([k]) => k.startsWith('text/plain'))?.[1] ||
          null,
        coverUrl: formats['image/jpeg'] || null,
      };
    }

    if (!meta.publicDomain) {
      res.status(403).json({
        error: 'Tác phẩm này không xác nhận Public Domain trên Project Gutenberg, hệ thống từ chối nhập toàn văn.',
      });
      return;
    }

    const candidatesToTry = [
      body.sourceUrl && parseSafeExternalUrl(body.sourceUrl)?.toString(),
      meta.htmlUrl,
      `https://www.gutenberg.org/cache/epub/${gId}/pg${gId}.html`,
      meta.textUrl,
      `https://www.gutenberg.org/files/${gId}/${gId}-0.txt`,
    ].filter((u): u is string => Boolean(u && parseSafeExternalUrl(u)));

    let rawContent = '';
    let usedUrl = '';
    let usedContentType = '';

    for (const candidateUrl of candidatesToTry) {
      try {
        const contentRes = await fetch(candidateUrl, {
          redirect: 'follow',
          headers: { 'User-Agent': 'SAVIE-LegalImporter/2.3' },
          signal: AbortSignal.timeout(10000),
        });
        if (!contentRes.ok) continue;
        const text = await contentRes.text();
        if (text.length > 8 * 1024 * 1024 || text.length < 300) continue;
        rawContent = text;
        usedUrl = candidateUrl;
        usedContentType = (contentRes.headers.get('content-type') || '').toLowerCase();
        break;
      } catch {
        // try next legal candidate URL
      }
    }

    if (!rawContent) {
      res.status(502).json({ error: 'Không thể tải toàn văn HTML/TXT từ Project Gutenberg cho tác phẩm này.' });
      return;
    }

    const isHtml = usedContentType.includes('html') || usedUrl.toLowerCase().includes('.htm');
    const parsed = isHtml
      ? parseLegalHtmlToChapters(rawContent, `https://www.gutenberg.org/ebooks/${gId}`)
      : parseLegalPlainTextToChapters(rawContent, `https://www.gutenberg.org/ebooks/${gId}`);

    const coverProbe = meta.coverUrl ? await probeCoverReachability(meta.coverUrl) : null;

    const payload = {
      gutenbergId: gId,
      title: meta.title,
      authors: meta.authors,
      languages: meta.languages,
      subjects: meta.subjects,
      coverUrl: coverProbe?.reachable ? coverProbe.finalUrl : null,
      sourceUrl: `https://www.gutenberg.org/ebooks/${gId}`,
      chapters: parsed.chapters,
      totalWords: parsed.totalWords,
      estimatedPageCount: parsed.estimatedPageCount,
      strippedBoilerplate: parsed.strippedBoilerplate,
    };
    writeCache(gutenbergImportCache, gId, payload);
    res.json(payload);
  });

  // Mount Vite dev middleware or serve static production build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SAVIE] Server listening on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

void createAppServer();
