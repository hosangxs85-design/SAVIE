import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Info,
  Layers,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { buildSavieBookMesh } from '../../engines/bookMeshBuilder';
import {
  attachRoomEnvironment,
  detectWebGLProfile,
  scheduleNextThreeFrame,
} from '../../engines/webglSupport';
import { applyEditionSelectionToBook, toProxyCoverUrl } from '../../lib/bookHelpers';
import { isSafeHttpUrl } from '../../lib/errors';
import { formatFileSize } from '../../lib/vietnamese';
import { fetchWorkEditions } from '../../services/bookIntelligenceService';
import { downloadAuthorizedPersonalBook } from '../../services/personalBookService';
import { useToast } from '../../context/ToastContext';
import { BookStatusControls } from '../common/BookStatusBadges';
import { VerificationBadgePanel } from '../common/VerificationBadgePanel';
import type {
  ReadingStatus,
  SavieBook,
  SavieEdition,
  SavieReadingProgress,
} from '../../types/savie';

interface BookDetailStudioProps {
  book: SavieBook;
  progress?: SavieReadingProgress;
  effectsQuality: 'lite' | 'standard' | 'high';
  reduceMotion: boolean;
  onBackToShelf: () => void;
  onStartReading: (book: SavieBook) => void;
  onUpdateProgressMeta: (
    book: SavieBook,
    patch: { status?: ReadingStatus; isFavorite?: boolean; rating?: number }
  ) => void;
  onDeletePersonalBook: (book: SavieBook) => Promise<void>;
}

const ANGLE_PRESETS: { id: string; label: string; x: number; y: number }[] = [
  { id: 'front', label: 'Bìa trước', x: -0.04, y: 0.28 },
  { id: 'spine', label: 'Gáy sách', x: -0.03, y: Math.PI / 2 },
  { id: 'back', label: 'Bìa sau', x: -0.04, y: Math.PI - 0.22 },
  { id: 'edge', label: 'Cạnh giấy', x: -0.1, y: -Math.PI / 2 + 0.16 },
];

