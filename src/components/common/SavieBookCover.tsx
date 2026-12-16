import React, { useState } from 'react';
import type { BookMotif, CoverSourceType, SavieBook } from '../../types/savie';

interface SavieBookCoverProps {
  book: SavieBook;
  size?: 'sm' | 'md' | 'lg';
  interactive3D?: boolean;
  className?: string;
}

function CoverMotif({ motif, color }: { motif?: BookMotif; color: string }) {
  switch (motif) {
    case 'stars':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <circle cx="60" cy="64" r="26" fill="none" stroke={color} strokeWidth="1.4" opacity="0.45" />
          <circle cx="60" cy="64" r="10" fill={color} opacity="0.18" />
          <path d="M28 28l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM90 34l1.5 4.5 4.5 1.5-4.5 1.5-1.5 4.5-1.5-4.5-4.5-1.5 4.5-1.5z" fill={color} opacity="0.7" />
        </svg>
      );
    case 'botanical':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <path d="M60 102 C60 72, 60 44, 60 22" stroke={color} strokeWidth="1.6" fill="none" opacity="0.6" />
          <path d="M60 76 C40 70, 34 54, 48 47 C56 53, 60 65, 60 76Z" fill={color} opacity="0.22" />
          <path d="M60 60 C80 54, 86 38, 72 31 C64 37, 60 49, 60 60Z" fill={color} opacity="0.28" />
        </svg>
      );
    case 'arch':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <path d="M28 100 V56 A32 32 0 0 1 92 56 V100 Z" fill="none" stroke={color} strokeWidth="1.5" opacity="0.5" />
          <path d="M40 100 V60 A20 20 0 0 1 80 60 V100 Z" fill={color} opacity="0.15" />
        </svg>
      );
    case 'waves':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <path d="M14 48 Q37 34 60 48 T106 48" fill="none" stroke={color} strokeWidth="1.5" opacity="0.48" />
          <path d="M14 66 Q37 52 60 66 T106 66" fill="none" stroke={color} strokeWidth="1.5" opacity="0.34" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <polygon points="60,18 100,60 60,102 20,60" fill="none" stroke={color} strokeWidth="1.5" opacity="0.48" />
          <polygon points="60,34 84,60 60,86 36,60" fill={color} opacity="0.16" />
        </svg>
      );
    case 'grid':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <rect x="26" y="26" width="68" height="68" fill="none" stroke={color} strokeWidth="1.2" opacity="0.4" />
          <circle cx="60" cy="60" r="16" fill={color} opacity="0.18" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <line x1="24" y1="40" x2="96" y2="40" stroke={color} strokeWidth="1.5" opacity="0.42" />
          <line x1="24" y1="58" x2="96" y2="58" stroke={color} strokeWidth="1.5" opacity="0.28" />
          <circle cx="60" cy="80" r="9" fill={color} opacity="0.35" />
        </svg>
      );
  }
}

export function getCoverSourceLabel(source: CoverSourceType): string {
  switch (source) {
    case 'published':
      return 'Bìa xuất bản';
    case 'user_uploaded':
      return 'Bìa người dùng tải';
    default:
      return 'Bìa minh họa SAVIE';
  }
}

export const SavieBookCover: React.FC<SavieBookCoverProps> = ({
  book,
  size = 'md',
  interactive3D = true,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [bg, fg] = book.cover.colors;
  const showImage = Boolean(book.cover.frontUrl) && !imgFailed;

  const inner = (
    <div
      className={`relative w-full aspect-[5/8] rounded-xl overflow-hidden border border-[var(--savie-border)] select-none ${
        interactive3D ? 'savie-book-3d shadow-[var(--savie-shadow)]' : ''
      } ${className}`}
      style={{ backgroundColor: bg, color: fg }}
    >
      {/* Subtle 3D spine crease on the left edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-3 z-20"
        style={{
          background:
            'linear-gradient(90deg, rgba(0,0,0,0.28) 0%, rgba(255,255,255,0.14) 45%, transparent 100%)',
        }}
      />

      {showImage ? (
        <>
          <img
            src={book.cover.frontUrl!}
            alt={`Bìa sách ${book.title}`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
          {!book.cover.hasEmbeddedTypography && size !== 'sm' && (
            <>
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none"
              />
              <div className="absolute inset-x-0 bottom-0 p-3.5 text-white text-left">
                <p className="text-[11px] font-medium opacity-85 truncate">{book.author}</p>
                <p className="font-display text-sm sm:text-base font-semibold leading-snug line-clamp-2 mt-0.5">
                  {book.title}
                </p>
              </div>
            </>
          )}
        </>
      ) : (
        <div className="relative w-full h-full flex flex-col justify-between p-4">
          <div
            aria-hidden="true"
            className="absolute inset-2 rounded-lg pointer-events-none"
            style={{ border: `1px solid ${fg}`, opacity: 0.24 }}
          />
          <p className="relative z-10 text-[10px] font-semibold tracking-wider uppercase opacity-80 truncate text-center">
            {book.author}
          </p>
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-1">
            <div className={size === 'sm' ? 'w-10 h-10 mb-1' : 'w-16 h-16 mb-2'}>
              <CoverMotif motif={book.cover.motif} color={fg} />
            </div>
            <p
              className={`font-display font-medium text-center leading-snug line-clamp-3 ${
                size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-lg' : 'text-sm'
              }`}
              style={{ textWrap: 'balance' }}
            >
              {book.title}
            </p>
          </div>
          <div className="relative z-10 flex items-center justify-between text-[10px] opacity-75 px-1">
            <span className="truncate max-w-[70%]">{book.genre}</span>
            <span className="tabular-nums">{book.publishedYear || ''}</span>
          </div>
        </div>
      )}
    </div>
  );

  return interactive3D ? <div className="savie-book-3d-wrap">{inner}</div> : inner;
};
