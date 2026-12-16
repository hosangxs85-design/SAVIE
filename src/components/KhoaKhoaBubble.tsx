import React, { useEffect, useRef, useState } from 'react';
import { KHOAKHOA_AVATAR } from '../data/books';
import type { Book } from '../types/book';
import { BookCoverArtwork } from './BookCoverArtwork';

interface KhoaKhoaBubbleProps {
  books: Book[];
  onOpenBook: (book: Book) => void;
}

const MOODS = [
  { key: 'vui', label: '😊 Vui' },
  { key: 'buon', label: '😢 Buồn' },
  { key: 'met', label: '😴 Mệt' },
  { key: 'chualanh', label: '❤️ Cần chữa lành' },
  { key: 'cangthang', label: '😰 Căng thẳng' },
  { key: 'phieuluu', label: '✨ Muốn phiêu lưu' },
];

export const KhoaKhoaBubble: React.FC<KhoaKhoaBubbleProps> = ({ books, onOpenBook }) => {
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState<string | null>(null);
  const [picked, setPicked] = useState<Book | null>(null);
  const [rolling, setRolling] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const rollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
    };
  }, []);

  const pickByMood = (moodKey: string): Book | null => {
    const publicBooks = books.filter((b) => !b.personal);
    const matching = publicBooks.filter((b) => b.moods.includes(moodKey));
    const pool = matching.length ? matching : publicBooks;
    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const handleRoll = (moodKey: string) => {
    setMood(moodKey);
    if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
    const finalPick = pickByMood(moodKey);
    if (!finalPick) return;

    setRolling(true);
    let ticks = 0;
    rollTimerRef.current = window.setInterval(() => {
      ticks++;
      if (ticks >= 7) {
        if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
        rollTimerRef.current = null;
        setRolling(false);
        setPicked(finalPick);
        return;
      }
      const sample = pickByMood(moodKey);
      if (sample) setPicked(sample);
    }, 85);
  };

  const bubbleStyle: React.CSSProperties | undefined = pos
    ? {
        left: pos.x,
        top: pos.y,
        right: 'auto',
        bottom: 'auto',
      }
    : undefined;

  return (
    <>
      <button
        type="button"
        id="kv-khoa-toggle"
        style={bubbleStyle}
        title="KhoaKhoa — Chọn sách theo tâm trạng"
        aria-label="Mở KhoaKhoa gợi ý sách"
        aria-expanded={open}
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          dragRef.current = {
            active: true,
            moved: false,
            startX: e.clientX,
            startY: e.clientY,
            origX: rect.left,
            origY: rect.top,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d.active) return;
          const dx = e.clientX - d.startX;
          const dy = e.clientY - d.startY;
          if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
            d.moved = true;
            const size = window.innerWidth < 768 ? 50 : 62;
            const nx = Math.max(8, Math.min(window.innerWidth - size - 8, d.origX + dx));
            const ny = Math.max(64, Math.min(window.innerHeight - size - 12, d.origY + dy));
            setPos({ x: nx, y: ny });
          }
        }}
        onPointerUp={() => {
          const wasMoved = dragRef.current.moved;
          dragRef.current.active = false;
          if (!wasMoved) {
            setOpen((v) => !v);
          }
        }}
      >
        <img src={KHOAKHOA_AVATAR} alt="KhoaKhoa" referrerPolicy="no-referrer" />
        <span className="kvx-dot" aria-hidden="true" />
      </button>

      {open && (
        <aside id="kv-khoa-panel" aria-label="KhoaKhoa chọn sách theo tâm trạng">
          <div className="flex items-center gap-2.5 mb-3">
            <img
              src={KHOAKHOA_AVATAR}
              alt="KhoaKhoa"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-white/80"
            />
            <div>
              <b className="block text-sm font-extrabold text-[#202b83]">KhoaKhoa</b>
              <small className="block text-[10px] opacity-65">Chọn sách theo tâm trạng</small>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng"
              className="ml-auto w-7 h-7 rounded-full bg-white/70 border border-white text-slate-700 grid place-items-center"
            >
              ×
            </button>
          </div>

          <p className="font-serif text-xl leading-snug text-[#262a39] mb-3">
            Hôm nay bạn cảm thấy thế nào?
          </p>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {MOODS.map((m) => (
              <button
                key={m.key}
                type="button"
                aria-pressed={mood === m.key}
                onClick={() => handleRoll(m.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  mood === m.key
                    ? 'border-[#7d68d4] bg-[#806cde]/20 text-[#202b83]'
                    : 'border-[#404169]/25 bg-white/70 text-[#27356b]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-white/60 border border-white/90 p-3">
            {!picked ? (
              <div className="text-xs text-slate-600 text-center py-4">
                Chọn một tâm trạng để KhoaKhoa roll sách cho bạn 🎲
              </div>
            ) : (
              <div>
                <div className={`flex items-center gap-3 ${rolling ? 'opacity-60' : ''}`}>
                  <div className="w-16 h-24 rounded overflow-hidden shrink-0 shadow">
                    <BookCoverArtwork book={picked} compact />
                  </div>
                  <div className="flex-1 min-w-0">
                    <strong className="block font-serif text-base leading-snug text-[#20284a] line-clamp-2">
                      {picked.title}
                    </strong>
                    <small className="block text-[11px] text-slate-600 mt-1 mb-2.5 truncate">
                      {picked.author}
                    </small>
                    {!rolling && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onOpenBook(picked);
                        }}
                        className="px-3.5 py-2 rounded-full bg-[#263f9c] text-white text-xs font-bold hover:brightness-110"
                      >
                        Đọc ngay →
                      </button>
                    )}
                  </div>
                </div>
                {!rolling && mood && (
                  <button
                    type="button"
                    onClick={() => handleRoll(mood)}
                    className="mt-3 w-full py-2 rounded-full border border-[#404169]/25 bg-white/75 text-[#27356b] text-xs font-semibold"
                  >
                    🎲 Roll lại
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
};
