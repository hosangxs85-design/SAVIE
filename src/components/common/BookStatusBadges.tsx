import React from 'react';
import { Check, Circle, Star } from 'lucide-react';
import type { ReadingStatus, SavieBook, SavieReadingProgress } from '../../types/savie';

/**
 * Non-obstructive corner overlay badges for Mode 1 (2D covers).
 * Rules:
 * - Favorite (Yellow star ★): independent of reading / done
 * - Reading (Yellow circle ●): mutually exclusive with done
 * - Completed (Green check ✓): mutually exclusive with reading
 * - Unread / unmarked: renders nothing
 */
export const BookCoverCornerBadges: React.FC<{
  progress?: SavieReadingProgress;
}> = ({ progress }) => {
  if (!progress) return null;
  const isFav = Boolean(progress.isFavorite);
  const isReading = progress.status === 'reading';
  const isDone = progress.status === 'done';

  if (!isFav && !isReading && !isDone) return null;

  return (
    <div
      className="pointer-events-none absolute top-2 right-2 z-10 flex items-center gap-1"
      aria-label={[
        isFav ? 'Yêu thích' : '',
        isReading ? 'Đang đọc' : '',
        isDone ? 'Đã hoàn thành' : '',
      ]
        .filter(Boolean)
        .join(', ')}
    >
      {isFav && (
        <span
          title="Sách yêu thích"
          className="w-6 h-6 rounded-full bg-slate-950/75 text-yellow-400 flex items-center justify-center shadow-sm"
        >
          <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
        </span>
      )}
      {isReading && (
        <span
          title="Đang đọc"
          className="w-6 h-6 rounded-full bg-slate-950/75 text-yellow-400 flex items-center justify-center shadow-sm"
        >
          <Circle className="w-3 h-3 fill-yellow-400 text-yellow-400" />
        </span>
      )}
      {isDone && (
        <span
          title="Đã hoàn thành"
          className="w-6 h-6 rounded-full bg-slate-950/75 text-emerald-400 flex items-center justify-center shadow-sm"
        >
          <Check className="w-3.5 h-3.5 stroke-[2.75] text-emerald-400" />
        </span>
      )}
    </div>
  );
};

export const BookStatusInlineLabel: React.FC<{
  progress?: SavieReadingProgress;
}> = ({ progress }) => {
  if (!progress) return null;
  const isFav = Boolean(progress.isFavorite);
  const isReading = progress.status === 'reading';
  const isDone = progress.status === 'done';
  if (!isFav && !isReading && !isDone) return null;

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
      {isFav && <Star className="w-3 h-3 fill-yellow-400 text-yellow-500" />}
      {isReading && <Circle className="w-2.5 h-2.5 fill-yellow-400 text-yellow-500" />}
      {isDone && <Check className="w-3.5 h-3.5 stroke-[2.5] text-emerald-600 dark:text-emerald-400" />}
    </span>
  );
};

interface BookStatusControlsProps {
  book: SavieBook;
  progress?: SavieReadingProgress;
  onUpdateProgressMeta: (
    book: SavieBook,
    patch: { status?: ReadingStatus; isFavorite?: boolean; rating?: number }
  ) => void;
  compact?: boolean;
}

/**
 * Shared interactive personalization controls (Favorite ★ independent + Reading ● / Done ✓ mutually exclusive).
 */
export const BookStatusControls: React.FC<BookStatusControlsProps> = ({
  book,
  progress,
  onUpdateProgressMeta,
  compact = false,
}) => {
  const isFav = Boolean(progress?.isFavorite);
  const status = progress?.status || 'none';

  return (
    <div className={`flex flex-wrap items-center ${compact ? 'gap-1.5' : 'gap-2'}`}>
      <button
        type="button"
        onClick={() => onUpdateProgressMeta(book, { isFavorite: !isFav })}
        aria-pressed={isFav}
        className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
          isFav
            ? 'border-yellow-400 bg-yellow-50 text-yellow-900 dark:bg-yellow-950/40 dark:border-yellow-600 dark:text-yellow-300'
            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
        }`}
      >
        <Star
          className={`w-3.5 h-3.5 ${
            isFav ? 'fill-yellow-400 text-yellow-500' : 'text-slate-400'
          }`}
        />
        <span>Yêu thích</span>
      </button>

      <button
        type="button"
        onClick={() =>
          onUpdateProgressMeta(book, { status: status === 'reading' ? 'none' : 'reading' })
        }
        aria-pressed={status === 'reading'}
        className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
          status === 'reading'
            ? 'border-yellow-400 bg-yellow-50 text-yellow-900 dark:bg-yellow-950/40 dark:border-yellow-600 dark:text-yellow-300'
            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
        }`}
      >
        <Circle
          className={`w-2.5 h-2.5 ${
            status === 'reading' ? 'fill-yellow-400 text-yellow-500' : 'text-slate-400'
          }`}
        />
        <span>Đang đọc</span>
      </button>

      <button
        type="button"
        onClick={() =>
          onUpdateProgressMeta(book, { status: status === 'done' ? 'none' : 'done' })
        }
        aria-pressed={status === 'done'}
        className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
          status === 'done'
            ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-600 dark:text-emerald-300'
            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
        }`}
      >
        <Check
          className={`w-3.5 h-3.5 ${
            status === 'done' ? 'stroke-[2.75] text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
          }`}
        />
        <span>Đã hoàn thành</span>
      </button>
    </div>
  );
};
