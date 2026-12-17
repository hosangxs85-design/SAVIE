import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  Info,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { buildSavieBookMesh, type BuiltBookModel } from '../../engines/bookMeshBuilder';
import {
  attachRoomEnvironment,
  detectWebGLProfile,
  scheduleNextThreeFrame,
} from '../../engines/webglSupport';
import { TAB_GROUPS } from '../../data/books';
import { matchesBookQuery } from '../../lib/bookHelpers';
import { downloadAuthorizedPersonalBook } from '../../services/personalBookService';
import { useToast } from '../../context/ToastContext';
import { BookStatusControls } from '../common/BookStatusBadges';
import type { ReadingStatus, SavieBook, SavieReadingProgress } from '../../types/savie';

export type CategoryFilterId = 0 | 1 | 2 | 3 | 4 | 5;

interface LibraryShelf3DProps {
  books: SavieBook[];
  progressMap: Record<string, SavieReadingProgress>;
  searchQuery: string;
  onClearSearch: () => void;
  activeCategory: CategoryFilterId;
  onCategoryChange: (id: CategoryFilterId) => void;
  onOpenDetail: (book: SavieBook) => void;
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

interface BookSlotRuntime {
  book: SavieBook;
  model: BuiltBookModel;
  shelfRow: number;
  slotIndexInRow: number;
  basePos: THREE.Vector3;
  baseRotY: number;
  curPos: THREE.Vector3;
  curRotX: number;
  curRotY: number;
  curRotZ: number;
  curScale: number;
}

const ROW_SPACING = 2.68;
const SHELF_THICKNESS = 0.14;
const BOOK_HEIGHT = 2.08;
const BAY_DIVIDER_INTERVAL = 5;

export const LibraryShelf3D: React.FC<LibraryShelf3DProps> = ({
  books,
  progressMap,
  searchQuery,
  onClearSearch,
  activeCategory,
  onCategoryChange,
  onOpenDetail,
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
  const [navState, setNavState] = useState({ canLeft: false, canRight: false });

  // Imperative bridge refs for Three.js loop
  const selectedKeyRef = useRef<string | null>(selectedBookKey);
  selectedKeyRef.current = selectedBookKey;
  const onSelectBookKeyRef = useRef(onSelectBookKey);
  onSelectBookKeyRef.current = onSelectBookKey;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const slotsRef = useRef<BookSlotRuntime[]>([]);
  const progressMapRef = useRef(progressMap);
  progressMapRef.current = progressMap;

  // Inspection orientation, zoom & horizontal shelf-section offset (via < and > buttons only)
  const inspectRotRef = useRef({ x: -0.05, y: 0.24 });
  const inspectZoomRef = useRef(0);
  const shelfOffsetXRef = useRef(0);
  const shelfBoundsRef = useRef({ minX: 0, maxX: 0 });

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

  // Sync dynamic spine status badges immediately whenever progressMap changes
  useEffect(() => {
    for (const slot of slotsRef.current) {
      const p = progressMap[slot.book.bookKey];
      slot.model.setSpineStatusBadge(p?.status ?? 'none', Boolean(p?.isFavorite));
    }
  }, [progressMap, filteredBooks]);

  // Reset inspection angles when pulling a different book
  useEffect(() => {
    if (selectedBookKey) {
      inspectRotRef.current = { x: -0.05, y: 0.24 };
      inspectZoomRef.current = 0;
    }
  }, [selectedBookKey]);

  // Escape key returns pulled book (State B -> State A)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedKeyRef.current) {
        onSelectBookKeyRef.current(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const syncNavButtonAvailability = () => {
    const { minX, maxX } = shelfBoundsRef.current;
    const x = shelfOffsetXRef.current;
    setNavState({
      canLeft: x > minX + 0.05,
      canRight: x < maxX - 0.05,
    });
  };

  const slideShelfBy = (dir: -1 | 1) => {
    if (selectedBookKey) return;
    const { minX, maxX } = shelfBoundsRef.current;
    const span = maxX - minX;
    if (span <= 0.1) return;
    const step = Math.max(1.8, Math.min(3.4, span * 0.48));
    shelfOffsetXRef.current = THREE.MathUtils.clamp(
      shelfOffsetXRef.current + dir * step,
      minX,
      maxX
    );
    syncNavButtonAvailability();
  };

  // Main Three.js WebGL Library Scene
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
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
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
    scene.background = new THREE.Color('#EBF1F8');
    scene.fog = new THREE.Fog('#EBF1F8', 13, 30);

    const disposeEnv = attachRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60
    );
    camera.position.set(0, 0.25, 7.2);

    const hemiLight = new THREE.HemisphereLight('#F8FAFC', '#B89B78', 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.65);
    keyLight.position.set(4.5, 6.8, 7.5);
    if (effectiveShadows) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 26;
      keyLight.shadow.camera.left = -8;
      keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#DBEAFE', 0.65);
    fillLight.position.set(-5.5, 2.5, 5.0);
    scene.add(fillLight);

    const libraryGroup = new THREE.Group();
    scene.add(libraryGroup);

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    const woodMat = new THREE.MeshStandardMaterial({
      color: '#7C5438',
      roughness: 0.72,
      metalness: 0.04,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: '#5C3D28',
      roughness: 0.78,
      metalness: 0.04,
    });
    const backWallMat = new THREE.MeshStandardMaterial({
      color: '#F4EFE6',
      roughness: 0.94,
    });
    const savieTrimMat = new THREE.MeshStandardMaterial({
      color: '#1D4ED8',
      roughness: 0.45,
      metalness: 0.15,
    });
    const plinthTopMat = new THREE.MeshStandardMaterial({
      color: '#D6B88D',
      roughness: 0.52,
      metalness: 0.05,
    });
    const plinthBaseMat = new THREE.MeshStandardMaterial({
      color: '#513724',
      roughness: 0.7,
      metalness: 0.05,
    });
    disposableMats.push(woodMat, darkWoodMat, backWallMat, savieTrimMat, plinthTopMat, plinthBaseMat);

    // Back architectural wall
    const wallGeo = new THREE.PlaneGeometry(46, 24);
    disposableGeos.push(wallGeo);
    const wallMesh = new THREE.Mesh(wallGeo, backWallMat);
    wallMesh.position.set(0, 0, -1.65);
    wallMesh.receiveShadow = true;
    libraryGroup.add(wallMesh);

    // Distribute books across 2 wide multi-section rows so horizontal < and > arrows navigate sections cleanly
    const rowCount = filteredBooks.length <= 6 ? 1 : 2;
    const perRow = Math.max(1, Math.ceil(filteredBooks.length / rowCount));
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const slots: BookSlotRuntime[] = [];

    const rows: SavieBook[][] = Array.from({ length: rowCount }, () => []);
    filteredBooks.forEach((b, i) => {
      const rIdx = Math.min(rowCount - 1, Math.floor(i / perRow));
      rows[rIdx].push(b);
    });

    const rowWidths: number[] = [];
    const shelfTotalHeight = rowCount * ROW_SPACING;
    const topRowY = ((rowCount - 1) * ROW_SPACING) / 2;

    const dividerGeo = new THREE.BoxGeometry(0.11, ROW_SPACING - SHELF_THICKNESS, 1.65);
    disposableGeos.push(dividerGeo);

    rows.forEach((rowBooks, rIdx) => {
      const builtModels = rowBooks.map((b) => buildSavieBookMesh(b, { maxAnisotropy }));
      const gap = 0.075;
      const bayExtra = Math.floor(Math.max(0, rowBooks.length - 1) / BAY_DIVIDER_INTERVAL) * 0.24;
      const totalWidth =
        builtModels.reduce((acc, m) => acc + m.thickness + gap, -gap) + bayExtra;
      rowWidths.push(totalWidth);

      let cursorX = -totalWidth / 2;
      const shelfFloorY = topRowY - rIdx * ROW_SPACING - BOOK_HEIGHT / 2;

      builtModels.forEach((model, sIdx) => {
        if (sIdx > 0 && sIdx % BAY_DIVIDER_INTERVAL === 0) {
          const dividerX = cursorX + 0.06;
          const divider = new THREE.Mesh(dividerGeo, woodMat);
          divider.position.set(dividerX, shelfFloorY + (ROW_SPACING - SHELF_THICKNESS) / 2, -0.05);
          divider.castShadow = true;
          divider.receiveShadow = true;
          libraryGroup.add(divider);
          cursorX += 0.24;
        }

        const book = rowBooks[sIdx];
        const centerX = cursorX + model.thickness / 2;
        cursorX += model.thickness + gap;

        const basePos = new THREE.Vector3(centerX, shelfFloorY + model.height / 2, 0.06);
        const slot: BookSlotRuntime = {
          book,
          model,
          shelfRow: rIdx,
          slotIndexInRow: sIdx,
          basePos,
          baseRotY: Math.PI / 2,
          curPos: basePos.clone(),
          curRotX: 0,
          curRotY: Math.PI / 2,
          curRotZ: 0,
          curScale: 1,
        };
        const prog = progressMapRef.current[book.bookKey];
        model.setSpineStatusBadge(prog?.status ?? 'none', Boolean(prog?.isFavorite));

        model.group.position.copy(slot.curPos);
        model.group.rotation.set(0, slot.curRotY, 0);
        libraryGroup.add(model.group);
        slots.push(slot);
      });
    });

    slotsRef.current = slots;

    const cabinetWidth = Math.max(7.4, ...rowWidths.map((w) => w + 1.4));
    const cabinetHeight = Math.max(3.2, shelfTotalHeight + 0.85);

    // Cabinet back panel
    const backPanelGeo = new THREE.BoxGeometry(cabinetWidth, cabinetHeight, 0.14);
    disposableGeos.push(backPanelGeo);
    const backPanel = new THREE.Mesh(backPanelGeo, darkWoodMat);
    backPanel.position.set(0, 0, -0.92);
    backPanel.receiveShadow = true;
    libraryGroup.add(backPanel);

    // Horizontal shelf planks + SAVIE Blue front edge trim
    const plankGeo = new THREE.BoxGeometry(cabinetWidth, SHELF_THICKNESS, 1.75);
    const trimGeo = new THREE.BoxGeometry(cabinetWidth - 0.12, 0.028, 0.03);
    disposableGeos.push(plankGeo, trimGeo);

    for (let r = 0; r <= rowCount; r++) {
      const plankY =
        r < rowCount
          ? topRowY - r * ROW_SPACING - BOOK_HEIGHT / 2 - SHELF_THICKNESS / 2
          : topRowY + BOOK_HEIGHT / 2 + SHELF_THICKNESS / 2 + 0.18;

      const plank = new THREE.Mesh(plankGeo, woodMat);
      plank.position.set(0, plankY, -0.04);
      plank.castShadow = true;
      plank.receiveShadow = true;
      libraryGroup.add(plank);

      if (r < rowCount) {
        const trim = new THREE.Mesh(trimGeo, savieTrimMat);
        trim.position.set(0, plankY + SHELF_THICKNESS / 2 - 0.02, 0.84);
        libraryGroup.add(trim);
      }
    }

    // Side upright cheeks
    const sideGeo = new THREE.BoxGeometry(0.18, cabinetHeight + 0.25, 1.82);
    disposableGeos.push(sideGeo);
    const leftSide = new THREE.Mesh(sideGeo, woodMat);
    leftSide.position.set(-cabinetWidth / 2 + 0.09, 0.04, -0.03);
    leftSide.castShadow = true;
    leftSide.receiveShadow = true;
    libraryGroup.add(leftSide);

    const rightSide = new THREE.Mesh(sideGeo, woodMat);
    rightSide.position.set(cabinetWidth / 2 - 0.09, 0.04, -0.03);
    rightSide.castShadow = true;
    rightSide.receiveShadow = true;
    libraryGroup.add(rightSide);

    // 3D Foreground Flat Display Plinth (State B pedestal)
    const plinthGroup = new THREE.Group();
    const plinthTopGeo = new THREE.BoxGeometry(2.6, 0.12, 1.45);
    const plinthBaseGeo = new THREE.BoxGeometry(2.25, 0.22, 1.18);
    const plinthAccentGeo = new THREE.BoxGeometry(2.45, 0.025, 0.03);
    disposableGeos.push(plinthTopGeo, plinthBaseGeo, plinthAccentGeo);

    const plinthTop = new THREE.Mesh(plinthTopGeo, plinthTopMat);
    plinthTop.receiveShadow = true;
    plinthTop.castShadow = true;
    plinthGroup.add(plinthTop);

    const plinthBase = new THREE.Mesh(plinthBaseGeo, plinthBaseMat);
    plinthBase.position.set(0, -0.17, 0);
    plinthBase.receiveShadow = true;
    plinthBase.castShadow = true;
    plinthGroup.add(plinthBase);

    const plinthAccent = new THREE.Mesh(plinthAccentGeo, savieTrimMat);
    plinthAccent.position.set(0, 0.045, 0.72);
    plinthGroup.add(plinthAccent);

    plinthGroup.position.set(0, -3.5, 3.05);
    plinthGroup.visible = false;
    scene.add(plinthGroup);

    // Compute horizontal section bounds for < and > arrow buttons
    const updateShelfBounds = () => {
      const aspect = (container.clientWidth || 800) / Math.max(1, container.clientHeight || 560);
      const visibleHalfSpan = aspect < 1 ? 1.55 : 2.35;
      const halfSpanX = Math.max(0, cabinetWidth / 2 - visibleHalfSpan);
      shelfBoundsRef.current = { minX: -halfSpanX, maxX: halfSpanX };
      shelfOffsetXRef.current = THREE.MathUtils.clamp(shelfOffsetXRef.current, -halfSpanX, halfSpanX);
      syncNavButtonAvailability();
    };
    updateShelfBounds();

    // Pointer & Interaction State (NO left-mouse-drag shelf panning!)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let localHoveredKey: string | null = null;

    let pointerDown = false;
    let pointerId = -1;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let dragMode: 'none' | 'rotate_book' | 'pull_book' = 'none';
    let dragDistance = 0;
    let hitBookOnDown: string | null = null;

    const activePointers = new Map<number, { x: number; y: number }>();
    let prevPinchDist = 0;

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

    const onPointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        dragMode = 'none';
        return;
      }

      pointerDown = true;
      pointerId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      dragDistance = 0;

      const hitKey = hitTestBook(e.clientX, e.clientY);
      hitBookOnDown = hitKey;

      if (selectedKeyRef.current) {
        // In State B, dragging the pulled book (or stage) rotates the book on its plinth
        dragMode = 'rotate_book';
      } else if (hitKey) {
        // In State A, dragging/tapping a book pulls it from the shelf; empty space does NOT pan
        dragMode = 'pull_book';
      } else {
        dragMode = 'none';
      }

      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unsupported
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePointers.size === 2 && selectedKeyRef.current) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (prevPinchDist > 0) {
          const delta = (prevPinchDist - dist) * 0.008;
          inspectZoomRef.current = THREE.MathUtils.clamp(inspectZoomRef.current + delta, -0.95, 1.25);
        }
        prevPinchDist = dist;
        return;
      }

      if (!pointerDown || e.pointerId !== pointerId) {
        const hitKey = hitTestBook(e.clientX, e.clientY);
        if (hitKey !== localHoveredKey) {
          localHoveredKey = hitKey;
          setHoveredBookKey(hitKey);
        }
        renderer.domElement.style.cursor = selectedKeyRef.current
          ? 'grab'
          : hitKey
            ? 'pointer'
            : 'default';
        return;
      }

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      dragDistance += Math.hypot(dx, dy);

      if (dragMode === 'rotate_book') {
        renderer.domElement.style.cursor = 'grabbing';
        inspectRotRef.current.y += dx * 0.011;
        inspectRotRef.current.x = THREE.MathUtils.clamp(
          inspectRotRef.current.x + dy * 0.009,
          -1.05,
          1.05
        );
      } else if (dragMode === 'pull_book') {
        // Pulling/dragging a book pulls it out onto the foreground display plinth
        if (dragDistance > 14 && hitBookOnDown) {
          onSelectBookKeyRef.current(hitBookOnDown);
          dragMode = 'rotate_book';
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) prevPinchDist = 0;

      if (e.pointerId === pointerId) {
        const wasTap = dragDistance < 8 && Math.hypot(e.clientX - downX, e.clientY - downY) < 10;
        pointerDown = false;
        pointerId = -1;

        if (wasTap) {
          const hitKey = hitTestBook(e.clientX, e.clientY);
          if (hitKey && selectedKeyRef.current !== hitKey) {
            onSelectBookKeyRef.current(hitKey);
          }
        }
        dragMode = 'none';
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!selectedKeyRef.current) return;
      e.preventDefault();
      inspectZoomRef.current = THREE.MathUtils.clamp(
        inspectZoomRef.current + e.deltaY * 0.0022,
        -0.95,
        1.25
      );
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      updateShelfBounds();
    });
    resizeObserver.observe(container);

    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();
    const currentLookAt = new THREE.Vector3(0, 0, 0);
    const targetPos = new THREE.Vector3();
    const targetPlinthPos = new THREE.Vector3(0, -3.5, 3.05);
    let prevTime = performance.now();
    let frameHandle: { cancel: () => void } | null = null;
    let disposed = false;

    const tick = () => {
      if (disposed || document.visibilityState === 'hidden') return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const dampFast = reduceMotionRef.current ? 1 : 1 - Math.exp(-10 * dt);
      const dampSmooth = reduceMotionRef.current ? 1 : 1 - Math.exp(-7 * dt);

      const selKey = selectedKeyRef.current;
      const selectedSlot = selKey ? slots.find((s) => s.book.bookKey === selKey) || null : null;
      const isNarrow = (container.clientWidth || 800) < 640;

      if (selectedSlot) {
        const inspectX = shelfOffsetXRef.current;
        const inspectY = 0.34;
        const baseZ = isNarrow ? 7.9 : 6.75;
        targetCamPos.set(inspectX, inspectY + 0.14, baseZ + inspectZoomRef.current * 1.4);
        targetLookAt.set(inspectX, inspectY - 0.16, 2.55);

        plinthGroup.visible = true;
        targetPlinthPos.set(inspectX, inspectY - 1.28, 3.12);
        plinthGroup.position.lerp(targetPlinthPos, dampFast);
      } else {
        const baseZ = isNarrow ? 8.3 : 6.95;
        targetCamPos.set(shelfOffsetXRef.current, 0.18, baseZ);
        targetLookAt.set(shelfOffsetXRef.current, 0, 0);

        targetPlinthPos.set(shelfOffsetXRef.current, -3.6, 3.05);
        plinthGroup.position.lerp(targetPlinthPos, dampFast);
        if (plinthGroup.position.y < -3.3) {
          plinthGroup.visible = false;
        }
      }

      camera.position.lerp(targetCamPos, dampSmooth);
      currentLookAt.lerp(targetLookAt, dampSmooth);
      camera.lookAt(currentLookAt);

      for (const slot of slots) {
        const isSelected = selKey === slot.book.bookKey;
        const isHovered = !isSelected && localHoveredKey === slot.book.bookKey;

        if (isSelected) {
          const inspectX = shelfOffsetXRef.current;
          const inspectY = 0.24;
          targetPos.set(inspectX, inspectY, 3.16);
          slot.curPos.lerp(targetPos, dampFast);
          slot.curRotX = THREE.MathUtils.lerp(slot.curRotX, inspectRotRef.current.x, dampFast);
          slot.curRotY = THREE.MathUtils.lerp(slot.curRotY, inspectRotRef.current.y, dampFast);
          slot.curRotZ = THREE.MathUtils.lerp(slot.curRotZ, 0, dampFast);
          slot.curScale = THREE.MathUtils.lerp(slot.curScale, isNarrow ? 1.02 : 1.14, dampFast);
        } else {
          let shiftX = 0;
          if (selectedSlot && selectedSlot.shelfRow === slot.shelfRow) {
            shiftX = slot.slotIndexInRow < selectedSlot.slotIndexInRow ? -0.2 : 0.2;
          }
          const hoverZ = isHovered ? 0.34 : 0;
          const hoverY = isHovered ? 0.06 : 0;

          targetPos.set(slot.basePos.x + shiftX, slot.basePos.y + hoverY, slot.basePos.z + hoverZ);
          slot.curPos.lerp(targetPos, dampFast);
          slot.curRotX = THREE.MathUtils.lerp(slot.curRotX, isHovered ? -0.05 : 0, dampFast);
          slot.curRotY = THREE.MathUtils.lerp(
            slot.curRotY,
            slot.baseRotY + (isHovered ? -0.18 : 0),
            dampFast
          );
          slot.curRotZ = THREE.MathUtils.lerp(slot.curRotZ, 0, dampFast);
          slot.curScale = THREE.MathUtils.lerp(slot.curScale, isHovered ? 1.03 : 1, dampFast);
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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);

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

  return (
    <div className="relative w-full h-[calc(100vh-4rem-3.75rem)] md:h-[calc(100vh-4rem)] overflow-hidden bg-[#EBF1F8] dark:bg-[#0B1120] select-none">
      {/* Isolated WebGL Canvas Mount */}
      {!webglUnavailable ? (
        <div ref={mountRef} className="w-full h-full" aria-label="Không gian tủ sách 3D SAVIE" />
      ) : (
        <div className="w-full h-full overflow-y-auto p-6 pt-20 max-w-6xl mx-auto">
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            Thiết bị chưa hỗ trợ tăng tốc WebGL 3D. Đang hiển thị chế độ danh sách.
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {filteredBooks.map((b) => (
              <button
                key={b.bookKey}
                type="button"
                onClick={() => onOpenDetail(b)}
                className="text-left p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-600 transition-colors"
              >
                <div
                  className="aspect-[2/3] rounded-lg mb-2.5 flex items-center justify-center p-3 text-center font-savie-serif font-semibold text-sm"
                  style={{ backgroundColor: b.primaryColor, color: b.secondaryColor }}
                >
                  {b.title}
                </div>
                <p className="font-semibold text-xs truncate text-slate-900 dark:text-white">
                  {b.title}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{b.author}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Top Category Tabs + Upload CTA */}
      <div className="pointer-events-none absolute top-3 inset-x-3 md:inset-x-6 z-20 flex items-center justify-between gap-2.5">
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 rounded-xl p-1 shadow-sm max-w-full">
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
          className="pointer-events-auto hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 shadow-sm whitespace-nowrap shrink-0"
        >
          <FileUp className="w-3.5 h-3.5" />
          <span>Thêm PDF / EPUB</span>
        </button>
      </div>

      {/* State A Left / Right Shelf Section Arrows (ONLY way to browse shelves — no left-mouse pan) */}
      {!selectedBook && !webglUnavailable && filteredBooks.length > 0 && (
        <>
          <button
            type="button"
            disabled={!navState.canLeft}
            onClick={() => slideShelfBy(-1)}
            aria-label="Lướt tủ sách sang trái"
            className="absolute left-3 md:left-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center text-slate-800 dark:text-slate-100 hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-400 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={!navState.canRight}
            onClick={() => slideShelfBy(1)}
            aria-label="Lướt tủ sách sang phải"
            className="absolute right-3 md:right-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center text-slate-800 dark:text-slate-100 hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-400 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Empty state */}
      {filteredBooks.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10 px-4">
          <div className="pointer-events-auto max-w-sm bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center shadow-md">
            <p className="font-savie-serif text-lg font-semibold text-slate-900 dark:text-white mb-1.5">
              {activeCategory === 5
                ? 'Tủ sách cá nhân đang trống'
                : 'Không tìm thấy cuốn sách phù hợp'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4 leading-relaxed">
              {activeCategory === 5
                ? 'Hãy tải lên tệp PDF hoặc EPUB của riêng bạn để đặt lên tủ sách 3D.'
                : 'Thử xóa từ khóa tìm kiếm hoặc chuyển sang danh mục Tất cả.'}
            </p>
            <div className="flex items-center justify-center gap-2">
              {activeCategory === 5 ? (
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="h-10 px-4 rounded-xl bg-blue-700 text-white text-xs font-semibold"
                >
                  Tải PDF / EPUB ngay
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClearSearch();
                    onCategoryChange(0);
                  }}
                  className="h-10 px-4 rounded-xl bg-blue-700 text-white text-xs font-semibold"
                >
                  Xem toàn bộ tủ sách
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* State A Hover / Idle Hint */}
      {!selectedBook && hoveredBook && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 shadow-md text-center max-w-[90vw]">
          <p className="font-savie-serif text-sm font-semibold text-slate-900 dark:text-white truncate">
            {hoveredBook.title}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
            {hoveredBook.author} · Nhấn hoặc kéo sách ra để xem trên bệ trưng bày
          </p>
        </div>
      )}

      {!selectedBook && !hoveredBook && filteredBooks.length > 0 && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-[var(--savie-surface)] border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-400 shadow-sm whitespace-nowrap">
          Nhấn hoặc kéo sách ra khỏi kệ · Dùng nút ‹ › hai bên để đổi khoang tủ
        </div>
      )}

      {/* State B: Foreground Pulled-Book Inspection Card + X Close-to-Shelf Button */}
      {selectedBook && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-3xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-blue-700 dark:text-blue-400 mb-0.5">
                <span>
                  {selectedBook.origin === 'personal_private'
                    ? 'Sách cá nhân riêng tư'
                    : selectedBook.genre}
                </span>
                {selectedBook.chapterCount ? (
                  <>
                    <span>·</span>
                    <span>{selectedBook.chapterCount} chương</span>
                  </>
                ) : null}
                {progressMap[selectedBook.bookKey]?.currentPage > 1 && (
                  <>
                    <span>·</span>
                    <span>
                      Đang ở trang {progressMap[selectedBook.bookKey].currentPage}/
                      {progressMap[selectedBook.bookKey].totalPages}
                    </span>
                  </>
                )}
              </div>
              <h2 className="font-savie-serif text-lg font-semibold text-slate-900 dark:text-white truncate">
                {selectedBook.title}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {selectedBook.author}
                {selectedBook.description ? ` — ${selectedBook.description}` : ''}
              </p>
            </div>

            {/* X Button: Return book back to exact shelf slot (State B -> State A) */}
            <button
              type="button"
              onClick={() => onSelectBookKey(null)}
              aria-label="Đóng và trả sách về vị trí cũ trên tủ"
              title="Trả sách về tủ (X)"
              className="shrink-0 w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <BookStatusControls
              book={selectedBook}
              progress={progressMap[selectedBook.bookKey]}
              onUpdateProgressMeta={onUpdateProgressMeta}
              compact
            />

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  inspectZoomRef.current = Math.max(-0.95, inspectZoomRef.current - 0.3);
                }}
                className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Phóng to"
                aria-label="Phóng to sách"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  inspectZoomRef.current = Math.min(1.25, inspectZoomRef.current + 0.3);
                }}
                className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Thu nhỏ"
                aria-label="Thu nhỏ sách"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  inspectRotRef.current = { x: -0.05, y: 0.24 };
                  inspectZoomRef.current = 0;
                }}
                className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Đặt lại góc nhìn"
                aria-label="Đặt lại góc nhìn"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {selectedBook.canDownload && (
                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => void handleDownload(selectedBook)}
                  className="h-9 px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải về</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onOpenDetail(selectedBook)}
                className="h-9 px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Info className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                <span>Chi tiết</span>
              </button>

              {selectedBook.canRead && (
                <button
                  type="button"
                  onClick={() => onStartReading(selectedBook)}
                  className="h-9 px-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Đọc sách</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
