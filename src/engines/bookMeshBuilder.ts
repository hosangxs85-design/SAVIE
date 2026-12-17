import * as THREE from 'three';
import type { CoverMaterialType, ReadingStatus, SavieBook } from '../types/savie';
import { createBookTextureSet, type BookTextureSet } from './bookCoverTextures';
import { getSpineStatusTexture } from './spineBadgeTextures';

export interface BuiltBookModel {
  group: THREE.Group;
  width: number;
  height: number;
  thickness: number;
  textures: BookTextureSet;
  setSpineStatusBadge: (status: ReadingStatus, isFavorite: boolean) => void;
  dispose: () => void;
}

function getMaterialParams(coverMaterial: CoverMaterialType): {
  roughness: number;
  metalness: number;
  bumpScale: number;
  clearcoat: number;
} {
  switch (coverMaterial) {
    case 'glossy':
      return { roughness: 0.24, metalness: 0.04, bumpScale: 0.001, clearcoat: 0.45 };
    case 'leather':
      return { roughness: 0.62, metalness: 0.06, bumpScale: 0.005, clearcoat: 0.12 };
    case 'linen':
      return { roughness: 0.85, metalness: 0.02, bumpScale: 0.006, clearcoat: 0.0 };
    case 'matte-paper':
    default:
      return { roughness: 0.74, metalness: 0.02, bumpScale: 0.0025, clearcoat: 0.0 };
  }
}

/**
 * Builds a multi-part 3D hardcover book model with dynamic spine status badge support.
 * Orientation convention in local coordinates:
 * - Front cover faces +Z, Back cover faces -Z, Spine at -X, Fore-edge at +X.
 * - When standing on the bookshelf with spine facing viewer, rotate Y by +Math.PI/2.
 */
