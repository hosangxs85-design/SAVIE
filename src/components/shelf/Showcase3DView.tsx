import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BookOpen,
  Download,
  ExternalLink,
  FileUp,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import { buildSavieBookMesh, type BuiltBookModel } from '../../engines/bookMeshBuilder';
import {
  attachRoomEnvironment,
  detectWebGLProfile,
  scheduleNextThreeFrame,
} from '../../engines/webglSupport';
import { TAB_GROUPS } from '../../data/books';
import { matchesBookQuery } from '../../lib/bookHelpers';
import { isSafeHttpUrl } from '../../lib/errors';
import { downloadAuthorizedPersonalBook } from '../../services/personalBookService';
import { useToast } from '../../context/ToastContext';
import { BookStatusControls } from '../common/BookStatusBadges';
import { VerificationBadgePanel } from '../common/VerificationBadgePanel';
import type { CategoryFilterId } from './LibraryShelf3D';
import type { ReadingStatus, SavieBook, SavieReadingProgress } from '../../types/savie';

interface Showcase3DViewProps {
  books: SavieBook[];
  progressMap: Record<string, SavieReadingProgress>;
  searchQuery: string;
  onClearSearch: () => void;
  activeCategory: CategoryFilterId;
  onCategoryChange: (id: CategoryFilterId) => void;
  onStartReading: (book: SavieBook) => void;
  onOpenUpload: () => void;
  onUpdateProgressMeta: (
    book: SavieBook,
    patch: { status?: ReadingStatus; isFavorite?: boolean; rating?: number }
  ) => void;
  selectedBookKey: string | null;
  onSelectBookKey: (key: string | null) => void;
  effectsQuality: 'lite' | 'standard' | 'high';
  reduceMotion: boolean;
}

interface ShowcaseSlotRuntime {
  book: SavieBook;
  model: BuiltBookModel;
  overviewPos: THREE.Vector3;
  overviewRotY: number;
  dockedPos: THREE.Vector3;
  phase: number;
  curPos: THREE.Vector3;
  curRotX: number;
  curRotY: number;
  curRotZ: number;
  curScale: number;
}

