import * as THREE from 'three';
import type { ReadingStatus } from '../types/savie';

const spineBadgeCache = new Map<string, THREE.CanvasTexture>();

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Generates and caches crisp dynamic overlay badge textures for 3D book spines.
 * Never modifies the underlying book cover texture.
 */
export function getSpineStatusTexture(
  status: ReadingStatus,
  isFavorite: boolean
): THREE.CanvasTexture | null {
  const showReading = status === 'reading';
  const showDone = status === 'done';
  if (!isFavorite && !showReading && !showDone) {
    return null;
  }

  const key = `${isFavorite ? 'fav' : 'nofav'}:${showReading ? 'reading' : showDone ? 'done' : 'none'}`;
  const cached = spineBadgeCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const slots: ('fav' | 'reading' | 'done')[] = [];
  if (isFavorite) slots.push('fav');
  if (showReading) slots.push('reading');
  if (showDone) slots.push('done');

  slots.forEach((kind, idx) => {
    const cy = 44 + idx * 66;
    const cx = 64;

    // High-contrast circular medallion so icon reads cleanly on dark or light spines
    ctx.beginPath();
    ctx.arc(cx, cy, 27, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.stroke();

    if (kind === 'fav') {
      drawStarPath(ctx, cx, cy, 15, 6.5);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
    } else if (kind === 'reading') {
      ctx.beginPath();
      ctx.arc(cx, cy, 11.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
    } else if (kind === 'done') {
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy + 1);
      ctx.lineTo(cx - 3, cy + 9);
      ctx.lineTo(cx + 12, cy - 8);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = '#22C55E';
      ctx.stroke();
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spineBadgeCache.set(key, tex);
  return tex;
}
