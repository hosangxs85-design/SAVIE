import type { SavieChapter, SavieChapterSubsection } from '../types/savie';

export interface ParsedLegalTextResult {
  chapters: SavieChapter[];
  totalWords: number;
  estimatedPageCount: number;
  strippedBoilerplate: boolean;
}

const PART_PATTERN =
  /^(?:PHẦN|Phần|PART|Part|BOOK|Book|QUYỂN|Quyển|TẬP|Tập)\s+(?:[IVXLCDM]+|\d+|MỘT|HAI|BA|BỐN|NĂM|ONE|TWO|THREE|FOUR|FIVE)\b.*$/i;

const CHAPTER_PATTERN =
  /^(?:CHƯƠNG|Chương|CHAPTER|Chapter|HỒI|Hồi|MỤC|Mục|PHỤ LỤC|Phụ lục|LỜI TỰA|Lời tựa|LỜI MỞ ĐẦU|Lời mở đầu|PROLOGUE|Prologue|EPILOGUE|Epilogue|INTRODUCTION|Introduction)\b(?:\s+[^\n]{0,80})?$/i;

const ROMAN_HEADING_PATTERN = /^(?:[IVXLCDM]{1,6})\.\s+[^\n]{2,90}$/;

const SUBSECTION_PATTERN =
  /^(?:Section\s+\d+(?:\.\d+)?|§\s*\d+(?:\.\d+)?|Mục\s+\d+(?:\.\d+)?|\d+\.\d+)(?:[:.]\s*|\s+-\s+)[^\n]{2,100}$/i;

export function stripProjectGutenbergBoilerplate(raw: string): {
  cleaned: string;
  stripped: boolean;
} {
  let text = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  let stripped = false;

  const startMatch = text.match(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i);
  if (startMatch && startMatch.index !== undefined) {
    text = text.slice(startMatch.index + startMatch[0].length);
    stripped = true;
  }

  const endMatch = text.match(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i);
  if (endMatch && endMatch.index !== undefined) {
    text = text.slice(0, endMatch.index);
    stripped = true;
  }

  return { cleaned: text.trim(), stripped };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&hellip;/gi, '…')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

/**
 * Extracts structured Parts, Chapters, Subsections, Paragraphs, and Footnotes
 * from a legal HTML document (e.g. Project Gutenberg HTML or publisher HTML)
 * without altering original prose or inventing chapters.
 */
export function parseLegalHtmlToChapters(
  rawHtml: string,
  sourceUrl?: string | null
): ParsedLegalTextResult {
  const { cleaned, stripped } = stripProjectGutenbergBoilerplate(rawHtml);

  // Remove non-reading blocks completely without touching inner chapter <div class="chapter"> content
  const safeBody = cleaned
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/<header[^>]*pg-boilerplate[\s\S]*?<\/header>/gi, '')
    .replace(/<footer[^>]*pg-boilerplate[\s\S]*?<\/footer>/gi, '')
    .replace(/<table[\s\S]*?<\/table>/gi, '');

  const blockRegex = /<(h1|h2|h3|h4|p|blockquote|li)\b([^>]*)>([\s\S]*?)<\/\1>/gi;

  const chapters: SavieChapter[] = [];
  let currentPart = '';
  let currentChapter: SavieChapter | null = null;

  const ensureChapter = (titleFallback: string): SavieChapter => {
    if (!currentChapter) {
      currentChapter = {
        order: chapters.length + 1,
        partTitle: currentPart || undefined,
        title: titleFallback,
        subsections: [],
        content: [],
        footnotes: [],
        sourceUrl: sourceUrl || null,
        contentKind: 'full_text',
      };
      chapters.push(currentChapter);
    }
    return currentChapter;
  };

  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(safeBody)) !== null) {
    const tag = match[1].toLowerCase();
    const attrs = match[2] || '';
    const innerHtml = match[3] || '';
    const plain = decodeHtmlEntities(innerHtml.replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();

    if (!plain || plain.length < 2) continue;
    if (/gutenberg/i.test(plain) && plain.length < 220 && /license|ebook|header|produced by|updated edition/i.test(plain)) {
      continue;
    }

    const isFootnote =
      /footnote|endnote|fnanchor/i.test(attrs) || /^\[\d+\]/.test(plain);

    if (tag === 'h1' || (tag === 'h2' && PART_PATTERN.test(plain))) {
      if (PART_PATTERN.test(plain)) {
        currentPart = plain;
        continue;
      }
      if (plain.length <= 140) {
        currentChapter = {
          order: chapters.length + 1,
          partTitle: currentPart || undefined,
          title: plain,
          subsections: [],
          content: [],
          footnotes: [],
          sourceUrl: sourceUrl || null,
          contentKind: 'full_text',
        };
        chapters.push(currentChapter);
        continue;
      }
    }

    if (tag === 'h2' || (tag === 'h3' && CHAPTER_PATTERN.test(plain))) {
      if (/^contents$/i.test(plain)) continue;
      if (plain.length <= 140) {
        currentChapter = {
          order: chapters.length + 1,
          partTitle: currentPart || undefined,
          title: plain,
          subsections: [],
          content: [],
          footnotes: [],
          sourceUrl: sourceUrl || null,
          contentKind: 'full_text',
        };
        chapters.push(currentChapter);
        continue;
      }
    }

    if (tag === 'h3' || tag === 'h4') {
      const target = ensureChapter('Mục mở đầu');
      const sub: SavieChapterSubsection = { title: plain };
      target.subsections = [...(target.subsections || []), sub];
      target.content.push(`— ${plain} —`);
      continue;
    }

    const target = ensureChapter('Nội dung nguyên tác');
    if (isFootnote) {
      target.footnotes = [...(target.footnotes || []), plain];
    } else {
      target.content.push(plain);
    }
  }

  const nonEmptyChapters = chapters
    .filter((ch) => ch.content.length > 0)
    .map((ch, idx) => ({ ...ch, order: idx + 1 }));

  if (nonEmptyChapters.length === 0) {
    const plainFallback = decodeHtmlEntities(safeBody.replace(/<[^>]+>/g, '\n'));
    return parseLegalPlainTextToChapters(plainFallback, sourceUrl);
  }

  return finalizeChapterMetrics(nonEmptyChapters, stripped);
}