export const Showcase3DView: React.FC<Showcase3DViewProps> = ({
  books,
  progressMap,
  searchQuery,
  onClearSearch,
  activeCategory,
  onCategoryChange,
  onStartReading,
  onOpenUpload,
  onUpdateProgressMeta,
  selectedBookKey,
  onSelectBookKey,
  effectsQuality,
  reduceMotion,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();
  const [hoveredBookKey, setHoveredBookKey] = useState<string | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const selectedKeyRef = useRef<string | null>(selectedBookKey);
  selectedKeyRef.current = selectedBookKey;
  const onSelectBookKeyRef = useRef(onSelectBookKey);
  onSelectBookKeyRef.current = onSelectBookKey;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const slotsRef = useRef<ShowcaseSlotRuntime[]>([]);
  const progressMapRef = useRef(progressMap);
  progressMapRef.current = progressMap;

  // Showcase rotation (controlled via Right-Click + drag or angle buttons)
  const showcaseRotRef = useRef({ x: -0.04, y: 0.14 });

  const filteredBooks = useMemo(() => {
    let list =
      activeCategory === 0
        ? books
        : books.filter((b) =>
            activeCategory === 5
              ? b.origin === 'personal_private'
              : b.categoryGroup === activeCategory
          );
    if (searchQuery.trim()) {
      list = list.filter((b) => matchesBookQuery(b, searchQuery));
    }
    return list;
  }, [activeCategory, books, searchQuery]);

  const selectedBook = useMemo(
    () => books.find((b) => b.bookKey === selectedBookKey) || null,
    [books, selectedBookKey]
  );

  const hoveredBook = useMemo(
    () => filteredBooks.find((b) => b.bookKey === hoveredBookKey) || null,
    [filteredBooks, hoveredBookKey]
  );

  // Sync dynamic spine status badges immediately
  useEffect(() => {
    for (const slot of slotsRef.current) {
      const p = progressMap[slot.book.bookKey];
      slot.model.setSpineStatusBadge(p?.status ?? 'none', Boolean(p?.isFavorite));
    }
  }, [progressMap, filteredBooks]);

  // Reset inspection facing angle when swapping to a new book
  useEffect(() => {
    if (selectedBookKey) {
      showcaseRotRef.current = { x: -0.04, y: 0.16 };
    }
  }, [selectedBookKey]);

  // Escape closes State 3 back to State 1
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedKeyRef.current) {
        onSelectBookKeyRef.current(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Main Three.js PC Showcase Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const webgl = detectWebGLProfile();
    const effectiveShadows = webgl.shadows && effectsQuality !== 'lite';
    const dpr = effectsQuality === 'lite' ? 1 : webgl.pixelRatio;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: webgl.antialias,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth || 1080, container.clientHeight || 680);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = effectiveShadows;
    if (effectiveShadows) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#E6EEF8');
    scene.fog = new THREE.Fog('#E6EEF8', 15, 34);

    const disposeEnv = attachRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60
    );
    camera.position.set(0, 0.7, 9.6);

    const hemiLight = new THREE.HemisphereLight('#FFFFFF', '#94A3B8', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF9F0', 1.7);
    keyLight.position.set(5, 8, 8);
    if (effectiveShadows) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 28;
      keyLight.shadow.camera.left = -9;
      keyLight.shadow.camera.right = 9;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#BFDBFE', 0.75);
    fillLight.position.set(-6, 3, 5);
    scene.add(fillLight);

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    const stageMat = new THREE.MeshStandardMaterial({
      color: '#D8E2F0',
      roughness: 0.88,
      metalness: 0.04,
    });
    const riserMat = new THREE.MeshStandardMaterial({
      color: '#C7D5E8',
      roughness: 0.7,
      metalness: 0.08,
    });
    disposableMats.push(stageMat, riserMat);

    // Subtle gallery floor / stepped risers
    const floorGeo = new THREE.PlaneGeometry(42, 30);
    disposableGeos.push(floorGeo);
    const floor = new THREE.Mesh(floorGeo, stageMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -2.55, 0);
    floor.receiveShadow = true;
    scene.add(floor);

    // Arrange filteredBooks in neat perspective rows in front of the viewer
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const slots: ShowcaseSlotRuntime[] = [];

    const cols = Math.min(6, Math.max(3, Math.ceil(Math.sqrt(filteredBooks.length * 1.45))));
    const rowsCount = Math.max(1, Math.ceil(filteredBooks.length / cols));

    const riserGeo = new THREE.BoxGeometry(cols * 1.72 + 1.2, 0.14, 1.45);
    disposableGeos.push(riserGeo);
    const risers: THREE.Mesh[] = [];

    for (let r = 0; r < rowsCount; r++) {
      const riserY = 1.05 - r * 1.65 - 1.04;
      const riserZ = -1.6 + r * 1.45;
      const riser = new THREE.Mesh(riserGeo, riserMat);
      riser.position.set(0, riserY, riserZ);
      riser.receiveShadow = true;
      riser.castShadow = true;
      scene.add(riser);
      risers.push(riser);
    }

    const totalDockedWidth = Math.max(8, (filteredBooks.length - 1) * 1.12);

    filteredBooks.forEach((book, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const itemsInRow = r === rowsCount - 1 ? filteredBooks.length - r * cols : cols;
      const rowSpan = (itemsInRow - 1) * 1.68;
      const x = -rowSpan / 2 + c * 1.68;
      const y = 1.05 - r * 1.65 + 0.08;
      const z = -1.6 + r * 1.45;

      const model = buildSavieBookMesh(book, { maxAnisotropy, scale: 0.9 });
      const prog = progressMapRef.current[book.bookKey];
      model.setSpineStatusBadge(prog?.status ?? 'none', Boolean(prog?.isFavorite));

      const overviewPos = new THREE.Vector3(x, y, z);
      // Slight gentle 3/4 showcase tilt facing viewer so front cover + spine badge are both readable
      const overviewRotY = -x * 0.055 + 0.18;
      const dockedX =
        filteredBooks.length <= 1
          ? 0
          : -totalDockedWidth * 0.42 + idx * (Math.min(1.12, 11 / Math.max(1, filteredBooks.length)));
      const dockedPos = new THREE.Vector3(dockedX, -2.18, 1.35);

      const runtime: ShowcaseSlotRuntime = {
        book,
        model,
        overviewPos,
        overviewRotY,
        dockedPos,
        phase: idx * 0.72,
        curPos: overviewPos.clone(),
        curRotX: -0.04,
        curRotY: overviewRotY,
        curRotZ: 0,
        curScale: 1,
      };
      model.group.position.copy(overviewPos);
      model.group.rotation.set(-0.04, overviewRotY, 0);
      scene.add(model.group);
      slots.push(runtime);
    });

    slotsRef.current = slots;

    // Pointer Interactions:
    // - Left-click on any book -> Select / Direct swap to upper-left showcase (State 2/3/5)
    // - Hold Right-Click + Drag -> 360° 3D rotation of the showcased book (State 4)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let localHoveredKey: string | null = null;
    let rightDragging = false;
    let lastRightX = 0;
    let lastRightY = 0;

    const hitTestBook = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const targets = slots.map((s) => s.model.group);
      const intersects = raycaster.intersectObjects(targets, true);
      if (intersects.length === 0) return null;
      return (intersects[0].object.userData.bookKey as string | undefined) || null;
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2 && selectedKeyRef.current) {
        e.preventDefault();
        rightDragging = true;
        lastRightX = e.clientX;
        lastRightY = e.clientY;
        renderer.domElement.style.cursor = 'grabbing';
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }

      if (e.button === 0) {
        const hitKey = hitTestBook(e.clientX, e.clientY);
        if (hitKey) {
          // Direct select or State 5 swap without returning to State 1
          if (selectedKeyRef.current !== hitKey) {
            onSelectBookKeyRef.current(hitKey);
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (rightDragging && (e.buttons & 2) === 2 && selectedKeyRef.current) {
        const dx = e.clientX - lastRightX;
        const dy = e.clientY - lastRightY;
        lastRightX = e.clientX;
        lastRightY = e.clientY;
        showcaseRotRef.current.y += dx * 0.013;
        showcaseRotRef.current.x = THREE.MathUtils.clamp(
          showcaseRotRef.current.x + dy * 0.01,
          -1.35,
          1.35
        );
        return;
      }

      const hitKey = hitTestBook(e.clientX, e.clientY);
      if (hitKey !== localHoveredKey) {
        localHoveredKey = hitKey;
        setHoveredBookKey(hitKey);
      }
      renderer.domElement.style.cursor = hitKey
        ? 'pointer'
        : selectedKeyRef.current
          ? 'context-menu'
          : 'default';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2 || rightDragging) {
        rightDragging = false;
        renderer.domElement.style.cursor = selectedKeyRef.current ? 'context-menu' : 'default';
      }
    };

    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const targetPos = new THREE.Vector3();
    const targetCamPos = new THREE.Vector3(0, 0.7, 9.6);
    const targetLookAt = new THREE.Vector3(0, -0.1, 0);
    const currentLookAt = new THREE.Vector3(0, -0.1, 0);
    let prevTime = performance.now();
    let frameHandle: { cancel: () => void } | null = null;
    let disposed = false;

    const tick = () => {
      if (disposed || document.visibilityState === 'hidden') return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      const t = now * 0.0014;

      const damp = reduceMotionRef.current ? 1 : 1 - Math.exp(-9 * dt);
      const selKey = selectedKeyRef.current;

      // Risers smoothly sink out of sight when a book is showcased so lower shelf is clean
      const targetRiserYOffset = selKey ? -4.5 : 0;
      risers.forEach((riser, rIdx) => {
        const baseY = 1.05 - rIdx * 1.65 - 1.04;
        riser.position.y = THREE.MathUtils.lerp(riser.position.y, baseY + targetRiserYOffset, damp);
      });

      if (selKey) {
        targetCamPos.set(0, 0.3, 8.8);
        targetLookAt.set(0, 0, 0);
      } else {
        targetCamPos.set(0, 0.85, 9.8);
        targetLookAt.set(0, -0.15, 0);
      }
      camera.position.lerp(targetCamPos, damp);
      currentLookAt.lerp(targetLookAt, damp);
      camera.lookAt(currentLookAt);

      let dockCounter = 0;
      const unselectedCount = Math.max(1, slots.length - (selKey ? 1 : 0));

      for (const slot of slots) {
        const isSelected = selKey === slot.book.bookKey;
        const isHovered = localHoveredKey === slot.book.bookKey;

        if (isSelected) {
          // Upper-left showcase area (clear below 64px top header)
          targetPos.set(-2.55, 0.62, 2.75);
          slot.curPos.lerp(targetPos, damp);
          slot.curRotX = THREE.MathUtils.lerp(slot.curRotX, showcaseRotRef.current.x, damp);
          slot.curRotY = THREE.MathUtils.lerp(slot.curRotY, showcaseRotRef.current.y, damp);
          slot.curRotZ = THREE.MathUtils.lerp(slot.curRotZ, 0, damp);
          slot.curScale = THREE.MathUtils.lerp(slot.curScale, 1.32, damp);
        } else if (selKey) {
          // Lower partially visible row of remaining books for direct State 5 switching
          const span = Math.min(9.4, Math.max(4.5, (unselectedCount - 1) * 1.05));
          const step = unselectedCount > 1 ? span / (unselectedCount - 1) : 0;
          const dockedX = unselectedCount === 1 ? 0 : -span / 2 + dockCounter * step;
          dockCounter++;

          const hoverBoostY = isHovered ? 0.42 : 0;
          const hoverBoostZ = isHovered ? 0.45 : 0;
          targetPos.set(dockedX, -2.02 + hoverBoostY, 1.2 + hoverBoostZ);
          slot.curPos.lerp(targetPos, damp);
          slot.curRotX = THREE.MathUtils.lerp(slot.curRotX, isHovered ? -0.05 : -0.14, damp);
          slot.curRotY = THREE.MathUtils.lerp(slot.curRotY, isHovered ? 0.12 : 0.28, damp);
          slot.curRotZ = THREE.MathUtils.lerp(slot.curRotZ, 0, damp);
          slot.curScale = THREE.MathUtils.lerp(slot.curScale, isHovered ? 0.88 : 0.78, damp);
        } else {
          // State 1 Overview: arranged neatly in perspective rows with subtle ambient breathing
          const idleY = reduceMotionRef.current ? 0 : Math.sin(t + slot.phase) * 0.025;
          const hoverY = isHovered ? 0.24 : 0;
          const hoverZ = isHovered ? 0.36 : 0;

          targetPos.set(
            slot.overviewPos.x,
            slot.overviewPos.y + idleY + hoverY,
            slot.overviewPos.z + hoverZ
          );
          slot.curPos.lerp(targetPos, damp);
          slot.curRotX = THREE.MathUtils.lerp(slot.curRotX, isHovered ? -0.02 : -0.05, damp);
          slot.curRotY = THREE.MathUtils.lerp(
            slot.curRotY,
            isHovered ? 0.08 : slot.overviewRotY,
            damp
          );
          slot.curRotZ = THREE.MathUtils.lerp(slot.curRotZ, 0, damp);
          slot.curScale = THREE.MathUtils.lerp(slot.curScale, isHovered ? 1.07 : 1, damp);
        }

        slot.model.group.position.copy(slot.curPos);
        slot.model.group.rotation.set(slot.curRotX, slot.curRotY, slot.curRotZ);
        slot.model.group.scale.setScalar(slot.curScale);
      }

      renderer.render(scene, camera);
      frameHandle = scheduleNextThreeFrame(renderer, webgl.isSoftwareGl, tick);
    };

    const onVisibilityChange = () => {
      if (disposed) return;
      if (document.visibilityState === 'visible') {
        prevTime = performance.now();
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
      slotsRef.current = [];
      document.removeEventListener('visibilitychange', onVisibilityChange);
      frameHandle?.cancel();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      slots.forEach((s) => s.model.dispose());
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposeEnv();
      renderer.dispose();
    };
  }, [effectsQuality, filteredBooks]);

  const handleDownload = async (book: SavieBook) => {
    if (!book.canDownload || downloading) return;
    setDownloading(true);
    try {
      await downloadAuthorizedPersonalBook(book);
      showToast('Đã tải xuống tệp sách.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể tải xuống.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const selectedProgress = selectedBook ? progressMap[selectedBook.bookKey] : undefined;
  const currentRating = selectedProgress?.rating || 0;

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] overflow-hidden bg-[#E6EEF8] dark:bg-[#0B1120] select-none">
      {/* Three.js Canvas */}
      {!webglUnavailable ? (
        <div
          ref={mountRef}
          className="w-full h-full"
          aria-label="Không gian trưng bày sách 3D SAVIE"
        />
      ) : (
        <div className="w-full h-full overflow-y-auto p-6 pt-20 max-w-6xl mx-auto">
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            Thiết bị chưa hỗ trợ tăng tốc WebGL 3D cho chế độ Trưng bày 3D.
          </div>
        </div>
      )}

      {/* Top Category Tabs + Upload CTA */}
      <div className="pointer-events-none absolute top-3 inset-x-6 z-20 flex items-center justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 rounded-xl p-1 shadow-sm">
          {TAB_GROUPS.map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onSelectBookKey(null);
                  onCategoryChange(tab.id as CategoryFilterId);
                }}
                className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenUpload}
          className="pointer-events-auto inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 shadow-sm whitespace-nowrap"
        >
          <FileUp className="w-3.5 h-3.5" />
          <span>Thêm PDF / EPUB</span>
        </button>
      </div>

      {/* Empty Search / Category Notice */}
      {filteredBooks.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10 px-4">
          <div className="pointer-events-auto max-w-sm bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center shadow-md">
            <p className="font-savie-serif text-lg font-semibold text-slate-900 dark:text-white mb-1.5">
              Không có sách phù hợp để trưng bày
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
              Thử xóa bộ lọc tìm kiếm hoặc chọn danh mục khác.
            </p>
            <button
              type="button"
              onClick={() => {
                onClearSearch();
                onCategoryChange(0);
              }}
              className="h-10 px-4 rounded-xl bg-blue-700 text-white text-xs font-semibold"
            >
              Hiển thị toàn bộ thư viện
            </button>
          </div>
        </div>
      )}

      {/* State 1 Hover / Idle Hint */}
      {!selectedBook && hoveredBook && (
        <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-20 bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 shadow-md text-center">
          <p className="font-savie-serif text-sm font-semibold text-slate-900 dark:text-white">
            {hoveredBook.title}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            {hoveredBook.author} · Nhấp chuột trái để trưng bày và xem chi tiết
          </p>
        </div>
      )}

      {!selectedBook && !hoveredBook && filteredBooks.length > 0 && (
        <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-20 bg-[var(--savie-surface)] border border-slate-200/80 dark:border-slate-800 rounded-xl px-4 py-1.5 text-[11px] text-slate-600 dark:text-slate-400 shadow-sm whitespace-nowrap">
          Di chuột để nâng sách · Nhấp chuột trái vào cuốn sách để đưa lên khu trưng bày
        </div>
      )}

      {/* State 3 & 4: Right-Side Real Metadata Panel + Rotation Hint + X Close */}
      {selectedBook && (
        <>
          {/* Right-Click 360 rotation caption anchored cleanly under upper-left showcased book */}
          <div className="pointer-events-none absolute left-6 bottom-28 z-20 bg-[var(--savie-surface)] border border-slate-200/90 dark:border-slate-700 rounded-xl px-3 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 shadow-sm flex items-center gap-2">
            <span>Giữ chuột phải + kéo để xoay 360°</span>
            <button
              type="button"
              onClick={() => {
                showcaseRotRef.current = { x: -0.04, y: 0.16 };
              }}
              className="pointer-events-auto text-blue-700 dark:text-blue-400 font-semibold inline-flex items-center gap-1 hover:underline"
              title="Đặt lại góc bìa trước"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Đặt lại</span>
            </button>
          </div>

          <aside
            aria-label="Thông tin chi tiết sách trưng bày"
            className="absolute top-16 right-6 z-30 w-[min(460px,44vw)] max-h-[calc(100%-10.5rem)] overflow-y-auto bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  {[selectedBook.genre, selectedBook.publishedYear, selectedBook.publishStatus]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <h2 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white leading-snug mt-0.5">
                  {selectedBook.title}
                </h2>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {selectedBook.author}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onSelectBookKey(null)}
                aria-label="Đóng khu trưng bày sách"
                title="Đóng trưng bày (X)"
                className="shrink-0 w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedBook.description && (
              <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {selectedBook.description}
              </p>
            )}

            {/* Real Optional Metadata Grid (hides unavailable fields) */}
            <dl className="grid grid-cols-2 gap-3 py-3 border-y border-slate-100 dark:border-slate-800 text-xs">
              {selectedBook.publisher && (
                <div>
                  <dt className="text-slate-500">Nhà xuất bản</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {selectedBook.publisher}
                  </dd>
                </div>
              )}
              {selectedBook.isbn13 && (
                <div>
                  <dt className="text-slate-500">ISBN-13</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-white">
                    {selectedBook.isbn13}
                  </dd>
                </div>
              )}
              {selectedBook.chapterCount ? (
                <div>
                  <dt className="text-slate-500">Số chương</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {selectedBook.chapterCount} chương
                  </dd>
                </div>
              ) : null}
              {selectedBook.pageCount ? (
                <div>
                  <dt className="text-slate-500">Độ dài</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {selectedBook.pageCount} trang
                  </dd>
                </div>
              ) : null}
              {selectedBook.topics && selectedBook.topics.length > 0 && (
                <div className="col-span-2">
                  <dt className="text-slate-500">Chủ đề</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedBook.topics.join(' · ')}
                  </dd>
                </div>
              )}
            </dl>

            <VerificationBadgePanel
              verification={selectedBook.verification}
              legalSourceUrl={selectedBook.legalSourceUrl}
              dataSourceUrl={selectedBook.dataSourceUrl}
              coverProvider={selectedBook.coverProvider}
              compact
            />

            {/* User Rating + Personalization Status */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Đánh giá của bạn
                </span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() =>
                        onUpdateProgressMeta(selectedBook, {
                          rating: currentRating === star ? 0 : star,
                        })
                      }
                      aria-label={`Đánh giá ${star} sao`}
                      className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          star <= currentRating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <BookStatusControls
                book={selectedBook}
                progress={selectedProgress}
                onUpdateProgressMeta={onUpdateProgressMeta}
                compact
              />
            </div>

            {selectedProgress && selectedProgress.currentPage > 1 && (
              <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900 text-xs text-blue-950 dark:text-blue-100">
                Đang đọc tới <strong>Trang {selectedProgress.currentPage}/{selectedProgress.totalPages}</strong> (
                {selectedProgress.progressPercent}%)
              </div>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-2">
              {selectedBook.canRead ? (
                <button
                  type="button"
                  onClick={() => onStartReading(selectedBook)}
                  className="flex-1 min-h-[42px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>
                    {selectedBook.gutenbergId && selectedBook.chapters.length === 0
                      ? 'Nạp toàn văn & Đọc sách'
                      : selectedProgress && selectedProgress.currentPage > 1
                        ? 'Đọc tiếp sách'
                        : 'Đọc sách'}
                  </span>
                </button>
              ) : (
                (selectedBook.legalSourceUrl || selectedBook.dataSourceUrl) &&
                isSafeHttpUrl(selectedBook.legalSourceUrl || selectedBook.dataSourceUrl || '') && (
                  <a
                    href={selectedBook.legalSourceUrl || selectedBook.dataSourceUrl || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[42px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Nguồn xuất bản chính thức</span>
                  </a>
                )
              )}

              {selectedBook.canDownload && (
                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => void handleDownload(selectedBook)}
                  className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>Tải về</span>
                </button>
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  );
};
