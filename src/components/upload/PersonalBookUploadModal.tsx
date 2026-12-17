import React, { useState } from 'react';
import { FileUp, Lock, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { parseEpubBuffer } from '../../engines/epubEngine';
import { inspectPdfBuffer } from '../../engines/pdfEngine';
import { formatFileSize } from '../../lib/vietnamese';
import { uploadPersonalBook, validateBookBinaryHeader } from '../../services/personalBookService';
import type { SavieBook, SavieChapter } from '../../types/savie';

interface PersonalBookUploadModalProps {
  open: boolean;
  onClose: () => void;
  onBookUploaded: (book: SavieBook) => void;
}

const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export const PersonalBookUploadModal: React.FC<PersonalBookUploadModalProps> = ({
  open,
  onClose,
  onBookUploaded,
}) => {
  const { user, isConfigured } = useAuth();
  const { showToast } = useToast();

  const [file, setFile] = useState<File | null>(null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null);
  const [format, setFormat] = useState<'pdf' | 'epub' | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [genre, setGenre] = useState('');
  const [description, setDescription] = useState('');
  const [pageCount, setPageCount] = useState<number>(1);
  const [coverBlob, setCoverBlob] = useState<Blob | null>(null);
  const [coverDataUrl, setCoverDataUrl] = useState<string | null>(null);
  const [chapters, setChapters] = useState<SavieChapter[]>([]);

  const [inspecting, setInspecting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const resetForm = () => {
    setFile(null);
    setBuffer(null);
    setFormat(null);
    setTitle('');
    setAuthor('');
    setGenre('');
    setDescription('');
    setPageCount(1);
    setCoverBlob(null);
    setCoverDataUrl(null);
    setChapters([]);
    setErrorMsg(null);
  };

  const handleFilePick = async (picked: File | null) => {
    setErrorMsg(null);
    if (!picked) {
      resetForm();
      return;
    }

    const lower = picked.name.toLowerCase();
    const detectedFormat: 'pdf' | 'epub' | null =
      lower.endsWith('.pdf') || picked.type === 'application/pdf'
        ? 'pdf'
        : lower.endsWith('.epub') || picked.type === 'application/epub+zip'
          ? 'epub'
          : null;

    if (!detectedFormat) {
      setErrorMsg('SAVIE chỉ hỗ trợ định dạng sách cá nhân PDF (.pdf) và EPUB (.epub).');
      return;
    }

    if (picked.size > MAX_FILE_BYTES) {
      setErrorMsg('Dung lượng tệp vượt quá giới hạn 50 MB.');
      return;
    }

    setFile(picked);
    setFormat(detectedFormat);
    setInspecting(true);

    try {
      const ab = await picked.arrayBuffer();
      if (!validateBookBinaryHeader(ab, detectedFormat)) {
        throw new Error(
          `Tệp "${picked.name}" không có chữ ký nhị phân ${detectedFormat.toUpperCase()} hợp lệ.`
        );
      }
      setBuffer(ab);

      const fallbackTitle = picked.name.replace(/\.(pdf|epub)$/i, '');

      if (detectedFormat === 'pdf') {
        const summary = await inspectPdfBuffer(ab);
        setTitle(summary.title || fallbackTitle);
        setAuthor(summary.author || 'Tác giả cá nhân');
        setGenre('Sách PDF cá nhân');
        setPageCount(summary.pageCount);
        setCoverBlob(summary.coverBlob);
        setCoverDataUrl(summary.coverDataUrl);
        setChapters([]);
        setDescription(`Tài liệu PDF (${summary.pageCount} trang) hiển thị nguyên bản trong trình đọc SAVIE.`);
      } else {
        const parsed = await parseEpubBuffer(ab);
        setTitle(parsed.title || fallbackTitle);
        setAuthor(parsed.author || 'Tác giả cá nhân');
        setGenre('Sách EPUB cá nhân');
        setPageCount(parsed.estimatedPageCount);
        setCoverBlob(parsed.coverBlob);
        setCoverDataUrl(parsed.coverDataUrl);
        setChapters(parsed.chapters);
        setDescription(
          parsed.description ||
            `Sách điện tử EPUB gồm ${parsed.chapters.length} phần/chương.`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể phân tích tệp sách này. Vui lòng kiểm tra lại định dạng.'
      );
      setFile(null);
      setBuffer(null);
      setFormat(null);
    } finally {
      setInspecting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !buffer || !format) {
      setErrorMsg('Vui lòng chọn tệp PDF hoặc EPUB hợp lệ.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Vui lòng nhập tên cuốn sách.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    try {
      const created = await uploadPersonalBook({
        userId: user?.id ?? null,
        file,
        buffer,
        title: title.trim(),
        author: author.trim() || 'Tác giả cá nhân',
        genre: genre.trim() || `${format.toUpperCase()} cá nhân`,
        description: description.trim(),
        format,
        pageCount,
        coverBlob,
        coverDataUrl,
        chapters,
      });

      showToast(
        created.dataSource === 'supabase_db'
          ? 'Đã tải sách riêng tư lên tài khoản SAVIE của bạn.'
          : 'Đã lưu sách cá nhân trên thiết bị này.',
        'success'
      );
      resetForm();
      onBookUploaded(created);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu sách cá nhân.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="w-full max-w-lg bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2
              id="upload-modal-title"
              className="font-savie-serif text-xl font-semibold text-slate-900 dark:text-white"
            >
              Thêm sách cá nhân (PDF / EPUB)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
              <span>
                {user && isConfigured
                  ? 'Lưu trữ riêng tư trên Supabase Storage — chỉ tài khoản của bạn được quyền đọc.'
                  : 'Chế độ cục bộ — sách được lưu riêng trên trình duyệt này bằng IndexedDB.'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="h-9 w-9 rounded-xl inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Đóng hộp thoại tải sách"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-600 rounded-2xl p-5 text-center cursor-pointer transition-colors">
            <input
              type="file"
              accept=".pdf,.epub,application/pdf,application/epub+zip"
              className="sr-only"
              onChange={(e) => void handleFilePick(e.target.files?.[0] || null)}
            />
            <FileUp className="w-7 h-7 mx-auto mb-2 text-blue-700 dark:text-blue-400" />
            {file ? (
              <div className="text-xs">
                <p className="font-semibold text-slate-900 dark:text-white truncate">{file.name}</p>
                <p className="text-slate-500 mt-0.5">
                  {format?.toUpperCase()} · {formatFileSize(file.size)} · {pageCount} trang
                </p>
              </div>
            ) : (
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <p className="font-semibold text-slate-900 dark:text-white">
                  Nhấn để chọn tệp PDF hoặc EPUB
                </p>
                <p className="mt-1">Tối đa 50 MB · Tự động trích xuất bìa &amp; số trang</p>
              </div>
            )}
          </label>

          {inspecting && (
            <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">
              Đang đọc cấu trúc tệp sách và trích xuất trang bìa…
            </p>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
              {errorMsg}
            </div>
          )}

          {file && !inspecting && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start pt-1">
              {coverDataUrl && (
                <div className="sm:col-span-4">
                  <img
                    src={coverDataUrl}
                    alt="Xem trước bìa sách"
                    className="w-28 sm:w-full aspect-[2/3] object-cover rounded-lg border border-slate-200 dark:border-slate-700 mx-auto"
                  />
                </div>
              )}

              <div className={`${coverDataUrl ? 'sm:col-span-8' : 'sm:col-span-12'} space-y-3`}>
                <div>
                  <label
                    htmlFor="upload-book-title"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Tên sách
                  </label>
                  <input
                    id="upload-book-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="upload-book-author"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Tác giả
                    </label>
                    <input
                      id="upload-book-author"
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="upload-book-genre"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Thể loại
                    </label>
                    <input
                      id="upload-book-genre"
                      type="text"
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="upload-book-desc"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Mô tả ngắn
                  </label>
                  <textarea
                    id="upload-book-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                onClose();
              }}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!file || inspecting || uploading}
              className="min-h-[42px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold"
            >
              {uploading ? 'Đang lưu sách…' : 'Đặt lên kệ SAVIE'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
