import JSZip from 'jszip';
import DOMPurify from 'dompurify';
import type { SavieChapter } from '../types/savie';

export interface ParsedEpubResult {
  title?: string;
  author?: string;
  publisher?: string;
  language?: string;
  description?: string;
  coverBlob: Blob | null;
  coverDataUrl: string | null;
  chapters: SavieChapter[];
  estimatedPageCount: number;
}

function resolveZipPath(baseDir: string, relativePath: string): string {
  const cleanRel = relativePath.split('#')[0].trim();
  if (!baseDir) return cleanRel.replace(/^\/+/, '');
  const parts = `${baseDir}/${cleanRel}`.split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

function extractParagraphsFromHtml(rawHtml: string, fallbackTitle: string): {
  title: string;
  paragraphs: string[];
  sanitizedHtml: string;
} {
  const sanitized = DOMPurify.sanitize(rawHtml, {
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });

  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitized, 'text/html');

  const headingEl = doc.querySelector('h1, h2, h3, title');
  const headingText = headingEl?.textContent?.trim();
  const title = headingText && headingText.length <= 120 ? headingText : fallbackTitle;

  const blocks = Array.from(
    doc.body.querySelectorAll('p, h1, h2, h3, h4, li, blockquote, pre')
  );
  const paragraphs: string[] = [];

  for (const el of blocks) {
    const text = el.textContent?.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (text === headingText && el === headingEl) continue;
    if (!paragraphs.includes(text)) {
      paragraphs.push(text);
    }
  }

  if (paragraphs.length === 0) {
    const fallbackText = doc.body.textContent?.replace(/\s+/g, ' ').trim();
    if (fallbackText) {
      const chunks = fallbackText.match(/.{1,420}(\s|$)/g) || [fallbackText];
      chunks.forEach((c) => {
        const t = c.trim();
        if (t) paragraphs.push(t);
      });
    }
  }

  return {
    title,
    paragraphs,
    sanitizedHtml: doc.body.innerHTML,
  };
}

export async function parseEpubBuffer(buffer: ArrayBuffer): Promise<ParsedEpubResult> {
  const zip = await JSZip.loadAsync(buffer);
  const parser = new DOMParser();

  // 1. Locate OPF path via META-INF/container.xml
  let opfPath = '';
  const containerFile = zip.file('META-INF/container.xml');
  if (containerFile) {
    const containerXml = await containerFile.async('text');
    const containerDoc = parser.parseFromString(containerXml, 'application/xml');
    const rootfile = containerDoc.querySelector('rootfile');
    opfPath = rootfile?.getAttribute('full-path') || '';
  }

  if (!opfPath) {
    const opfCandidate = Object.keys(zip.files).find((name) => name.toLowerCase().endsWith('.opf'));
    if (!opfCandidate) {
      throw new Error('Tệp EPUB không hợp lệ (không tìm thấy tệp định nghĩa OPF).');
    }
    opfPath = opfCandidate;
  }

  const opfFile = zip.file(opfPath);
  if (!opfFile) {
    throw new Error('Không thể đọc dữ liệu mục lục EPUB.');
  }

  const opfXml = await opfFile.async('text');
  const opfDoc = parser.parseFromString(opfXml, 'application/xml');
  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';

  const getDcText = (tag: string): string | undefined => {
    const el =
      opfDoc.getElementsByTagName(`dc:${tag}`)[0] ||
      opfDoc.getElementsByTagName(tag)[0] ||
      opfDoc.querySelector(tag);
    const val = el?.textContent?.trim();
    return val || undefined;
  };

  const title = getDcText('title');
  const author = getDcText('creator');
  const publisher = getDcText('publisher');
  const language = getDcText('language');
  const description = getDcText('description');

  // 2. Build manifest lookup
  const manifestById = new Map<
    string,
    { href: string; mediaType: string; properties: string }
  >();
  const manifestItems = Array.from(opfDoc.querySelectorAll('manifest > item'));
  let coverIdFromMeta: string | null = null;

  const metaCover = opfDoc.querySelector('metadata > meta[name="cover"]');
  if (metaCover) {
    coverIdFromMeta = metaCover.getAttribute('content');
  }

  let coverHref: string | null = null;
  for (const item of manifestItems) {
    const id = item.getAttribute('id') || '';
    const href = item.getAttribute('href') || '';
    const mediaType = item.getAttribute('media-type') || '';
    const properties = item.getAttribute('properties') || '';
    manifestById.set(id, { href, mediaType, properties });

    if (
      !coverHref &&
      (properties.includes('cover-image') ||
        (coverIdFromMeta && id === coverIdFromMeta)) &&
      mediaType.startsWith('image/')
    ) {
      coverHref = href;
    }
  }

  // Fallback cover detection if metadata omitted explicit marker
  if (!coverHref) {
    for (const [, item] of manifestById.entries()) {
      if (
        item.mediaType.startsWith('image/') &&
        /cover/i.test(item.href)
      ) {
        coverHref = item.href;
        break;
      }
    }
  }

  let coverBlob: Blob | null = null;
  let coverDataUrl: string | null = null;
  if (coverHref) {
    const fullCoverPath = resolveZipPath(opfDir, decodeURIComponent(coverHref));
    const coverEntry = zip.file(fullCoverPath);
    if (coverEntry) {
      try {
        coverBlob = await coverEntry.async('blob');
        coverDataUrl = await new Promise<string | null>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(coverBlob!);
        });
      } catch {
        coverBlob = null;
        coverDataUrl = null;
      }
    }
  }

  // 3. Extract chapters following OPF spine order
  const spineRefs = Array.from(opfDoc.querySelectorAll('spine > itemref'));
  const chapters: SavieChapter[] = [];

  for (let i = 0; i < spineRefs.length; i++) {
    const idref = spineRefs[i].getAttribute('idref');
    if (!idref) continue;
    const item = manifestById.get(idref);
    if (!item) continue;
    if (!/(xhtml|html|xml)/i.test(item.mediaType) && !/\.(x?html?)$/i.test(item.href)) {
      continue;
    }

    const fullChapterPath = resolveZipPath(opfDir, decodeURIComponent(item.href));
    const entry = zip.file(fullChapterPath);
    if (!entry) continue;

    const rawHtml = await entry.async('text');
    const parsed = extractParagraphsFromHtml(rawHtml, `Chương ${chapters.length + 1}`);
    if (parsed.paragraphs.length > 0) {
      chapters.push({
        title: parsed.title,
        content: parsed.paragraphs,
        html: parsed.sanitizedHtml,
      });
    }
  }

  if (chapters.length === 0) {
    throw new Error('Không trích xuất được nội dung chương đọc từ tệp EPUB này.');
  }

  const totalChars = chapters.reduce(
    (sum, ch) => sum + ch.content.reduce((acc, p) => acc + p.length, 0),
    0
  );
  const estimatedPageCount = Math.max(chapters.length, Math.ceil(totalChars / 950));

  return {
    title,
    author,
    publisher,
    language,
    description,
    coverBlob,
    coverDataUrl,
    chapters,
    estimatedPageCount,
  };
}