export const BookDetailStudio: React.FC<BookDetailStudioProps> = ({
  book: initialBook,
  progress,
  effectsQuality,
  reduceMotion,
  onBackToShelf,
  onStartReading,
  onUpdateProgressMeta,
  onDeletePersonalBook,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();

  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [extraEditions, setExtraEditions] = useState<SavieEdition[]>([]);
  const [selectedEditionId, setSelectedEditionId] = useState<string | undefined>(
    initialBook.selectedEditionId
  );
  const [loadingEditions, setLoadingEditions] = useState(false);

  const book = useMemo(() => {
    const mergedEditions = [
      ...(initialBook.editions || []),
      ...extraEditions.filter(
        (ex) => !(initialBook.editions || []).some((orig) => orig.id === ex.id)
      ),
    ];
    const withEditions: SavieBook = {
      ...initialBook,
      editions: mergedEditions,
    };
    if (!selectedEditionId) return withEditions;
    return applyEditionSelectionToBook(withEditions, selectedEditionId);
  }, [extraEditions, initialBook, selectedEditionId]);

  const rotTargetRef = useRef({ x: -0.05, y: 0.28 });
  const zoomTargetRef = useRef(0); // -0.9 .. +1.1
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  useEffect(() => {
    rotTargetRef.current = { x: -0.05, y: 0.28 };
    zoomTargetRef.current = 0;
    setExtraEditions([]);
    setSelectedEditionId(initialBook.selectedEditionId);
  }, [initialBook.bookKey, initialBook.selectedEditionId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const webgl = detectWebGLProfile();
    const dpr = effectsQuality === 'lite' ? 1 : webgl.pixelRatio;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: webgl.antialias,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth || 440, container.clientHeight || 460);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = webgl.shadows && effectsQuality !== 'lite';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const disposeEnv = attachRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      40
    );
    camera.position.set(0, 0.1, 4.9);

    const hemi = new THREE.HemisphereLight('#FFFFFF', '#94A3B8', 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFF8EE', 1.65);
    key.position.set(3.5, 4.5, 5.5);
    if (renderer.shadowMap.enabled) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
    }
    scene.add(key);

    const rim = new THREE.DirectionalLight('#DBEAFE', 0.7);
    rim.position.set(-4.0, 2.0, -3.0);
    scene.add(rim);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const model = buildSavieBookMesh(book, { maxAnisotropy, scale: 1.08 });
    scene.add(model.group);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.style.cursor = 'grabbing';
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotTargetRef.current.y += dx * 0.012;
      rotTargetRef.current.x = THREE.MathUtils.clamp(
        rotTargetRef.current.x + dy * 0.01,
        -1.25,
        1.25
      );
    };

    const onUp = () => {
      dragging = false;
      renderer.domElement.style.cursor = 'grab';
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomTargetRef.current = THREE.MathUtils.clamp(
        zoomTargetRef.current + e.deltaY * 0.002,
        -0.9,
        1.1
      );
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resizeObs = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    let curRotX = rotTargetRef.current.x;
    let curRotY = rotTargetRef.current.y;
    let curZ = 4.9;
    let prev = performance.now();
    let frameHandle: { cancel: () => void } | null = null;
    let disposed = false;

    const tick = () => {
      if (disposed || document.visibilityState === 'hidden') return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;

      const damp = reduceMotionRef.current ? 1 : 1 - Math.exp(-10 * dt);
      curRotX = THREE.MathUtils.lerp(curRotX, rotTargetRef.current.x, damp);
      curRotY = THREE.MathUtils.lerp(curRotY, rotTargetRef.current.y, damp);
      curZ = THREE.MathUtils.lerp(curZ, 4.9 + zoomTargetRef.current * 1.35, damp);

      model.group.rotation.set(curRotX, curRotY, 0);
      camera.position.z = curZ;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
      frameHandle = scheduleNextThreeFrame(renderer, webgl.isSoftwareGl, tick);
    };

    const onVisibilityChange = () => {
      if (disposed) return;
      if (document.visibilityState === 'visible') {
        prev = performance.now();
        frameHandle?.cancel();
        frameHandle = scheduleNextThreeFrame(renderer, webgl.isSoftwareGl, tick);
      } else {
        frameHandle?.cancel();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    frameHandle = scheduleNextThreeFrame(renderer, webgl.isSoftwareGl, tick);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      frameHandle?.cancel();
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      model.dispose();
      disposeEnv();
      renderer.dispose();
    };
  }, [book, effectsQuality]);

  const handleLoadOpenLibraryEditions = async () => {
    const workKey = book.work?.openLibraryWorkKey;
    if (!workKey || loadingEditions) return;
    setLoadingEditions(true);
    try {
      const res = await fetchWorkEditions(workKey);
      const mapped: SavieEdition[] = res.editions
        .filter((ed) => ed.isbn13 || ed.isbn10 || ed.coverUrl || ed.publisher)
        .slice(0, 10)
        .map((ed) => ({
          id: `ol:${ed.id}`,
          workId: book.work?.id || book.id,
          editionLabel: ed.editionLabel || `${ed.publisher || 'Open Library'} (${ed.publishedYear || 'N/A'})`,
          isbn10: ed.isbn10,
          isbn13: ed.isbn13,
          publisher: ed.publisher,
          publishedYear: ed.publishedYear,
          language: ed.language || book.language,
          pageCount: ed.pageCount,
          dimensions: ed.dimensions,
          frontCoverUrl: toProxyCoverUrl(ed.coverUrl),
          spineUrl: null,
          backCoverUrl: null,
          coverImageSourceUrl: ed.coverUrl,
          coverProvider: ed.coverProvider || 'Open Library Covers API',
          dataProvider: ed.dataProvider || 'Open Library Editions API',
          dataSourceUrl: ed.dataSourceUrl,
          coverVerified: Boolean(ed.coverUrl),
          verificationStatus: ed.coverUrl ? 'verified' : 'partially_verified',
          contentFormat: book.canRead ? 'chapters' : 'info_only',
          legalSourceUrl: book.legalSourceUrl || ed.dataSourceUrl,
          gutenbergId: book.gutenbergId ?? null,
          canRead: book.canRead,
          canDownload: book.canDownload,
          copyrightInfo: book.copyrightInfo,
        }));
      setExtraEditions(mapped);
      showToast(`Đã tải ${mapped.length} ấn bản xác thực từ Open Library.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể tra cứu danh sách ấn bản.', 'error');
    } finally {
      setLoadingEditions(false);
    }
  };

  const handleDownload = async () => {
    if (!book.canDownload || downloading) return;
    setDownloading(true);
    try {
      await downloadAuthorizedPersonalBook(book);
      showToast('Đã tải xuống tệp sách cá nhân.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể tải xuống.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const currentRating = progress?.rating || 0;

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-24 md:pb-12 px-4 md:px-8 py-6 max-w-6xl mx-auto">
      <div className="mb-5">
        <button
          type="button"
          onClick={onBackToShelf}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại thư viện</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: 3D 6-Face Book Inspector */}
        <section className="lg:col-span-5 bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="relative aspect-[4/4.6] w-full rounded-xl bg-gradient-to-b from-slate-100 to-slate-200/70 dark:from-slate-900 dark:to-slate-950 overflow-hidden">
            {!webglFailed ? (
              <div ref={mountRef} className="w-full h-full" />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6">
                <div
                  className="w-48 aspect-[2/3] rounded-lg shadow-lg p-5 flex flex-col justify-between"
                  style={{ backgroundColor: book.primaryColor, color: book.secondaryColor }}
                >
                  <span className="text-[11px] uppercase tracking-wider opacity-80">{book.genre}</span>
                  <span className="font-savie-serif text-xl font-semibold">{book.title}</span>
                  <span className="text-xs opacity-85">{book.author}</span>
                </div>
              </div>
            )}

            {/* Zoom Quick Controls */}
            <div className="absolute top-3 right-3 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  zoomTargetRef.current = Math.max(-0.9, zoomTargetRef.current - 0.3);
                }}
                className="h-9 w-9 rounded-lg bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                title="Phóng to"
                aria-label="Phóng to sách"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  zoomTargetRef.current = Math.min(1.1, zoomTargetRef.current + 0.3);
                }}
                className="h-9 w-9 rounded-lg bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                title="Thu nhỏ"
                aria-label="Thu nhỏ sách"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 360° Quick Face Presets */}
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {ANGLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  rotTargetRef.current = { x: preset.x, y: preset.y };
                }}
                className="h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-center text-[11px] text-slate-500">
            Kéo trực tiếp lên cuốn sách để xoay 360° · Kiểm tra bìa trước, gáy, bìa sau và cạnh giấy
          </p>
        </section>

        {/* Right Column: Work, Edition Selector, Verification, Status & Actions */}
        <section className="lg:col-span-7 bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 space-y-5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400 mb-2">
              {[book.genre, book.publishedYear, book.language].filter(Boolean).join(' · ')}
            </div>

            <h1 className="font-savie-serif text-3xl md:text-4xl font-semibold text-slate-900 dark:text-white leading-tight">
              {book.title}
            </h1>
            {book.originalTitle && book.originalTitle !== book.title && (
              <p className="text-xs text-slate-500 mt-1">
                Tên nguyên tác: <span className="italic">{book.originalTitle}</span>
              </p>
            )}
            <p className="text-base text-slate-600 dark:text-slate-300 mt-1.5 font-medium">
              {book.author}
            </p>
          </div>

          {book.description && (
            <p className="text-sm md:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
              {book.description}
            </p>
          )}

          {/* Work vs Edition Selector + Open Library Lookup */}
          {(book.editions && book.editions.length > 0) || book.work?.openLibraryWorkKey ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                  <span>Ấn bản đang chọn ({book.editions?.length || 1} ấn bản)</span>
                </span>
                {book.work?.openLibraryWorkKey && (
                  <button
                    type="button"
                    disabled={loadingEditions}
                    onClick={() => void handleLoadOpenLibraryEditions()}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingEditions ? 'animate-spin' : ''}`} />
                    <span>{loadingEditions ? 'Đang tra cứu…' : 'Tra cứu thêm ấn bản Open Library'}</span>
                  </button>
                )}
              </div>

              {book.editions && book.editions.length > 0 && (
                <select
                  aria-label="Chọn ấn bản sách"
                  value={selectedEditionId || book.editions[0].id}
                  onChange={(e) => setSelectedEditionId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-[var(--savie-surface)] text-xs font-medium text-slate-800 dark:text-slate-100"
                >
                  {book.editions.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {ed.editionLabel}
                      {ed.isbn13 ? ` · ISBN-13: ${ed.isbn13}` : ed.isbn10 ? ` · ISBN-10: ${ed.isbn10}` : ''}
                      {ed.coverVerified ? ' · Có bìa thật' : ' · Chưa có bìa'}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : null}

          {/* Compact Bibliographic Grid — only render fields that truly exist */}
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-slate-200 dark:border-slate-800 text-xs">
            {book.publisher && (
              <div>
                <dt className="text-slate-500 mb-0.5">Nhà xuất bản</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">{book.publisher}</dd>
              </div>
            )}
            {book.isbn13 && (
              <div>
                <dt className="text-slate-500 mb-0.5">ISBN-13</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white">{book.isbn13}</dd>
              </div>
            )}
            {book.isbn10 && (
              <div>
                <dt className="text-slate-500 mb-0.5">ISBN-10</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white">{book.isbn10}</dd>
              </div>
            )}
            {book.pageCount && (
              <div>
                <dt className="text-slate-500 mb-0.5">Số trang</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {book.pageCount} trang
                </dd>
              </div>
            )}
            {book.dimensions && (
              <div>
                <dt className="text-slate-500 mb-0.5">Kích thước</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">{book.dimensions}</dd>
              </div>
            )}
            {book.chapterCount ? (
              <div>
                <dt className="text-slate-500 mb-0.5">Số chương đã nạp</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {book.chapterCount} chương
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-slate-500 mb-0.5">Phân phối nội dung</dt>
              <dd className="font-semibold text-slate-900 dark:text-white">
                {book.canRead ? 'Toàn văn hợp pháp' : 'Thông tin thư mục & nguồn gốc'}
              </dd>
            </div>
          </dl>

          {/* SAVIE Bibliographic & Cover Verification Panel */}
          <VerificationBadgePanel
            verification={book.verification}
            legalSourceUrl={book.legalSourceUrl}
            dataSourceUrl={book.dataSourceUrl}
            coverImageSourceUrl={book.coverImageSourceUrl}
            coverProvider={book.coverProvider}
          />

          {/* Reading Status, Independent Favorite & Star Rating */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Đánh dấu cá nhân
              </span>
              <BookStatusControls
                book={book}
                progress={progress}
                onUpdateProgressMeta={onUpdateProgressMeta}
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Đánh giá cá nhân
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() =>
                      onUpdateProgressMeta(book, {
                        rating: currentRating === star ? 0 : star,
                      })
                    }
                    aria-label={`Đánh giá ${star} sao`}
                    className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= currentRating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {progress && progress.currentPage > 1 && (
            <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900 flex items-center justify-between gap-3">
              <div className="text-xs text-blue-950 dark:text-blue-100">
                Tiến độ đã lưu: <strong>Trang {progress.currentPage}/{progress.totalPages}</strong> (
                {progress.progressPercent}%)
              </div>
            </div>
          )}

          {!book.canRead && (
            <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-xs space-y-2">
              <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Tác phẩm thuộc diện bảo hộ bản quyền ({book.copyrightInfo})
                  </p>
                  <p className="mt-0.5 opacity-90">
                    SAVIE tôn trọng bản quyền xuất bản: chỉ lưu dữ liệu thư mục, bìa sách thật xác
                    thực và không tạo chương giả từ bản tóm tắt.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {book.canRead ? (
              <button
                type="button"
                onClick={() => onStartReading(book)}
                className="min-h-[44px] px-6 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  {book.gutenbergId && book.chapters.length === 0
                    ? 'Nạp toàn văn & Đọc sách'
                    : progress && progress.currentPage > 1
                      ? 'Đọc tiếp sách'
                      : 'Đọc sách'}
                </span>
              </button>
            ) : (
              (book.legalSourceUrl || book.dataSourceUrl) &&
              isSafeHttpUrl(book.legalSourceUrl || book.dataSourceUrl || '') && (
                <a
                  href={book.legalSourceUrl || book.dataSourceUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Xem nguồn xuất bản chính thức</span>
                </a>
              )
            )}

            <button
              type="button"
              onClick={onBackToShelf}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Quay lại thư viện
            </button>

            <button
              type="button"
              onClick={() => setDetailsExpanded((v) => !v)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Info className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span>Xem thông số 3D &amp; bản quyền</span>
              {detailsExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {book.canDownload && (
              <button
                type="button"
                disabled={downloading}
                onClick={() => void handleDownload()}
                className="min-h-[44px] px-4 rounded-xl border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-sm font-medium inline-flex items-center gap-1.5 hover:bg-blue-50 dark:hover:bg-blue-950/40 disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{downloading ? 'Đang tải…' : 'Tải xuống'}</span>
              </button>
            )}

            {book.origin === 'personal_private' &&
              (confirmDelete ? (
                <button
                  type="button"
                  onClick={() => void onDeletePersonalBook(book)}
                  className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Xác nhận xóa sách này</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[44px] px-4 rounded-xl border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-sm font-medium inline-flex items-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Xóa sách</span>
                </button>
              ))}
          </div>

          {/* Extended Physical 3D & Provenance Panel */}
          {detailsExpanded && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-xs space-y-2.5 text-slate-700 dark:text-slate-300">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <p>
                  <span className="text-slate-500">Nguồn bìa trước:</span>{' '}
                  <strong>
                    {book.coverSource === 'published'
                      ? `Bìa xuất bản xác thực (${book.coverProvider || 'Open Library'})`
                      : book.coverSource === 'user_uploaded'
                        ? 'Trích xuất từ tệp do bạn tải lên'
                        : 'Chưa có bìa xác thực (bìa trống trung thực)'}
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500">Gáy &amp; Bìa sau 3D:</span>{' '}
                  <strong>
                    {book.spineGenerated || book.backGenerated
                      ? 'Đồ họa thư mục SAVIE theo thông số ấn bản'
                      : 'Ảnh bìa gốc đầy đủ'}
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500">Độ dày mô hình 3D:</span>{' '}
                  <strong>{book.thicknessMm} mm · Chất liệu {book.coverMaterial}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Quyền đọc &amp; Phạm vi:</span>{' '}
                  <strong>{book.readingPermissionLabel}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Bản quyền / Ghi chú:</span>{' '}
                  <strong>{book.copyrightInfo}</strong>
                </p>
                {book.fileSizeBytes && (
                  <p>
                    <span className="text-slate-500">Dung lượng tệp:</span>{' '}
                    <strong>{formatFileSize(book.fileSizeBytes)}</strong>
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