export function buildSavieBookMesh(
  book: SavieBook,
  options?: { maxAnisotropy?: number; scale?: number }
): BuiltBookModel {
  const scale = options?.scale ?? 1;
  const maxAnisotropy = options?.maxAnisotropy ?? 4;

  const height = 2.08 * scale;
  const width = 1.44 * scale;
  const thickness = THREE.MathUtils.clamp(book.thicknessMm / 95, 0.17, 0.48) * scale;

  const boardThick = 0.026 * scale;
  const overhang = 0.032 * scale;
  const pageBlockWidth = width - overhang;
  const pageBlockHeight = height - overhang * 1.8;
  const pageBlockDepth = Math.max(0.11 * scale, thickness - boardThick * 2);

  const textures = createBookTextureSet(book, maxAnisotropy);
  const baseMat = getMaterialParams(book.coverMaterial);
  const matProps = book.hasEmbossOrFoilData
    ? {
        roughness: Math.max(0.2, baseMat.roughness - 0.14),
        metalness: Math.min(0.18, baseMat.metalness + 0.12),
        bumpScale: Math.max(0.004, baseMat.bumpScale),
        clearcoat: Math.min(0.6, baseMat.clearcoat + 0.25),
      }
    : baseMat;

  const group = new THREE.Group();
  group.name = `book-${book.bookKey}`;
  group.userData.bookKey = book.bookKey;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const boardEdgeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(book.primaryColor || '#1D4ED8').multiplyScalar(0.88),
    roughness: matProps.roughness,
    metalness: matProps.metalness,
  });
  materials.push(boardEdgeMat);

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: textures.front,
    bumpMap: textures.bumpMap,
    bumpScale: matProps.bumpScale,
    roughness: matProps.roughness,
    metalness: matProps.metalness,
    clearcoat: matProps.clearcoat,
  });
  materials.push(frontMat);

  const backMat = new THREE.MeshPhysicalMaterial({
    map: textures.back,
    bumpMap: textures.bumpMap,
    bumpScale: matProps.bumpScale,
    roughness: matProps.roughness,
    metalness: matProps.metalness,
    clearcoat: matProps.clearcoat,
  });
  materials.push(backMat);

  const spineMat = new THREE.MeshPhysicalMaterial({
    map: textures.spine,
    bumpMap: textures.bumpMap,
    bumpScale: matProps.bumpScale,
    roughness: matProps.roughness,
    metalness: matProps.metalness,
    clearcoat: matProps.clearcoat,
  });
  materials.push(spineMat);

  const paperForeMat = new THREE.MeshStandardMaterial({
    map: textures.foreEdge,
    roughness: 0.92,
    metalness: 0.0,
  });
  const paperTopBottomMat = new THREE.MeshStandardMaterial({
    map: textures.topBottomEdge,
    roughness: 0.94,
    metalness: 0.0,
  });
  const paperPlainMat = new THREE.MeshStandardMaterial({
    color: book.paperEdgeColor || '#ECE3CF',
    roughness: 0.94,
    metalness: 0.0,
  });
  materials.push(paperForeMat, paperTopBottomMat, paperPlainMat);

  // 1. Front cover board (+Z)
  const coverBoardGeo = new THREE.BoxGeometry(width, height, boardThick);
  geometries.push(coverBoardGeo);
  const frontMesh = new THREE.Mesh(coverBoardGeo, [
    boardEdgeMat,
    boardEdgeMat,
    boardEdgeMat,
    boardEdgeMat,
    frontMat,
    paperPlainMat,
  ]);
  frontMesh.position.set(0, 0, thickness / 2 - boardThick / 2);
  frontMesh.castShadow = true;
  frontMesh.receiveShadow = true;
  group.add(frontMesh);

  // 2. Back cover board (-Z)
  const backMesh = new THREE.Mesh(coverBoardGeo, [
    boardEdgeMat,
    boardEdgeMat,
    boardEdgeMat,
    boardEdgeMat,
    paperPlainMat,
    backMat,
  ]);
  backMesh.position.set(0, 0, -thickness / 2 + boardThick / 2);
  backMesh.castShadow = true;
  backMesh.receiveShadow = true;
  group.add(backMesh);

  // 3. Spine wrap (-X)
  const spineGeo = new THREE.BoxGeometry(boardThick * 1.18, height, thickness);
  geometries.push(spineGeo);
  const spineMesh = new THREE.Mesh(spineGeo, [
    boardEdgeMat,
    spineMat,
    boardEdgeMat,
    boardEdgeMat,
    boardEdgeMat,
    boardEdgeMat,
  ]);
  spineMesh.position.set(-width / 2 - boardThick * 0.42, 0, 0);
  spineMesh.castShadow = true;
  spineMesh.receiveShadow = true;
  group.add(spineMesh);

  // 3b. Dynamic Spine Status Overlay Badge (never permanently baked into covers)
  const badgeSizeW = Math.min(thickness * 0.92, 0.24 * scale);
  const badgeSizeH = badgeSizeW * 1.5;
  const badgeGeo = new THREE.PlaneGeometry(badgeSizeW, badgeSizeH);
  geometries.push(badgeGeo);
  const badgeMat = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  materials.push(badgeMat);
  const badgeMesh = new THREE.Mesh(badgeGeo, badgeMat);
  // Placed flush on outer -X spine surface facing -X
  badgeMesh.position.set(
    -width / 2 - boardThick * 1.03,
    height * 0.36,
    0
  );
  badgeMesh.rotation.y = -Math.PI / 2;
  badgeMesh.visible = false;
  group.add(badgeMesh);

  // 4. Recessed Page Block
  const pageBlockGeo = new THREE.BoxGeometry(pageBlockWidth, pageBlockHeight, pageBlockDepth);
  geometries.push(pageBlockGeo);
  const pageBlockMesh = new THREE.Mesh(pageBlockGeo, [
    paperForeMat,
    paperPlainMat,
    paperTopBottomMat,
    paperTopBottomMat,
    paperPlainMat,
    paperPlainMat,
  ]);
  pageBlockMesh.position.set(-overhang * 0.38, 0, 0);
  pageBlockMesh.castShadow = true;
  pageBlockMesh.receiveShadow = true;
  group.add(pageBlockMesh);

  // 5. Top & Bottom Headbands
  const headbandGeo = new THREE.BoxGeometry(boardThick * 1.4, 0.025 * scale, pageBlockDepth * 0.92);
  geometries.push(headbandGeo);
  const headbandMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(book.secondaryColor || '#EFF6FF'),
    roughness: 0.78,
  });
  materials.push(headbandMat);

  const topHeadband = new THREE.Mesh(headbandGeo, headbandMat);
  topHeadband.position.set(-width / 2 + boardThick * 0.5, pageBlockHeight / 2 + 0.004, 0);
  group.add(topHeadband);

  const bottomHeadband = new THREE.Mesh(headbandGeo, headbandMat);
  bottomHeadband.position.set(-width / 2 + boardThick * 0.5, -pageBlockHeight / 2 - 0.004, 0);
  group.add(bottomHeadband);

  // Propagate bookKey onto every child mesh for raycasting
  group.traverse((obj) => {
    obj.userData.bookKey = book.bookKey;
  });

  const setSpineStatusBadge = (status: ReadingStatus, isFavorite: boolean) => {
    const tex = getSpineStatusTexture(status, isFavorite);
    if (!tex) {
      badgeMesh.visible = false;
      badgeMat.map = null;
      return;
    }
    if (badgeMat.map !== tex) {
      badgeMat.map = tex;
      badgeMat.needsUpdate = true;
    }
    badgeMesh.visible = true;
  };

  return {
    group,
    width: width + boardThick,
    height,
    thickness,
    textures,
    setSpineStatusBadge,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.dispose();
    },
  };
}
