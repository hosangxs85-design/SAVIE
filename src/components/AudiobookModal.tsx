import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, Pause, Play, SkipForward, Timer, X } from 'lucide-react';
import type { Book } from '../types/book';
import { BookCoverArtwork } from './BookCoverArtwork';

interface AudiobookModalProps {
  open: boolean;
  books: Book[];
  initialBook: Book | null;
  onClose: () => void;
}

export const AudiobookModal: React.FC<AudiobookModalProps> = ({
  open,
  books,
  initialBook,
  onClose,
}) => {
  const publicBooks = useMemo(() => books.filter((b) => b.chapters.length > 0), [books]);
  const [selectedBookId, setSelectedBookId] = useState<number>(
    () => initialBook?.bookId || publicBooks[0]?.bookId || 1
  );
  const [chapterIdx, setChapterIdx] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState(1.0);
  const [sleepMin, setSleepMin] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState('Sẵn sàng phát giọng đọc trực tiếp trên trình duyệt.');

  const sleepTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialBook) {
      setSelectedBookId(initialBook.bookId);
      setChapterIdx(0);
    }
  }, [initialBook]);

  const activeBook = useMemo(
    () => publicBooks.find((b) => b.bookId === selectedBookId) || publicBooks[0],
    [publicBooks, selectedBookId]
  );

  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  useEffect(() => {
    if (!open) {
      stopSpeech();
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    }
  }, [open]);

  useEffect(() => {
    if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    if (sleepMin > 0 && speaking) {
      sleepTimerRef.current = window.setTimeout(() => {
        stopSpeech();
        setStatusMsg(`Đã tạm dừng theo hẹn giờ ngủ (${sleepMin} phút).`);
        setSleepMin(0);
      }, sleepMin * 60 * 1000);
    }
    return () => {
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    };
  }, [sleepMin, speaking]);

  if (!open || !activeBook) return null;

  const chapter = activeBook.chapters[chapterIdx] || activeBook.chapters[0];

  const startSpeaking = (idx: number, playbackRate = rate) => {
    if (!('speechSynthesis' in window)) {
      setStatusMsg('Trình duyệt hiện tại không hỗ trợ Web Speech API.');
      return;
    }
    window.speechSynthesis.cancel();

    const ch = activeBook.chapters[idx] || activeBook.chapters[0];
    const text = `${activeBook.title}. ${ch.title}. ${ch.content.join(' ')}`;
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
    if (viVoice) utter.voice = viVoice;
    utter.lang = 'vi-VN';
    utter.rate = playbackRate;

    utter.onend = () => {
      if (idx + 1 < activeBook.chapters.length) {
        setChapterIdx(idx + 1);
        startSpeaking(idx + 1, playbackRate);
      } else {
        setSpeaking(false);
        setStatusMsg('Đã đọc xong toàn bộ chương.');
      }
    };
    utter.onerror = () => {
      setSpeaking(false);
      setStatusMsg('Không thể tiếp tục phát giọng đọc.');
    };

    setSpeaking(true);
    setStatusMsg(`Đang phát: ${ch.title}`);
    window.speechSynthesis.speak(utter);
  };

  const togglePlay = () => {
    if (speaking) {
      stopSpeech();
      setStatusMsg('Đã tạm dừng sách nói.');
    } else {
      startSpeaking(chapterIdx, rate);
    }
  };

  return (
    <div className="don" role="dialog" aria-modal="true" aria-label="Sách nói Khoaverse">
      <div className="don-g max-w-lg w-full !items-stretch max-h-[88dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Headphones className="w-5 h-5 text-[#1F3FB0]" />
            <strong className="font-serif text-xl">Sách nói Khoaverse</strong>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-black/10 grid place-items-center"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-white/65 border border-black/10">
          <div className="w-16 h-24 rounded-lg overflow-hidden shrink-0 shadow">
            <BookCoverArtwork book={activeBook} compact />
          </div>
          <div className="flex-1 min-w-0">
            <label className="block text-[10px] font-semibold uppercase tracking-wider opacity-60 mb-1">
              Chọn tác phẩm
            </label>
            <select
              value={activeBook.bookId}
              onChange={(e) => {
                stopSpeech();
                setSelectedBookId(Number(e.target.value));
                setChapterIdx(0);
              }}
              className="w-full h-9 px-2.5 rounded-xl border border-black/15 bg-white text-sm font-semibold"
            >
              {publicBooks.map((b) => (
                <option key={b.bookId} value={b.bookId}>
                  {b.title} — {b.author}
                </option>
              ))}
            </select>
            <div className="text-xs opacity-70 mt-1.5 truncate">{chapter.title}</div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-[11px] font-semibold opacity-70">Chọn chương phát</label>
          <select
            value={chapterIdx}
            onChange={(e) => {
              const nextIdx = Number(e.target.value);
              setChapterIdx(nextIdx);
              if (speaking) startSpeaking(nextIdx, rate);
            }}
            className="w-full h-9 px-3 rounded-xl border border-black/15 bg-white/80 text-xs font-medium"
          >
            {activeBook.chapters.map((c, i) => (
              <option key={i} value={i}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="h-11 px-5 rounded-full bg-[#1F3FB0] text-white text-xs font-bold inline-flex items-center gap-2 hover:brightness-110"
            >
              {speaking ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{speaking ? 'Tạm dừng' : 'Phát sách nói'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = (chapterIdx + 1) % activeBook.chapters.length;
                setChapterIdx(next);
                if (speaking) startSpeaking(next, rate);
              }}
              className="h-11 w-11 rounded-full border border-black/15 bg-white/75 grid place-items-center"
              title="Chương tiếp theo"
              aria-label="Chương tiếp theo"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <select
              value={rate}
              onChange={(e) => {
                const r = Number(e.target.value);
                setRate(r);
                if (speaking) startSpeaking(chapterIdx, r);
              }}
              aria-label="Tốc độ đọc"
              className="h-9 px-2 rounded-xl border border-black/15 bg-white/80 font-semibold"
            >
              <option value={0.85}>0.85x</option>
              <option value={1}>1.0x</option>
              <option value={1.15}>1.15x</option>
              <option value={1.3}>1.3x</option>
            </select>

            <div className="inline-flex items-center gap-1 h-9 px-2.5 rounded-xl border border-black/15 bg-white/80">
              <Timer className="w-3.5 h-3.5 opacity-65" />
              <select
                value={sleepMin}
                onChange={(e) => setSleepMin(Number(e.target.value))}
                aria-label="Hẹn giờ tắt"
                className="bg-transparent font-semibold outline-none"
              >
                <option value={0}>Hẹn giờ</option>
                <option value={15}>15 phút</option>
                <option value={30}>30 phút</option>
                <option value={60}>60 phút</option>
              </select>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-700 bg-white/60 rounded-xl px-3 py-2" role="status">
          {statusMsg}
        </p>

        <div className="pt-2 border-t border-black/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="opacity-75">Đặt trước tài khoản Sách nói Khoaverse bản giọng AI studio</span>
          <span className="font-semibold text-[#1F3FB0]">Pre-order 2026</span>
        </div>
      </div>
    </div>
  );
};
