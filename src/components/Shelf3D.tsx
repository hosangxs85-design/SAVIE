import React, { useEffect, useRef, useState } from 'react';
import type { Book, BookUserMeta } from '../types/book';
import { getBookMetaKey } from '../utils/storage';
import { BookCoverArtwork } from './BookCoverArtwork';

interface Shelf3DProps {
  books: Book[];
  activeBookIndex: number;
  onActiveChange: (index: number) => void;
  onOpenDetail: (book: Book) => void;
  metaMap: Record<string, BookUserMeta>;
  isLite: boolean;
  hasFilterDim?: (book: Book) => boolean;
}

const mod = (n: number, m: number) => ((n % m) + m) % m;
const smoothstep = (x: number) => x * x * (3 - 2 * x);

export const Shelf3D: React.FC<Shelf3DProps> = ({
  books,
  activeBookIndex,
  onActiveChange,
  onOpenDetail,
  metaMap,
  isLite,
  hasFilterDim,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const tapeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const coverRefs = useRef<(HTMLDivElement | null)[]>([]);
  const spineRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [peekBook, setPeekBook] = useState<{ book: Book; x: number; y: number } | null>(null);

  // Physics refs
  const physRef = useRef({
    T: activeBookIndex,
    cur: activeBookIndex,
    sT: activeBookIndex,
    s: activeBookIndex,
    vel: 0,
    wait: 0,
    sD: 0,
    tX: 0,
    tY: 0,
    camX: 0,
    camY: 0,
    mx: -999,
    my: -999,
    pd: false,
    drag: false,
    moved: false,
    x0: 0,
    T0: 0,
    hov: -1,
    TT: 0,
    last: performance.now(),
    pr: [] as number[],
    lift: [] as number[],
  });

  // Sync external activeBookIndex jumps (tab switches, search picks, prev/next buttons)
  useEffect(() => {
    const p = physRef.current;
    if (books.length === 0) return;
    const currentMod = mod(Math.round(p.T), books.length);
    if (currentMod !== activeBookIndex) {
      let dm = mod(activeBookIndex - Math.round(p.T), books.length);
      if (dm > books.length / 2) dm -= books.length;
      p.T = Math.round(p.T) + dm;
    }
  }, [activeBookIndex, books.length]);

  // Ambient dust particle canvas
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas || isLite) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const dots = Array.from({ length: 28 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.7 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.14,
      vy: -0.06 - Math.random() * 0.15,
      a: 0.08 + Math.random() * 0.16,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const dark = document.documentElement.classList.contains('theme-dark');
      ctx.fillStyle = dark ? '#e7e2d5' : '#5e5648';
      for (const d of dots) {
        d.x += d.vx;
        d.y += d.vy;
        if (d.y < -10) {
          d.y = canvas.height + 10;
          d.x = Math.random() * canvas.width;
        }
        if (d.x < -10) d.x = canvas.width + 10;
        if (d.x > canvas.width + 10) d.x = -10;
        ctx.globalAlpha = d.a;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [isLite]);

  // Main 3D shelf physics loop
  useEffect(() => {
    const N = books.length;
    if (N === 0) return;

    const p = physRef.current;
    p.pr = Array(N).fill(0);
    p.lift = Array(N).fill(0);
    p.T = activeBookIndex;
    p.cur = activeBookIndex;
    p.sT = activeBookIndex;
    p.s = activeBookIndex;
    p.pr[mod(activeBookIndex, N)] = 1;

    let raf = 0;

    const getDims = () => {
      const W = window.innerWidth;
      const Hh = window.innerHeight;
      const isMob = W <= 767;
      const H = isMob ? Math.min(W * 0.52, Hh * 0.35) : Math.min(Hh * 0.44, W * 0.28);
      const ws = Math.max(26, H * 0.145);
      const d = H * 0.68;
      const gap = Math.max(8, ws * 0.3);
      return { W, Hh, H, ws, d, gap };
    };

    const applyVars = () => {
      const { H, ws, d } = getDims();
      const root = document.documentElement;
      root.style.setProperty('--ws', `${ws}px`);
      root.style.setProperty('--d', `${d}px`);
      root.style.setProperty('--H', `${H}px`);
    };
    applyVars();
    window.addEventListener('resize', applyVars);

    const frame = (now: number) => {
      const dtm = Math.min(0.05, (now - p.last) / 1000);
      p.last = now;
      p.TT += dtm;

      const { W, Hh, H, ws, d, gap } = getDims();
      const HN = Math.floor(N / 2);

      const Ti = Math.round(p.T);
      p.wait -= dtm;
      if (p.cur !== Ti && p.wait <= 0) {
        const diff = Math.abs(Ti - p.cur);
        const dir = Math.sign(Ti - p.cur);
        p.cur += dir;
        p.wait = isLite ? 0 : Math.max(0.08, 0.26 - 0.05 * (diff - 1));
        p.sD = isLite ? 0 : 0.08;
        if (isLite) p.sT = p.cur;
        onActiveChange(mod(p.cur, N));
      }

      if (p.sD > 0) {
        p.sD -= dtm;
        if (p.sD <= 0) p.sT = p.cur;
      }

      const df = p.sT - p.s;
      if (isLite || (Math.abs(df) < 1e-4 && Math.abs(p.vel) < 1e-3)) {
        p.s = p.sT;
        p.vel = 0;
      } else {
        const w = p.drag ? 14 : 9.5;
        p.vel += (w * w * df - 2 * w * p.vel) * dtm;
        p.s += p.vel * dtm;
      }

      if (Math.abs(p.s) > N * 4) {
        const shift = N * Math.round(p.s / N);
        p.s -= shift;
        p.sT -= shift;
        p.cur -= shift;
        p.T -= shift;
      }

      const curMod = mod(p.cur, N);
      for (let v = 0; v < N; v++) {
        const tg = v === curMod ? 1 : 0;
        p.pr[v] = isLite
          ? tg
          : p.pr[v] + Math.sign(tg - p.pr[v]) * Math.min(Math.abs(tg - p.pr[v]), dtm / 0.34);
      }

      const SC = Hh / 2;
      const onC =
        !isLite &&
        Math.abs(p.mx - W / 2) < 0.6 * d &&
        Math.abs(p.my - SC) < 0.6 * H &&
        p.cur === Math.round(p.T) &&
        Math.abs(p.cur - p.s) < 0.3;

      const kt = isLite ? 1 : 1 - Math.exp(-7 * dtm);
      const kL = isLite ? 1 : 1 - Math.exp(-12 * dtm);
      const AM = isLite ? 0 : 1;

      p.tY += ((onC ? ((p.mx - W / 2) / (0.55 * d)) * 9 : ((p.mx - W / 2) / W) * 4) - p.tY) * kt;
      p.tX += ((onC ? -((p.my - SC) / ((H || 2) / 2)) * 6 : 0) - p.tX) * kt;

      const kc2 = isLite ? 1 : 1 - Math.exp(-5 * dtm);
      p.camY += (((p.mx - W / 2) / W) * -5 + AM * Math.sin(p.TT * 0.35) * 1.1 - p.camY) * kc2;
      p.camX += (((p.my - SC) / (Hh || 1)) * 3 + AM * Math.sin(p.TT * 0.27) * 0.6 - p.camX) * kc2;

      if (stageRef.current) {
        stageRef.current.style.transform = `rotateX(${p.camX.toFixed(2)}deg) rotateY(${p.camY.toFixed(2)}deg)`;
      }

      // Compute book positions along infinite circular shelf
      const st = Math.ceil(p.s) - HN;
      const E = d - ws + 1.5 * gap;
      const U: number[] = [];
      const OP: number[] = [];
      let cum = 0;

      for (let k = 0; k < N; k++) {
        const idx = mod(st + k, N);
        const op = smoothstep(p.pr[idx] || 0);
        OP[k] = op;
        U[k] = (st + k) * (ws + gap) + E * (cum + op / 2);
        cum += op;
      }

      const f0 = Math.floor(p.s);
      const k0 = mod(f0 - st, N);
      const k1 = mod(k0 + 1, N);
      const us =
        U[k0] !== undefined && U[k1] !== undefined
          ? U[k0] + (p.s - f0) * (U[k1] - U[k0])
          : p.s * (ws + gap);

      for (let v = 0; v < N; v++) {
        const tapeEl = tapeRefs.current[v];
        if (!tapeEl) continue;

        const k = mod(v - st, N);
        const r = k + st - p.s;
        const ab = Math.abs(r);
        const x = (U[k] ?? 0) - us;

        if (Math.abs(x) > W / 2 + 1.6 * d) {
          tapeEl.style.display = 'none';
          continue;
        }
        tapeEl.style.display = '';

        const o = OP[k] ?? 0;
        const tg = p.hov === v && (p.pr[v] || 0) < 0.05 ? 1 : 0;
        p.lift[v] += (tg - p.lift[v]) * kL;

        const cc = Math.max(-4, Math.min(4, r));
        const yw = -cc * 1.2 * (1 - o);
        const zc = Math.abs(x) * 0.03 * (1 - o);
        const sw = AM * (1 - o) * Math.sin(p.TT * 1.3 + v * 0.8) * 0.9;
        const bob = AM * Math.sin(p.TT * 1.1 + v * 0.5);

        const tx = x;
        const ty = -o * 0.03 * H - p.lift[v] * 0.05 * H + bob * H * (0.003 + o * 0.005);
        const tz = o * 0.32 * H + zc + p.lift[v] * 0.06 * H;
        const rz = -4.2 * o + sw * 0.5 + bob * 0.4 * o;
        const rx = p.tX * o;
        const ry = yw + sw * 0.8 + (-90 + p.tY) * o;

        tapeEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateZ(${rz.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
        tapeEl.style.zIndex = String(Math.round(100 - ab * 4));

        const cvEl = coverRefs.current[v];
        const spEl = spineRefs.current[v];
        if (cvEl) {
          cvEl.classList.toggle('lit', o > 0.3);
          const gx = 50 + p.tY * 4 + Math.sin(p.TT * 0.8 + v) * 26 * AM;
          cvEl.style.setProperty('--gx', `${gx.toFixed(1)}%`);
          cvEl.style.setProperty('--gl', o > 0.05 ? o.toFixed(2) : '0');
          cvEl.style.setProperty('--sh', (Math.round((1 - o) * 45) / 100).toFixed(2));
        }
        if (spEl) {
          const sh1 = Math.round((o * 0.52 + (1 - o) * Math.min(ab * 0.035, 0.28)) * 100) / 100;
          spEl.style.setProperty('--sh', String(sh1));
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', applyVars);
    };
  }, [books, isLite, onActiveChange]);

  // Pointer & wheel interaction
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const p = physRef.current;
      p.mx = e.clientX;
      p.my = e.clientY;
      if (p.pd) {
        const dx = e.clientX - p.x0;
        if (Math.abs(dx) > 5) {
          p.moved = true;
          p.drag = true;
        }
        if (p.drag) {
          const ws = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ws')) || 52;
          p.T = p.T0 - dx / (ws + 14);
        }
      }
    };

    const onUp = () => {
      const p = physRef.current;
      if (p.pd && p.drag) {
        p.T = Math.round(p.T);
      }
      p.pd = false;
      p.drag = false;
      setTimeout(() => {
        p.moved = false;
      }, 20);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleWheel = (e: React.WheelEvent) => {
    if (books.length === 0) return;
    const dl = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const p = physRef.current;
    p.T += dl / 90;
    window.clearTimeout((p as unknown as { _wt?: number })._wt);
    (p as unknown as { _wt?: number })._wt = window.setTimeout(() => {
      p.T = Math.round(p.T);
    }, 150);
  };

  const statusLabel = (s: string) => {
    if (s === 'want') return 'M';
    if (s === 'reading') return 'Đ';
    if (s === 'done') return '✓';
    return '';
  };

  if (books.length === 0) {
    return (
      <section className="shelf flex items-center justify-center">
        <div className="text-center px-6 py-8 rounded-2xl border border-current/15 bg-white/40 dark:bg-slate-800/40 backdrop-blur-md">
          <p className="font-serif text-xl mb-1">Chưa có sách trong mục này</p>
          <p className="text-xs opacity-70">Hãy chọn tab khác hoặc nhấn “＋ Thêm sách PDF” để đưa sách vào kệ.</p>
        </div>
      </section>
    );
  }

  return (
    <>
      <canvas ref={bgCanvasRef} id="bg" aria-hidden="true" />
      <section
        className="shelf"
        id="shelf"
        aria-label="Kệ sách 3D Khoaverse"
        onWheel={handleWheel}
        onPointerDown={(e) => {
          const p = physRef.current;
          p.pd = true;
          p.x0 = e.clientX;
          p.T0 = p.T;
          p.moved = false;
          setPeekBook(null);
        }}
      >
        <div className="stage" id="stage" ref={stageRef}>
          {books.map((book, idx) => {
            const metaKey = getBookMetaKey(book);
            const meta = metaMap[metaKey];
            const st = meta?.status || 'none';
            const dimmed = hasFilterDim ? hasFilterDim(book) : false;

            return (
              <div
                key={`${metaKey}-${idx}`}
                className="tape"
                ref={(el) => {
                  tapeRefs.current[idx] = el;
                }}
                onPointerEnter={(e) => {
                  physRef.current.hov = idx;
                  if (idx !== activeBookIndex && window.innerWidth >= 768) {
                    setPeekBook({ book, x: e.clientX, y: e.clientY });
                  }
                }}
                onPointerLeave={() => {
                  if (physRef.current.hov === idx) physRef.current.hov = -1;
                  setPeekBook((prev) => (prev?.book.bookId === book.bookId ? null : prev));
                }}
                onClick={() => {
                  if (physRef.current.moved) return;
                  setPeekBook(null);
                  const curMod = mod(physRef.current.cur, books.length);
                  if (idx === curMod) {
                    onOpenDetail(book);
                  } else {
                    let dm = mod(idx - Math.round(physRef.current.T), books.length);
                    if (dm > books.length / 2) dm -= books.length;
                    physRef.current.T = Math.round(physRef.current.T) + dm;
                  }
                }}
                style={
                  {
                    '--c1': book.colors[0],
                    '--c2': book.colors[1],
                  } as React.CSSProperties
                }
              >
                {/* Spine */}
                <div
                  ref={(el) => {
                    spineRefs.current[idx] = el;
                  }}
                  className={`f sp ${dimmed ? 'dim' : ''}`}
                >
                  {st !== 'none' ? (
                    <span className="stm" data-s={st}>
                      {statusLabel(st)}
                    </span>
                  ) : (
                    <span className="il">
                      <BookCoverArtwork book={book} compact />
                    </span>
                  )}
                  <span className="tt">
                    <b>{book.title}</b>
                  </span>
                  <em>{book.year || '2026'}</em>
                </div>

                {/* Front Cover */}
                <div
                  ref={(el) => {
                    coverRefs.current[idx] = el;
                  }}
                  className={`f cv ${dimmed ? 'dim' : ''}`}
                >
                  <BookCoverArtwork book={book} />
                </div>

                {/* Back, Left Page Edges, Top, Bottom */}
                <div className="f bk" />
                <div className="f lf ex" />
                <div className="f tp ex" />
                <div className="f bt ex" />
              </div>
            );
          })}
        </div>
      </section>

      {/* Desktop Quick Peek Glass Card */}
      {peekBook && (
        <div
          id="kv-peek"
          style={{
            position: 'fixed',
            zIndex: 42,
            left: Math.min(window.innerWidth - 300, Math.max(12, peekBook.x - 140)),
            top: Math.max(76, peekBook.y - 190),
            width: 280,
            pointerEvents: 'none',
          }}
          className="p-3 rounded-2xl border border-white/75 bg-white/88 dark:bg-slate-800/90 dark:border-white/15 backdrop-blur-lg shadow-xl text-slate-900 dark:text-slate-100"
        >
          <div className="flex items-start gap-3">
            <div className="w-16 h-24 rounded overflow-hidden shrink-0 shadow">
              <BookCoverArtwork book={peekBook.book} compact />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#1F3FB0] dark:text-[#9eb4ff] truncate">
                {peekBook.book.genre} · {peekBook.book.year}
              </div>
              <div className="font-serif font-semibold text-base leading-snug line-clamp-2 mt-0.5">
                {peekBook.book.title}
              </div>
              <div className="text-xs opacity-70 truncate mt-0.5">{peekBook.book.author}</div>
              <p className="text-[11px] leading-relaxed opacity-80 line-clamp-2 mt-1.5">
                {peekBook.book.synopsis}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
