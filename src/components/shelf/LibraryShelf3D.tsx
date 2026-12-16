import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BookOpen,
  Info,
  RotateCcw,
  Search,
  Undo2,
  ZoomIn,
  ZoomOut,
  FileUp,
} from 'lucide-react';
import { buildSavieBookMesh, type BuiltBookModel } from '../../engines/bookMeshBuilder';
import {
  attachRoomEnvironment,
  detectWebGLProfile,
  scheduleNextThreeFrame,
} from '../../engines/webglSupport';
import { TAB_GROUPS } from '../../data/books';
import { normalizeVietnamese } from '../../lib/vietnamese';
import type { SavieBook, SavieReadingProgress } from '../../types/savie';

export type CategoryFilterId = 0 | 1 | 2 | 3 | 4 | 5;

interface LibraryShelf3DProps {
  books: SavieBook[];
  progressMap: Record<string, SavieReadingProgress>;
  activeCategory: CategoryFilterId;
  onCategoryChange: (id: CategoryFilterId) => void;
  onOpenDetail: (book: SavieBook) => void;
  onStartReading: (book: SavieBook) => void;
  onOpenUpload: () => void;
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

const MAX_BOOKS_PER_ROW = 11;
const ROW_SPACING = 2.65;
const SHELF_THICKNESS = 0.14;
const BOOK_HEIGHT = 2.08;

export const LibraryShelf3D: React.FC<LibraryShelf3DProps> = ({
  books,
  progressMap,
  activeCategory,
  onCategoryChange,
  onOpenDetail,
  onStartReading,
  onOpenUpload,
  selectedBookKey,
  onSelectBookKey,
  effectsQuality,
  reduceMotion,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredBookKey, setHoveredBookKey] = useState<string | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Imperative bridge refs for Three.js loop
  const selectedKeyRef = useRef<string | null>(selectedBookKey);
  selectedKeyRef.current = selectedBookKey;
  const onSelectBookKeyRef = useRef(onSelectBookKey);
  onSelectBookKeyRef.current = onSelectBookKey;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  // Inspection orientation & zoom refs
  const inspectRotRef = useRef({ x: -0.06, y: 0.34 });
  const inspectZoomRef = useRef(0); // -0.9 (closer) to +1.2 (farther)
  const panOffsetRef = useRef({ x: 0, y: 0 });
  const panBoundsRef = useRef({ minX: -2, maxX: 2, minY: -1, maxY: 1 });

  const filteredBooks = useMemo(() => {
    let list =
      activeCategory === 0
        ? books
        : books.filter((b) =>
            activeCategory === 5
              ? b.origin === 'personal_private'
              : b.categoryGroup === activeCategory
          );

    const q = normalizeVietnamese(searchQuery);
    if (q) {
      list = list.filter(
        (b) =>
          normalizeVietnamese(b.title).includes(q) ||
          normalizeVietnamese(b.author).includes(q) ||
          normalizeVietnamese(b.genre).includes(q)
      );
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

  // Reset inspection angles when switching selected book
  useEffect(() => {
    if (selectedBookKey) {
      inspectRotRef.current = { x: -0.05, y: 0.28 };
      inspectZoomRef.current = 0;
    }
  }, [selectedBookKey]);

  // Escape key returns pulled book to shelf
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedKeyRef.current) {
        onSelectBookKeyRef.current(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
    scene.fog = new THREE.Fog('#EBF1F8', 13, 28);

    const disposeEnv = attachRoomEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60
    );
    camera.position.set(0, 0.4, 8.2);

    // Lighting rig: hemisphere + warm key directional + cool rim fill
    const hemiLight = new THREE.HemisphereLight('#F8FAFC', '#B89B78', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.65);
    keyLight.position.set(4.5, 6.8, 7.5);
    if (effectiveShadows) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 24;
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#DBEAFE', 0.65);
    fillLight.position.set(-5.5, 2.5, 5.0);
    scene.add(fillLight);

    // Root bookshelf & floor architecture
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
    disposableMats.push(woodMat, darkWoodMat, backWallMat, savieTrimMat);

    // Back architectural wall
    const wallGeo = new THREE.PlaneGeometry(36, 22);
    disposableGeos.push(wallGeo);
    const wallMesh = new THREE.Mesh(wallGeo, backWallMat);
    wallMesh.position.set(0, 0, -1.6);
    wallMesh.receiveShadow = true;
    libraryGroup.add(wallMesh);

    // Compute shelf rows from filteredBooks
    const rowCount = Math.max(1, Math.ceil(filteredBooks.length / MAX_BOOKS_PER_ROW));
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const slots: BookSlotRuntime[] = [];

    // Arrange books into balanced rows
    const rows: SavieBook[][] = Array.from({ length: rowCount }, () => []);
    filteredBooks.forEach((b, i) => {
      rows[Math.floor(i / MAX_BOOKS_PER_ROW)].push(b);
    });

    const rowWidths: number[] = [];
    const shelfTotalHeight = rowCount * ROW_SPACING;
    const topRowY = ((rowCount - 1) * ROW_SPACING) / 2;

    rows.forEach((rowBooks, rIdx) => {
      const builtModels = rowBooks.map((b) => buildSavieBookMesh(b, { maxAnisotropy }));
      const gap = 0.065;
      const totalWidth = builtModels.reduce((acc, m) => acc + m.thickness + gap, -gap);
      rowWidths.push(totalWidth);

      let cursorX = -totalWidth / 2;
      const shelfFloorY = topRowY - rIdx * ROW_SPACING - BOOK_HEIGHT / 2;

      builtModels.forEach((model, sIdx) => {
        const book = rowBooks[sIdx];
        const centerX = cursorX + model.thickness / 2;
        cursorX += model.thickness + gap;

        // Spine facing viewer (+Z) -> rotate Y by +Math.PI/2 so -X spine faces +Z
        const basePos = new THREE.Vector3(centerX, shelfFloorY + model.height / 2, 0.05);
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
        model.group.position.copy(slot.curPos);
        model.group.rotation.set(0, slot.curRotY, 0);
        libraryGroup.add(model.group);
        slots.push(slot);
      });
    });

    const cabinetWidth = Math.max(6.2, ...rowWidths.map((w) => w + 1.4));
    const cabinetHeight = Math.max(3.2, shelfTotalHeight + 0.8);

    // Cabinet back panel
    const backPanelGeo = new THREE.BoxGeometry(cabinetWidth, cabinetHeight, 0.14);
    disposableGeos.push(backPanelGeo);
    const backPanel = new THREE.Mesh(backPanelGeo, darkWoodMat);
    backPanel.position.set(0, 0, -0.92);
    backPanel.receiveShadow = true;
    libraryGroup.add(backPanel);

    // Horizontal shelf planks + SAVIE Blue subtle edge inlay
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

    // Update pan boundaries based on cabinet size
    const halfSpanX = Math.max(0.8, cabinetWidth / 2 - 2.2);
    const halfSpanY = Math.max(0.4, (rowCount - 1) * (ROW_SPACING * 0.45));
    panBoundsRef.current = {
      minX: -halfSpanX,
      maxX: halfSpanX,
      minY: -halfSpanY,
      maxY: halfSpanY,
    };
    panOffsetRef.current.x = THREE.MathUtils.clamp(panOffsetRef.current.x, -halfSpanX, halfSpanX);
    panOffsetRef.current.y = THREE.MathUtils.clamp(panOffsetRef.current.y, -halfSpanY, halfSpanY);

    // Pointer & Interaction State
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let localHoveredKey: string | null = null;

    let pointerDown = false;
    let pointerId = -1;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let dragMode: 'none' | 'pan' | 'rotate_book' | 'pull_book' = 'none';
    let dragDistance = 0;
    let hitBookOnDown: string | null = null;

    // Pinch zoom tracking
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

      if (selectedKeyRef.current && hitKey === selectedKeyRef.current) {
        dragMode = 'rotate_book';
      } else if (selectedKeyRef.current && !hitKey) {
        // Dragging foreground empty space also lets user rotate the pulled book comfortably
        dragMode = 'rotate_book';
      } else if (!selectedKeyRef.current && hitKey) {
        dragMode = 'pull_book';
      } else {
        dragMode = 'pan';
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

      // Two-finger pinch zoom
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
        // Hover raycast
        const hitKey = hitTestBook(e.clientX, e.clientY);
        if (hitKey !== localHoveredKey) {
          localHoveredKey = hitKey;
          setHoveredBookKey(hitKey);
        }
        renderer.domElement.style.cursor = hitKey
          ? selectedKeyRef.current === hitKey
            ? 'grab'
            : 'pointer'
          : selectedKeyRef.current
            ? 'grab'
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
          -1.15,
          1.15
        );
      } else if (dragMode === 'pull_book') {
        // Dragging down/forward pulls book out smoothly; dragging up returns it
        if (dragDistance > 16 && hitBookOnDown) {
          onSelectBookKeyRef.current(hitBookOnDown);
          dragMode = 'rotate_book';
        }
      } else if (dragMode === 'pan') {
        const b = panBoundsRef.current;
        panOffsetRef.current.x = THREE.MathUtils.clamp(
          panOffsetRef.current.x - dx * 0.0085,
          b.minX,
          b.maxX
        );
        panOffsetRef.current.y = THREE.MathUtils.clamp(
          panOffsetRef.current.y + dy * 0.0085,
          b.minY,
          b.maxY
        );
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
          if (hitKey) {
            if (selectedKeyRef.current === hitKey) {
              // Tapping already pulled-out book opens detail studio? No: keep inspect active, let action buttons handle Read/Detail or drag!
            } else {
              // Pull out clicked book (smoothly swaps any previously selected book back to shelf)
              onSelectBookKeyRef.current(hitKey);
            }
          } else if (selectedKeyRef.current) {
            // Clicking empty space returns pulled book cleanly to shelf
            onSelectBookKeyRef.current(null);
          }
        }
        dragMode = 'none';
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (selectedKeyRef.current) {
        inspectZoomRef.current = THREE.MathUtils.clamp(
          inspectZoomRef.current + e.deltaY * 0.0022,
          -0.95,
          1.25
        );
      } else {
        const b = panBoundsRef.current;
        panOffsetRef.current.x = THREE.MathUtils.clamp(
          panOffsetRef.current.x + (e.deltaX || e.deltaY) * 0.0045,
          b.minX,
          b.maxX
        );
      }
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
    });
    resizeObserver.observe(container);

    // Animation state (pre-allocated)
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();
    const currentLookAt = new THREE.Vector3(0, 0, 0);
    const targetPos = new THREE.Vector3();
    let prevTime = performance.now();
    let frameHandle: { cancel: () => void } | null = null;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const dampFast = reduceMotionRef.current ? 1 : 1 - Math.exp(-10 * dt);
      const dampSmooth = reduceMotionRef.current ? 1 : 1 - Math.exp(-7 * dt);

      const selKey = selectedKeyRef.current;
      const selectedSlot = selKey ? slots.find((s) => s.book.bookKey === selKey) || null : null;

      // Keep camera gently framing pulled book or shelf center
      if (selectedSlot) {
        const inspectX = selectedSlot.basePos.x * 0.35;
        const inspectY = selectedSlot.basePos.y * 0.35 + 0.05;
        const isNarrow = (container.clientWidth || 800) < 640;
        const baseZ = isNarrow ? 7.6 : 6.7;
        targetCamPos.set(inspectX, inspectY + 0.18, baseZ + inspectZoomRef.current * 1.4);
        targetLookAt.set(inspectX, inspectY, 2.35);
      } else {
        const isNarrow = (container.clientWidth || 800) < 640;
        const baseZ = isNarrow ? 8.8 : 7.8;
        targetCamPos.set(panOffsetRef.current.x, panOffsetRef.current.y + 0.25, baseZ);
        targetLookAt.set(panOffsetRef.current.x, panOffsetRef.current.y, 0);
      }

      camera.position.lerp(targetCamPos, dampSmooth);
      currentLookAt.lerp(targetLookAt, dampSmooth);
      camera.lookAt(currentLookAt);

      // Update every book's position, neighbor parting, hover lift, and foreground inspection
      for (const slot of slots) {
        const isSelected = selKey === slot.book.bookKey;
        const isHovered = !isSelected && localHoveredKey === slot.book.bookKey;

        if (isSelected) {
          const inspectX = slot.basePos.x * 0.35;
          const inspectY = slot.basePos.y * 0.35 + 0.06;
          targetPos.set(inspectX, inspectY, 3.18);
          slot.curPos.lerp(targetPos, dampFast);
          slot.curRotX = THREE.MathUtils.lerp(slot.curRotX, inspectRotRef.current.x, dampFast);
          slot.curRotY = THREE.MathUtils.lerp(slot.curRotY, inspectRotRef.current.y, dampFast);
          slot.curRotZ = THREE.MathUtils.lerp(slot.curRotZ, 0, dampFast);
          slot.curScale = THREE.MathUtils.lerp(slot.curScale, 1.16, dampFast);
        } else {
          // Neighbor shift if another book on the SAME shelf row is currently pulled out
          let shiftX = 0;
          if (selectedSlot && selectedSlot.shelfRow === slot.shelfRow) {
            shiftX = slot.slotIndexInRow < selectedSlot.slotIndexInRow ? -0.22 : 0.22;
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

    frameHandle = scheduleNextThreeFrame(renderer, webgl.isSoftwareGl, tick);

    return () => {
      disposed = true;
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

  return (
    <div className="relative w-full h-[calc(100vh-4rem-3.5rem)] md:h-[calc(100vh-4rem)] overflow-hidden bg-[#EBF1F8] dark:bg-[#0B1120] select-none">
      {/* Isolated WebGL Canvas Mount */}
      {!webglUnavailable ? (
        <div ref={mountRef} className="w-full h-full" aria-label="Không gian kệ sách 3D SAVIE" />
      ) : (
        /* Graceful fallback ONLY when browser WebGL is completely unavailable */
        <div className="w-full h-full overflow-y-auto p-6 pt-28 max-w-6xl mx-auto">
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            Thiết bị hiện tại chưa bật tăng tốc phần cứng WebGL 3D. Đang hiển thị chế độ danh sách tương tác.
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
                <p className="font-semibold text-xs truncate text-slate-900 dark:text-white">{b.title}</p>
                <p className="text-[11px] text-slate-500 truncate">{b.author}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Top Shelf Filter & Search Overlay (solid surface, never backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 inset-x-3 md:inset-x-6 z-20 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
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

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên sách, tác giả…"
              aria-label="Tìm kiếm sách trên kệ"
              className="w-full h-9 pl-8 pr-3 rounded-xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white shadow-sm"
            />
          </div>

          <button
            type="button"
            onClick={onOpenUpload}
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 shadow-sm whitespace-nowrap"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Thêm PDF / EPUB</span>
          </button>
        </div>
      </div>

      {/* Empty state when category or search yields 0 books */}
      {filteredBooks.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10 px-4">
          <div className="pointer-events-auto max-w-sm bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center shadow-md">
            <p className="font-savie-serif text-lg font-semibold text-slate-900 dark:text-white mb-1.5">
              {activeCategory === 5 ? 'Tủ sách cá nhân đang trống' : 'Không tìm thấy cuốn sách phù hợp'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4 leading-relaxed">
              {activeCategory === 5
                ? 'Hãy tải lên tệp PDF hoặc EPUB của riêng bạn để đặt lên kệ sách 3D và đọc bất cứ lúc nào.'
                : 'Thử xóa từ khóa tìm kiếm hoặc chuyển sang danh mục Tất cả.'}
            </p>
            <div className="flex items-center justify-center gap-2">
              {activeCategory === 5 ? (
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="h-9 px-4 rounded-xl bg-blue-700 text-white text-xs font-semibold"
                >
                  Tải PDF / EPUB ngay
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    onCategoryChange(0);
                  }}
                  className="h-9 px-4 rounded-xl bg-blue-700 text-white text-xs font-semibold"
                >
                  Xem toàn bộ kệ sách
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Hover Tooltip Caption when browsing shelf */}
      {!selectedBook && hoveredBook && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 shadow-md text-center max-w-[90vw]">
          <p className="font-savie-serif text-sm font-semibold text-slate-900 dark:text-white truncate">
            {hoveredBook.title}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
            {hoveredBook.author} · {hoveredBook.genre} · Nhấn hoặc kéo để rút sách ra xem 360°
          </p>
        </div>
      )}

      {/* Idle Guidance Caption */}
      {!selectedBook && !hoveredBook && filteredBooks.length > 0 && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-[var(--savie-surface)] border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-400 shadow-sm whitespace-nowrap">
          Chạm vào gáy sách để rút ra xoay 360° · Kéo ngang để lướt kệ sách
        </div>
      )}

      {/* Foreground Pulled-Book Inspection Action Bar */}
      {selectedBook && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-2xl bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 md:p-4 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-medium text-blue-700 dark:text-blue-400 mb-0.5">
                <span>
                  {selectedBook.origin === 'personal_private'
                    ? 'Sách cá nhân riêng tư'
                    : selectedBook.genre}
                </span>
                <span>·</span>
                <span>
                  {selectedBook.coverSource === 'generated_auxiliary'
                    ? 'Bìa minh họa SAVIE'
                    : selectedBook.coverSource === 'user_uploaded'
                      ? 'Bìa từ tệp tải lên'
                      : 'Bìa minh họa tuyển chọn'}
                </span>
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
              <h2 className="font-savie-serif text-base md:text-lg font-semibold text-slate-900 dark:text-white truncate">
                {selectedBook.title}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {selectedBook.author} · Kéo để xoay 6 mặt · Cuộn hoặc chụm để thu phóng
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  inspectZoomRef.current = Math.max(-0.95, inspectZoomRef.current - 0.3);
                }}
                className="h-10 w-10 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Phóng to sách"
                aria-label="Phóng to sách"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  inspectZoomRef.current = Math.min(1.25, inspectZoomRef.current + 0.3);
                }}
                className="h-10 w-10 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Thu nhỏ sách"
                aria-label="Thu nhỏ sách"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  inspectRotRef.current = { x: -0.05, y: 0.28 };
                  inspectZoomRef.current = 0;
                }}
                className="h-10 w-10 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Xoay lại góc chuẩn"
                aria-label="Xoay lại góc chuẩn"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onSelectBookKey(null)}
                className="h-10 px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Undo2 className="w-4 h-4" />
                <span>Trả về kệ</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenDetail(selectedBook)}
                className="h-10 px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Info className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span>Chi tiết</span>
              </button>

              <button
                type="button"
                onClick={() => onStartReading(selectedBook)}
                className="h-10 px-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
              >
                <BookOpen className="w-4 h-4" />
                <span>Đọc sách</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
