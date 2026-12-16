import React from 'react';
import type { Book } from '../types/book';

interface Props {
  book: Book;
  compact?: boolean;
  className?: string;
}

function MotifSvg({ motif, color }: { motif?: Book['motif']; color: string }) {
  switch (motif) {
    case 'stars':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <circle cx="60" cy="68" r="24" fill="none" stroke={color} strokeWidth="1.4" opacity="0.5" />
          <circle cx="60" cy="68" r="10" fill={color} opacity="0.22" />
          <path d="M30 28l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM90 36l1.5 4.5 4.5 1.5-4.5 1.5-1.5 4.5-1.5-4.5-4.5-1.5 4.5-1.5z" fill={color} opacity="0.7" />
        </svg>
      );
    case 'botanical':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <path d="M60 105 C60 72, 60 44, 60 20" stroke={color} strokeWidth="1.6" fill="none" opacity="0.65" />
          <path d="M60 78 C40 72, 34 55, 48 48 C56 54, 60 66, 60 78Z" fill={color} opacity="0.25" />
          <path d="M60 62 C80 56, 86 39, 72 32 C64 38, 60 50, 60 62Z" fill={color} opacity="0.32" />
          <circle cx="60" cy="20" r="6" fill={color} opacity="0.5" />
        </svg>
      );
    case 'arch':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <path d="M26 104 V56 A34 34 0 0 1 94 56 V104 Z" fill="none" stroke={color} strokeWidth="1.6" opacity="0.55" />
          <path d="M38 104 V60 A22 22 0 0 1 82 60 V104 Z" fill={color} opacity="0.18" />
        </svg>
      );
    case 'waves':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <path d="M12 46 Q36 32 60 46 T108 46" fill="none" stroke={color} strokeWidth="1.5" opacity="0.5" />
          <path d="M12 64 Q36 50 60 64 T108 64" fill="none" stroke={color} strokeWidth="1.5" opacity="0.38" />
          <path d="M12 82 Q36 68 60 82 T108 82" fill="none" stroke={color} strokeWidth="1.5" opacity="0.26" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <polygon points="60,16 102,60 60,104 18,60" fill="none" stroke={color} strokeWidth="1.5" opacity="0.5" />
          <polygon points="60,32 86,60 60,88 34,60" fill={color} opacity="0.18" />
        </svg>
      );
    case 'grid':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <rect x="24" y="24" width="72" height="72" fill="none" stroke={color} strokeWidth="1.2" opacity="0.4" />
          <line x1="60" y1="24" x2="60" y2="96" stroke={color} strokeWidth="1" opacity="0.3" />
          <line x1="24" y1="60" x2="96" y2="60" stroke={color} strokeWidth="1" opacity="0.3" />
          <circle cx="60" cy="60" r="14" fill={color} opacity="0.22" />
        </svg>
      );
    case 'lines':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <line x1="22" y1="36" x2="98" y2="36" stroke={color} strokeWidth="1.5" opacity="0.45" />
          <line x1="22" y1="54" x2="98" y2="54" stroke={color} strokeWidth="1.5" opacity="0.32" />
          <line x1="22" y1="72" x2="98" y2="72" stroke={color} strokeWidth="1.5" opacity="0.22" />
          <circle cx="60" cy="88" r="7" fill={color} opacity="0.45" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <circle cx="60" cy="60" r="34" fill="none" stroke={color} strokeWidth="1.4" opacity="0.45" />
          <circle cx="60" cy="60" r="20" fill={color} opacity="0.2" />
        </svg>
      );
  }
}

export const BookCoverArtwork: React.FC<Props> = ({ book, compact = false, className = '' }) => {
  const [bg, fg] = book.colors;

  if (book.coverImage) {
    return (
      <div
        className={`relative w-full h-full overflow-hidden select-none ${className}`}
        style={{ backgroundColor: bg }}
      >
        <img
          src={book.coverImage}
          alt={`Bìa sách ${book.title}`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.22) 0%, transparent 28%, transparent 64%, rgba(0,0,0,0.48) 100%)',
          }}
        />
        {!compact && (
          <div className="absolute inset-x-0 bottom-0 p-3 text-left text-white drop-shadow">
            <div className="text-[9px] font-semibold tracking-[0.14em] uppercase opacity-90 truncate">
              {book.author}
            </div>
            <div
              className="font-serif font-medium leading-tight mt-0.5 line-clamp-2"
              style={{ fontSize: 'clamp(13px, 1.35vw, 18px)' }}
            >
              {book.title}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full flex flex-col justify-between overflow-hidden select-none ${className}`}
      style={{
        backgroundColor: bg,
        color: fg,
        padding: compact ? '8px 6px' : '16px 14px',
      }}
    >
      <div
        className="absolute inset-[6px] pointer-events-none"
        style={{ border: `1px solid ${fg}`, opacity: 0.28 }}
      />
      <div className="relative z-10 text-center">
        <div
          className="font-sans font-semibold uppercase tracking-[0.16em] truncate"
          style={{ fontSize: compact ? '7px' : '9.5px', opacity: 0.85 }}
        >
          {book.author}
        </div>
      </div>

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-1 my-1">
        <div className={compact ? 'w-10 h-10 mb-1' : 'w-20 h-20 mb-2'}>
          <MotifSvg motif={book.motif} color={fg} />
        </div>
        <div
          className="font-serif font-medium text-center leading-snug line-clamp-3"
          style={{
            fontSize: compact ? '10px' : 'clamp(14px, 1.45vw, 22px)',
            textWrap: 'balance',
          }}
        >
          {book.title}
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-between text-[8px] font-semibold tracking-[0.12em] uppercase opacity-80 px-1">
        <span className="truncate max-w-[70%]">{book.genre}</span>
        <span>{book.year || '2026'}</span>
      </div>
    </div>
  );
};
