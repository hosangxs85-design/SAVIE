import { CATALOG_BOOKS } from '../data/books';
import type { Book } from '../types/book';
import type { SavieBook } from '../types/savie';

const SAMPLE_PUBLISHERS: Record<number, string> = {
  1: 'NXB Trẻ (Mẫu)',
  2: 'NXB Kim Đồng (Mẫu)',
  3: 'NXB Văn học (Mẫu)',
  4: 'NXB Kim Đồng (Mẫu)',
};

function mapBookToSavie(book: Book, index: number): SavieBook {
  const hasRealImg = Boolean(book.coverImage);
  return {
    id: `sample-${book.bookId}`,
    legacyBookId: book.bookId,
    title: book.title,
    subtitle: book.sub,
    author: book.author,
    description: book.synopsis,
    genre: book.genre,
    publisher: SAMPLE_PUBLISHERS[book.group] || 'Kho mẫu SAVIE',
    isbn: null,
    language: 'vi',
    publishedYear: book.year,
    bookType: 'catalog',
    dataOrigin: 'local_sample',
    isFeatured: index < 6,
    cover: {
      frontUrl: book.coverImage || null,
      spineUrl: null,
      backUrl: null,
      thumbnailUrl: book.coverImage || null,
      coverSource: hasRealImg ? 'illustrated' : 'illustrated',
      hasEmbeddedTypography: false,
      aspectRatio: 0.64,
      colors: book.colors,
      motif: book.motif,
    },
  };
}

export function getSampleCatalogBooks(): SavieBook[] {
  return CATALOG_BOOKS.map((b, idx) => mapBookToSavie(b, idx));
}
