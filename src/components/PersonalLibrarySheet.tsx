import React, { useState } from 'react';
import { FileUp, X } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import type { Book } from '../types/book';
import { savePersonalBookRecord } from '../utils/storage';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PersonalLibrarySheetProps {
  open: boolean;
  onClose: () => void;
  onBookAdded: (book: Book) => void;
}

const COVER_COLORS: [string, string][] = [
  ['#244c3c', '#f5eedc'],
  ['#1f3fb0', '#ffffff'],
  ['#6b3c2e', '#faf2e4'],
  ['#2b394a', '#f3ead9'],
  ['#4e3c5c', '#f8f2fc'],
];

export const PersonalLibrarySheet: React.FC<PersonalLibrarySheetProps> = ({
  open,
  onClose,
  onBookAdded,
}) => {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleFileChange = (f: File | null) => {
    setFile(f);
    setError('');
    if (f && !title.trim()) {
      setTitle(f.name.replace(/\.(pdf|txt|md)$/i, ''));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Vui lòng chọn tệp PDF hoặc TXT từ thiết bị.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      const bookTitle = title.trim() || file.name.replace(/\.[^.]+$/, '');
      const bookAuthor = author.trim() || 'Tủ sách của bạn';
      const colors = COVER_COLORS[Math.floor(Math.random() * COVER_COLORS.length)];
      const personalId = `p-${Date.now()}`;
      const bookId = 9000 + Math.floor(Math.random() * 90000);

      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const buffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) });
        const pdfDoc = await loadingTask.promise;
        const pageCount = pdfDoc.numPages;

        // Render page 1 as cover thumbnail
        let coverDataUrl: string | undefined;
        try {
          const p1 = await pdfDoc.getPage(1);
          const vp = p1.getViewport({ scale: 0.9 });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            await p1.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
            coverDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          }
        } catch {
          // ignore cover render error
        }

        // Extract text from pages (up to first 120 pages for instant responsiveness)
        const chapters: { title: string; content: string[] }[] = [];
        const extractLimit = Math.min(pageCount, 120);
        for (let i = 1; i <= extractLimit; i++) {
          const page = await pdfDoc.getPage(i);
          const tc = await page.getTextContent();
          const lineText = tc.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          chapters.push({
            title: `Trang ${i}`,
            content: lineText ? [lineText] : [`Trang ${i} (hình ảnh / bản scan PDF).`],
          });
        }
        await loadingTask.destroy();

        const newBook: Book = {
          bookId,
          personalId,
          personal: true,
          title: bookTitle,
          sub: `PDF cá nhân · ${pageCount} trang`,
          genre: 'PDF',
          year: new Date().getFullYear(),
          synopsis: `Sách PDF tải lên từ thiết bị (${(file.size / 1024 / 1024).toFixed(2)} MB), lưu cục bộ trên trình duyệt này.`,
          colors,
          author: bookAuthor,
          group: 5,
          coverImage: coverDataUrl,
          motif: 'lines',
          moods: [],
          chapters,
          pdfData: buffer,
          pageCount,
          isPdf: true,
        };

        await savePersonalBookRecord(newBook);
        onBookAdded(newBook);
      } else {
        const text = await file.text();
        const paragraphs = text
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);

        const chapters: { title: string; content: string[] }[] = [];
        const chunkSize = 12;
        for (let i = 0; i < paragraphs.length; i += chunkSize) {
          chapters.push({
            title: `Phần ${Math.floor(i / chunkSize) + 1}`,
            content: paragraphs.slice(i, i + chunkSize),
          });
        }

        const newBook: Book = {
          bookId,
          personalId,
          personal: true,
          title: bookTitle,
          sub: 'Tài liệu cá nhân',
          genre: 'Văn bản',
          year: new Date().getFullYear(),
          synopsis: `Tài liệu văn bản tải lên từ thiết bị (${paragraphs.length} đoạn).`,
          colors,
          author: bookAuthor,
          group: 5,
          motif: 'lines',
          moods: [],
          chapters: chapters.length ? chapters : [{ title: 'Nội dung', content: [text || '(Tệp trống)'] }],
          pageCount: Math.max(1, chapters.length),
          isPdf: false,
        };

        await savePersonalBookRecord(newBook);
        onBookAdded(newBook);
      }

      setTitle('');
      setAuthor('');
      setFile(null);
      onClose();
    } catch {
      setError('Không thể đọc tệp PDF này. Vui lòng thử tệp khác.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="don" role="dialog" aria-modal="true" aria-label="Thêm sách PDF cá nhân">
      <div className="don-g max-w-md w-full !items-stretch">
        <div className="flex items-center justify-between w-full">
          <strong className="font-serif text-xl">＋ Thêm sách PDF vào kệ</strong>
          <button
            type="button"
            className="w-8 h-8 rounded-full bg-black/10 grid place-items-center"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs opacity-75 leading-relaxed">
          Tệp PDF hoặc TXT của bạn được xử lý và lưu trực tiếp trong IndexedDB của trình duyệt trên thiết bị này, hỗ trợ đọc cả trang gốc lẫn chế độ chữ.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-black/25 bg-white/50 cursor-pointer hover:bg-white/80 transition-colors">
            <FileUp className="w-6 h-6 text-[#1F3FB0]" />
            <span className="text-xs font-semibold text-center">
              {file ? file.name : 'Chọn tệp PDF hoặc TXT từ điện thoại / PC'}
            </span>
            <input
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
            />
          </label>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tên sách (tự nhận từ tên tệp)"
            className="h-10 px-3 rounded-xl border border-black/15 bg-white/80 text-sm outline-none"
          />

          <input
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Tên tác giả (tùy chọn)"
            className="h-10 px-3 rounded-xl border border-black/15 bg-white/80 text-sm outline-none"
          />

          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="h-11 rounded-full bg-[#1F3FB0] text-white font-semibold text-xs uppercase tracking-wider hover:brightness-110 disabled:opacity-60"
          >
            {busy ? 'Đang xử lý & dựng bìa sách…' : 'Đưa sách lên kệ'}
          </button>
        </form>
      </div>
    </div>
  );
};
