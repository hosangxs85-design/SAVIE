import React, { useEffect, useState } from 'react';
import { BookOpen, Download, Headphones, Trash2 } from 'lucide-react';
import type { Book, BookStatus, BookUserMeta } from '../types/book';
import { exportBookToEpub } from '../utils/epubExport';
import { BookCoverArtwork } from './BookCoverArtwork';

interface BookDetailModalProps {
  book: Book | null;
  meta?: BookUserMeta;
  onClose: () => void;
  onStartReading: (book: Book) => void;
  onListenAudiobook: (book: Book) => void;
  onUpdateMeta: (book: Book, patch: Partial<BookUserMeta>) => void;
  onDeletePersonalBook?: (book: Book) => void;
}

export const BookDetailModal: React.FC<BookDetailModalProps> = ({
  book,
  meta,
  onClose,
  onStartReading,
  onListenAudiobook,
  onUpdateMeta,
  onDeletePersonalBook,
}) => {
  const [epubState, setEpubState] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const [epubMsg, setEpubMsg] = useState('');

  useEffect(() => {
    setEpubState('idle');
    setEpubMsg('');
  }, [book?.bookId]);

  useEffect(() => {
    if (!book) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [book, onClose]);

  if (!book) return null;

  const status = meta?.status || 'none';
  const rating = meta?.rating || 0;

  const handleEpub = async () => {
    setEpubState('working');
    setEpubMsg('Đang tạo tệp EPUB…');
    try {
      await exportBookToEpub(book);
      setEpubState('done');
      setEpubMsg('Đã tải xuống tệp .epub thành công.');
    } catch {
      setEpubState('error');
      setEpubMsg('Không thể tạo EPUB cho cuốn sách này.');
    }
  };

  const statusButtons: { id: BookStatus; label: string }[] = [
    { id: 'want', label: 'Muốn đọc' },
    { id: 'reading', label: 'Đang đọc' },
    { id: 'done', label: 'Đã đọc' },
  ];

  return (
    <div className="detail" id="dt" role="dialog" aria-modal="true" aria-label={`Chi tiết ${book.title}`}>
      <button className="box lbl cl" id="cl" type="button" onClick={onClose}>
        Đóng
      </button>

      <div className="logo dl">
        <span className="kv-brand-lockup">
          <span className="kv-brand-text">
            <b>Khoaverse</b>
            <i>SINCE 2026</i>
          </span>
        </span>
      </div>

      <div className="txt">
        <span className="lbl sub">{book.sub}</span>
        <h2>{book.title}</h2>
        <span className="lbl meta">
          {book.genre} · {book.year || '2026'}
        </span>
        <p className="syn">{book.synopsis}</p>
        <p className="cr">Tác giả: {book.author}</p>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2.5 mt-1">
          <button
            type="button"
            className="w-btn lbl rounded-md"
            onClick={() => onStartReading(book)}
          >
            <BookOpen className="w-4 h-4" />
            <span>Đọc ngay</span>
          </button>

          <button
            type="button"
            className="kv-epub-download rounded-md"
            onClick={handleEpub}
            disabled={epubState === 'working'}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{epubState === 'working' ? 'Đang tạo EPUB…' : 'Tải EPUB'}</span>
          </button>

          <button
            type="button"
            className="kv-epub-download rounded-md"
            onClick={() => onListenAudiobook(book)}
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>Nghe sách nói</span>
          </button>

          {book.personal && onDeletePersonalBook && (
            <button
              type="button"
              className="kv-epub-download rounded-md text-red-600 dark:text-red-400 border-red-500/40"
              onClick={() => onDeletePersonalBook(book)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa sách</span>
            </button>
          )}
        </div>

        {epubMsg && (
          <p className="text-xs text-[#1F3FB0] dark:text-[#9eb4ff] font-medium" role="status">
            {epubMsg}
          </p>
        )}

        {/* Reading status & Rating */}
        <div className="mt-2 pt-3 border-t border-black/10 dark:border-white/10 w-full flex flex-col gap-3">
          <div className="stc" role="group" aria-label="Trạng thái đọc">
            {statusButtons.map((b) => (
              <button
                key={b.id}
                type="button"
                className={status === b.id ? 'on' : ''}
                onClick={() =>
                  onUpdateMeta(book, {
                    status: status === b.id ? 'none' : b.id,
                  })
                }
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="stars" role="group" aria-label="Đánh giá sách">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`${star} sao`}
                className={star <= rating ? 'on' : ''}
                onClick={() =>
                  onUpdateMeta(book, {
                    rating: rating === star ? 0 : star,
                  })
                }
              >
                ★
              </button>
            ))}
            {rating > 0 && (
              <button
                type="button"
                className="text-xs opacity-65 ml-1 hover:opacity-100"
                onClick={() => onUpdateMeta(book, { rating: 0 })}
              >
                Xóa sao
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="pos">
        <div
          className="h-[min(100%,76vh)] max-h-full aspect-[576/900] rounded-[10px] overflow-hidden shadow-2xl border border-black/10 dark:border-white/10"
          style={{ maxWidth: '100%' }}
        >
          <BookCoverArtwork book={book} />
        </div>
      </div>
    </div>
  );
};