/**
 * Splits verified plain-text works (e.g. UTF-8 TXT from Project Gutenberg or licensed HTML/TXT)
 * into structured Parts, Chapters, Subsections, Paragraphs, and Footnotes.
 */
export function parseLegalPlainTextToChapters(
  rawText: string,
  sourceUrl?: string | null
): ParsedLegalTextResult {
  const { cleaned, stripped } = stripProjectGutenbergBoilerplate(rawText);
  const rawBlocks = cleaned
    .split(/\n{2,}/)
    .flatMap((chunk) => {
      const lines = chunk
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return [];
      const out: string[] = [];
      let buf: string[] = [];
      for (const line of lines) {
        const isHeadingLine =
          PART_PATTERN.test(line) ||
          CHAPTER_PATTERN.test(line) ||
          ROMAN_HEADING_PATTERN.test(line) ||
          SUBSECTION_PATTERN.test(line) ||
          /^\[\d+\]/.test(line) ||
          /^(?:Footnotes?|Ghi chú)\s*:?$/i.test(line);
        if (isHeadingLine) {
          if (buf.length > 0) {
            out.push(buf.join(' ').replace(/\s+/g, ' ').trim());
            buf = [];
          }
          out.push(line);
        } else {
          buf.push(line);
        }
      }
      if (buf.length > 0) {
        out.push(buf.join(' ').replace(/\s+/g, ' ').trim());
      }
      return out;
    })
    .filter(Boolean);

  const chapters: SavieChapter[] = [];
  let currentPart = '';
  let currentChapter: SavieChapter | null = null;

  const ensureChapter = (titleFallback: string): SavieChapter => {
    if (!currentChapter) {
      currentChapter = {
        order: chapters.length + 1,
        partTitle: currentPart || undefined,
        title: titleFallback,
        subsections: [],
        content: [],
        footnotes: [],
        sourceUrl: sourceUrl || null,
        contentKind: 'full_text',
      };
      chapters.push(currentChapter);
    }
    return currentChapter;
  };

  for (const block of rawBlocks) {
    if (PART_PATTERN.test(block) && block.length <= 120) {
      currentPart = block;
      continue;
    }

    if (
      (CHAPTER_PATTERN.test(block) || ROMAN_HEADING_PATTERN.test(block)) &&
      block.length <= 140
    ) {
      currentChapter = {
        order: chapters.length + 1,
        partTitle: currentPart || undefined,
        title: block,
        subsections: [],
        content: [],
        footnotes: [],
        sourceUrl: sourceUrl || null,
        contentKind: 'full_text',
      };
      chapters.push(currentChapter);
      continue;
    }

    if (SUBSECTION_PATTERN.test(block) && block.length <= 120) {
      const target = ensureChapter('Mục mở đầu');
      target.subsections = [...(target.subsections || []), { title: block }];
      target.content.push(`— ${block} —`);
      continue;
    }

    if (/^(?:Footnotes?|Ghi chú)\s*:?$/i.test(block)) {
      continue;
    }

    const target = ensureChapter('Nội dung nguyên tác');
    if (/^\[\d+\]/.test(block) || /^Ghi chú\s*\d*:/i.test(block)) {
      target.footnotes = [...(target.footnotes || []), block];
    } else {
      target.content.push(block);
    }
  }

  const nonEmpty = chapters
    .filter((ch) => ch.content.length > 0)
    .map((ch, idx) => ({ ...ch, order: idx + 1 }));

  return finalizeChapterMetrics(nonEmpty, stripped);
}

function finalizeChapterMetrics(
  chapters: SavieChapter[],
  strippedBoilerplate: boolean
): ParsedLegalTextResult {
  let runningPage = 1;
  let totalWords = 0;

  const withPages = chapters.map((ch) => {
    const chChars = ch.content.reduce((sum, p) => sum + p.length, 0);
    const chWords = ch.content.reduce((sum, p) => sum + p.split(/\s+/).filter(Boolean).length, 0);
    totalWords += chWords;
    const approxPages = Math.max(1, Math.ceil(chChars / 1500));
    const pageStart = runningPage;
    const pageEnd = runningPage + approxPages - 1;
    runningPage = pageEnd + 1;
    return {
      ...ch,
      pageStart,
      pageEnd,
    };
  });

  return {
    chapters: withPages,
    totalWords,
    estimatedPageCount: Math.max(1, runningPage - 1),
    strippedBoilerplate,
  };
}
