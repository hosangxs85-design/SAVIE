import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Filter, Headphones, Moon, Plus, Search, Shuffle, Sun, X } from 'lucide-react';
import type {
  Book,
  BookRequestItem,
  BookUserMeta,
  MusicTrack,
  RecentBookEntry,
  ShelfFilterState,
} from '../types/book';
import { BUILTIN_TRACKS } from '../data/books';
import { ambientMusic } from '../utils/ambientAudio';
import { addBookRequest, getBookMetaKey, loadBookRequests } from '../utils/storage';
import { BookCoverArtwork } from './BookCoverArtwork';

interface BottomDockProps {
  allBooks: Book[];
  metaMap: Record<string, BookUserMeta>;
  recentBooks: RecentBookEntry[];
  filterState: ShelfFilterState;
  onFilterChange: (next: ShelfFilterState) => void;
  onJumpToBook: (book: Book) => void;
  onOpenBookDetail: (book: Book) => void;
  onOpenAudiobook: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  isLite: boolean;
  onToggleLite: () => void;
}

const normalizeVi = (str: string) =>
  str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

export const BottomDock: React.FC<BottomDockProps> = ({
  allBooks,
  metaMap,
  recentBooks,
  filterState,
  onFilterChange,
  onJumpToBook,
  onOpenBookDetail,
  onOpenAudiobook,
  isDark,
  onToggleTheme,
  isLite,
  onToggleLite,
}) => {
  // Search state
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Popovers
  const [recentOpen, setRecentOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);

  // Music state
  const [customTracks, setCustomTracks] = useState<MusicTrack[]>([]);
  const tracks = useMemo(() => [...customTracks, ...BUILTIN_TRACKS], [customTracks]);
  const [trackIdx, setTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Book Request state
  const [reqBook, setReqBook] = useState('');
  const [reqAuthor, setReqAuthor] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [reqHistory, setReqHistory] = useState<BookRequestItem[]>(() => loadBookRequests());
  const [reqStatus, setReqStatus] = useState('');

  const currentTrack = tracks[trackIdx % tracks.length] || BUILTIN_TRACKS[0];

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Music playback effect
  const playTrackAt = (idx: number, forcePlay = true) => {
    const safeIdx = ((idx % tracks.length) + tracks.length) % tracks.length;
    setTrackIdx(safeIdx);
    const t = tracks[safeIdx];
    if (!forcePlay) {
      ambientMusic.stop();
      setIsPlaying(false);
      return;
    }
    setIsPlaying(true);
    if (t.kind === 'custom' && t.url) {
      ambientMusic.startUrl(t.url, () => playTrackAt(safeIdx + 1, true));
    } else {
      ambientMusic.startBuiltin(t.presetIndex ?? 0);
    }
  };

  const toggleMusic = () => {
    if (isPlaying) {
      ambientMusic.stop();
      setIsPlaying(false);
    } else {
      playTrackAt(trackIdx, true);
    }
  };

  const handleMp3Upload = (files: FileList | null) => {
    if (!files || !files.length) return;
    const added: MusicTrack[] = Array.from(files).map((f, i) => ({
      id: `mp3-${Date.now()}-${i}`,
      title: f.name.replace(/\.[^.]+$/, ''),
      artist: 'Nhạc từ máy của bạn',
      duration: 'MP3',
      kind: 'custom',
      url: URL.createObjectURL(f),
    }));
    setCustomTracks((prev) => [...added, ...prev]);
    setTrackIdx(0);
    setIsPlaying(true);
    ambientMusic.startUrl(added[0].url!, () => playTrackAt(1, true));
  };

  // Search suggestions
  const searchMatches = useMemo(() => {
    const q = normalizeVi(filterState.query.trim());
    if (!q) return allBooks.slice(0, 8);
    return allBooks
      .filter(
        (b) =>
          normalizeVi(b.title).includes(q) ||
          normalizeVi(b.author).includes(q) ||
          normalizeVi(b.genre).includes(q)
      )
      .slice(0, 12);
  }, [allBooks, filterState.query]);

  // Filter logic for Filter Panel
  const authorsList = useMemo(
    () => Array.from(new Set(allBooks.map((b) => b.author))).sort(),
    [allBooks]
  );

  const filteredList = useMemo(() => {
    return allBooks.filter((b) => {
      const m = metaMap[getBookMetaKey(b)];
      const st = m?.status || 'none';
      const rating = m?.rating || 0;
      if (filterState.status === 'unread' && st !== 'none') return false;
      if (
        filterState.status !== 'all' &&
        filterState.status !== 'unread' &&
        st !== filterState.status
      ) {
        return false;
      }
      if (filterState.minRating > 0 && rating < filterState.minRating) return false;
      if (filterState.author && b.author !== filterState.author) return false;
      return true;
    });
  }, [allBooks, filterState, metaMap]);

  const isFilterActive =
    filterState.status !== 'all' || filterState.minRating > 0 || Boolean(filterState.author);

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqBook.trim() || !reqAuthor.trim() || !reqReason.trim()) return;
    const next = addBookRequest({
      book: reqBook.trim(),
      author: reqAuthor.trim(),
      reason: reqReason.trim(),
    });
    setReqHistory(next);
    setReqBook('');
    setReqAuthor('');
    setReqReason('');
    setReqStatus('Đã ghi nhận yêu cầu sách của bạn trên thiết bị này!');
    window.setTimeout(() => setReqStatus(''), 4000);
  };

  return (
    <>
      <div className={`mu ${isPlaying ? 'on' : ''}`} id="mu">
        {/* Top Row: Search + Theme + Lite + Audiobook + Recent + Filter */}
        <div className="search-theme-row">
          <div className="sr" id="sr" role="search" ref={searchRef}>
            {searchFocused && (
              <div className="sr-list" id="srl" role="listbox" aria-label="Gợi ý truyện">
                {searchMatches.length === 0 ? (
                  <div className="px-3 py-2 text-xs opacity-60">Không tìm thấy sách phù hợp.</div>
                ) : (
                  searchMatches.map((b) => (
                    <button
                      key={`${b.bookId}-${b.personalId || 'pub'}`}
                      type="button"
                      onClick={() => {
                        setSearchFocused(false);
                        onJumpToBook(b);
                      }}
                    >
                      <span className="truncate font-medium">{b.title}</span>
                      <small className="opacity-60 shrink-0 text-[11px]">{b.author}</small>
                    </button>
                  ))
                )}
              </div>
            )}

            <label className="sr-box" htmlFor="srq">
              <Search />
              <input
                id="srq"
                type="text"
                placeholder="Tìm truyện…"
                value={filterState.query}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchFocused(true);
                  onFilterChange({ ...filterState, query: e.target.value });
                }}
                autoComplete="off"
                spellCheck={false}
              />
              {filterState.query && (
                <button
                  type="button"
                  aria-label="Xóa tìm kiếm"
                  onClick={() => onFilterChange({ ...filterState, query: '' })}
                  className="text-base leading-none opacity-60 hover:opacity-100 px-1"
                >
                  ×
                </button>
              )}
            </label>
          </div>

          <button
            type="button"
            className="dock-pill-btn w-9 !px-0"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
            title="Chế độ sáng / tối"
          >
            {isDark ? <Moon className="w-4 h-4 text-[#f4e7c4]" /> : <Sun className="w-4 h-4" />}
          </button>

          <button
            type="button"
            className="dock-pill-btn"
            onClick={onToggleLite}
            aria-pressed={isLite}
            title="Chuyển chế độ Lite (mượt cho máy yếu) / Full"
          >
            {isLite ? '✨ Full' : '⚡ Lite'}
          </button>

          <button
            type="button"
            className="dock-pill-btn"
            onClick={onOpenAudiobook}
            title="Nghe Sách nói Khoaverse"
          >
            <Headphones className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sách nói</span>
          </button>

          <div className="relative">
            <button
              type="button"
              className="dock-pill-btn w-9 !px-0"
              onClick={() => {
                setRecentOpen((v) => !v);
                setFilterOpen(false);
              }}
              title="5 sách đọc gần đây"
              aria-label="Lịch sử đọc gần đây"
            >
              <Clock className="w-4 h-4" />
            </button>

            {recentOpen && (
              <div className="absolute right-0 bottom-11 w-72 rounded-2xl bg-[#faf8f2]/95 dark:bg-[#242934]/95 border border-black/15 dark:border-white/15 shadow-2xl backdrop-blur-xl p-3 z-50">
                <div className="flex items-baseline justify-between mb-2">
                  <strong className="text-xs font-bold">Đọc gần đây</strong>
                  <small className="text-[10px] opacity-60">Chỉ lưu trên thiết bị này</small>
                </div>
                {recentBooks.length === 0 ? (
                  <p className="text-xs opacity-65 py-4 text-center">Bạn chưa mở đọc cuốn sách nào.</p>
                ) : (
                  <div className="space-y-1.5">
                    {recentBooks.map((item) => {
                      const match = allBooks.find(
                        (b) => b.bookId === item.bookId && b.personalId === item.personalId
                      );
                      if (!match) return null;
                      return (
                        <button
                          key={`${item.bookId}-${item.personalId || 'p'}`}
                          type="button"
                          onClick={() => {
                            setRecentOpen(false);
                            onOpenBookDetail(match);
                          }}
                          className="w-full flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{item.title}</div>
                            <div className="text-[10px] opacity-65 truncate">{item.author}</div>
                          </div>
                          <span className="text-[10px] font-semibold tabular-nums opacity-70 shrink-0">
                            Tr. {item.page}/{item.totalPages}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className={`dock-pill-btn w-9 !px-0 relative ${isFilterActive ? 'text-[#1F3FB0] dark:text-[#9eb4ff]' : ''}`}
            onClick={() => {
              setFilterOpen((v) => !v);
              setRecentOpen(false);
            }}
            title="Lọc kệ & chọn sách ngẫu nhiên"
            aria-label="Lọc kệ sách"
          >
            <Filter className="w-4 h-4" />
            {isFilterActive && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500" />
            )}
          </button>
        </div>

        {/* Playlist Popover */}
        {playlistOpen && (
          <div className="rounded-2xl bg-[#faf8f2]/95 dark:bg-[#242934]/95 border border-black/15 dark:border-white/15 shadow-2xl backdrop-blur-xl p-3 max-h-64 overflow-y-auto">
            <div className="flex flex-wrap items-center gap-2 pb-2.5 mb-2 border-b border-black/10 dark:border-white/10">
              <label className="inline-flex items-center gap-1 bg-[#1F3FB0] text-white px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer">
                <span>＋ Thêm nhạc MP3</span>
                <input
                  type="file"
                  accept="audio/mpeg,audio/mp3,.mp3,audio/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleMp3Upload(e.target.files)}
                />
              </label>
              <button
                type="button"
                onClick={() => playTrackAt(customTracks.length, true)}
                className="text-[11px] px-2.5 py-1.5 rounded-xl border border-black/20 dark:border-white/20"
              >
                ♫ Tuyển tập Richard Clayderman
              </button>
            </div>

            <div className="space-y-1">
              {tracks.map((t, idx) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => playTrackAt(idx, true)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs ${
                    idx === trackIdx % tracks.length
                      ? 'bg-[#1F3FB0]/12 text-[#1F3FB0] dark:bg-[#9eb4ff]/15 dark:text-[#9eb4ff] font-semibold'
                      : 'hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="truncate">{t.title}</span>
                  <small className="opacity-60 shrink-0">{t.duration}</small>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Row 2: Music Bar + Yêu cầu sách */}
        <div className="mu-actions">
          <div className="mu-bar">
            <span className="eq" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <button
              type="button"
              className="mu-t"
              onClick={() => setPlaylistOpen((v) => !v)}
              aria-label="Mở danh sách nhạc"
            >
              <b>{currentTrack.title}</b>
              <small>{currentTrack.artist}</small>
            </button>
            <button
              type="button"
              className="mu-b"
              onClick={() => playTrackAt(trackIdx - 1, true)}
              aria-label="Bài trước"
            >
              <svg viewBox="0 0 24 24">
                <path d="M6 5v14" />
                <path d="M19 5L9 12l10 7z" />
              </svg>
            </button>
            <button
              type="button"
              className="mu-b"
              onClick={() => playTrackAt(trackIdx + 1, true)}
              aria-label="Bài sau"
            >
              <svg viewBox="0 0 24 24">
                <path d="M18 5v14" />
                <path d="M5 5l10 7-10 7z" />
              </svg>
            </button>
            <button
              type="button"
              className={`sw ${isPlaying ? 'on' : ''}`}
              role="switch"
              aria-checked={isPlaying}
              aria-label="Bật tắt nhạc nền"
              onClick={toggleMusic}
            />
          </div>

          <button
            type="button"
            className="book-request-open inline-flex items-center gap-1"
            onClick={() => setRequestOpen(true)}
            title="Yêu cầu thêm sách mới"
            aria-label="Yêu cầu sách"
          >
            <Plus className="w-4 h-4 md:hidden" />
            <span className="bro-t">＋ Yêu cầu sách</span>
          </button>
        </div>
      </div>

      {/* Filter Shelf Panel (.fltp) */}
      {filterOpen && (
        <div className="fixed inset-x-0 bottom-[106px] z-50 flex justify-center px-3 pointer-events-none">
          <div className="pointer-events-auto w-full max-w-[430px] rounded-2xl bg-[#faf8f2]/97 dark:bg-[#242934]/97 text-slate-900 dark:text-slate-100 border border-black/15 dark:border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[65dvh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-black/10 dark:border-white/10">
              <strong className="text-sm font-bold">Lọc kệ sách ({filteredList.length} cuốn)</strong>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="w-7 h-7 rounded-full bg-black/10 dark:bg-white/10 grid place-items-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 space-y-3 overflow-y-auto">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, label: 'Tất cả' },
                  { id: 'want' as const, label: 'Muốn đọc' },
                  { id: 'reading' as const, label: 'Đang đọc' },
                  { id: 'done' as const, label: 'Đã đọc' },
                  { id: 'unread' as const, label: 'Chưa đánh dấu' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onFilterChange({ ...filterState, status: c.id })}
                    className={`px-3 h-7 rounded-full text-xs font-semibold border transition-colors ${
                      filterState.status === c.id
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                        : 'border-black/20 dark:border-white/20 opacity-80'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={filterState.minRating}
                  onChange={(e) =>
                    onFilterChange({ ...filterState, minRating: Number(e.target.value) })
                  }
                  className="h-8 px-2 rounded-lg border border-black/20 dark:border-white/20 bg-white/70 dark:bg-white/10 text-xs"
                >
                  <option value={0}>Mọi đánh giá sao</option>
                  <option value={3}>Từ 3★ trở lên</option>
                  <option value={4}>Từ 4★ trở lên</option>
                  <option value={5}>Chỉ 5★</option>
                </select>

                <select
                  value={filterState.author}
                  onChange={(e) => onFilterChange({ ...filterState, author: e.target.value })}
                  className="h-8 px-2 rounded-lg border border-black/20 dark:border-white/20 bg-white/70 dark:bg-white/10 text-xs"
                >
                  <option value="">Mọi tác giả</option>
                  {authorsList.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div className="max-h-44 overflow-y-auto divide-y divide-black/10 dark:divide-white/10 border-t border-black/10 dark:border-white/10">
                {filteredList.slice(0, 20).map((b) => (
                  <button
                    key={`${b.bookId}-${b.personalId || 'f'}`}
                    type="button"
                    onClick={() => {
                      setFilterOpen(false);
                      onJumpToBook(b);
                    }}
                    className="w-full flex items-center gap-2.5 py-2 px-1 text-left hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <div className="w-7 h-10 rounded overflow-hidden shrink-0">
                      <BookCoverArtwork book={b} compact />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{b.title}</div>
                      <div className="text-[11px] opacity-65 truncate">{b.author}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 p-3 border-t border-black/10 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  const pool = filteredList.length ? filteredList : allBooks;
                  const pick = pool[Math.floor(Math.random() * pool.length)];
                  if (pick) {
                    setFilterOpen(false);
                    onJumpToBook(pick);
                  }
                }}
                className="flex-1 h-9 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Chọn ngẫu nhiên</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onFilterChange({ status: 'all', minRating: 0, author: '', query: '' })
                }
                className="h-9 px-4 rounded-full bg-black/10 dark:bg-white/15 text-xs font-semibold"
              >
                Đặt lại
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Book Request Dialog */}
      {requestOpen && (
        <div className="don" role="dialog" aria-modal="true" aria-label="Yêu cầu thêm sách">
          <div className="don-g max-w-md w-full !items-stretch">
            <div className="flex items-center justify-between w-full">
              <strong className="font-serif text-xl">📚 Yêu cầu thêm sách</strong>
              <button
                type="button"
                className="w-8 h-8 rounded-full bg-black/10 grid place-items-center"
                onClick={() => setRequestOpen(false)}
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="flex flex-col gap-2.5">
              <input
                value={reqBook}
                onChange={(e) => setReqBook(e.target.value)}
                maxLength={180}
                required
                placeholder="Tên sách *"
                className="h-10 px-3 rounded-xl border border-black/15 bg-white/80 text-sm"
              />
              <input
                value={reqAuthor}
                onChange={(e) => setReqAuthor(e.target.value)}
                maxLength={140}
                required
                placeholder="Tên tác giả *"
                className="h-10 px-3 rounded-xl border border-black/15 bg-white/80 text-sm"
              />
              <textarea
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                maxLength={1200}
                required
                rows={3}
                placeholder="Lý do muốn thêm sách *"
                className="p-3 rounded-xl border border-black/15 bg-white/80 text-sm resize-none"
              />
              <button
                type="submit"
                className="h-10 rounded-full bg-[#1F3FB0] text-white text-xs font-bold uppercase tracking-wider"
              >
                Gửi yêu cầu
              </button>
              {reqStatus && (
                <p className="text-xs text-emerald-700 font-medium text-center" role="status">
                  {reqStatus}
                </p>
              )}
            </form>

            {reqHistory.length > 0 && (
              <div className="pt-2 border-t border-black/10 max-h-32 overflow-y-auto space-y-1">
                <div className="text-[11px] font-semibold opacity-65">Yêu cầu đã gửi gần đây</div>
                {reqHistory.slice(0, 4).map((r) => (
                  <div key={r.id} className="text-xs bg-white/60 rounded-lg px-2.5 py-1.5">
                    <strong>{r.book}</strong> · <span className="opacity-70">{r.author}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
