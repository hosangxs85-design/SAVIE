import * as THREE from 'three';
import type { CoverMaterialType, SavieBook } from '../types/savie';

export interface BookTextureSet {
  front: THREE.CanvasTexture;
  back: THREE.CanvasTexture;
  spine: THREE.CanvasTexture;
  foreEdge: THREE.CanvasTexture;
  topBottomEdge: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

const bumpCache = new Map<CoverMaterialType, THREE.CanvasTexture>();
const paperEdgeCache = new Map<string, THREE.CanvasTexture>();

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length + 2) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, -1)}…` : `${last}…`;
  }
  return lines;
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  motif: SavieBook['motif'],
  x: number,
  y: number,
  size: number,
  inkColor: string
) {
  ctx.save();
  ctx.strokeStyle = inkColor;
  ctx.fillStyle = inkColor;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 2.4;

  switch (motif) {
    case 'circle':
      ctx.beginPath();
      ctx.arc(x, y, size * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, size * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'arch':
      ctx.beginPath();
      ctx.arc(x, y - size * 0.1, size * 0.34, Math.PI, 0);
      ctx.lineTo(x + size * 0.34, y + size * 0.42);
      ctx.lineTo(x - size * 0.34, y + size * 0.42);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'diamond':
      ctx.beginPath();
      ctx.moveTo(x, y - size * 0.46);
      ctx.lineTo(x + size * 0.46, y);
      ctx.lineTo(x, y + size * 0.46);
      ctx.lineTo(x - size * 0.46, y);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'stars':
      for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2;
        const r = size * (0.2 + (i % 3) * 0.12);
        ctx.beginPath();
        ctx.arc(x + Math.cos(angle) * r, y + Math.sin(angle) * r, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'waves':
      for (let row = -2; row <= 2; row++) {
        ctx.beginPath();
        const yy = y + row * 16;
        ctx.moveTo(x - size * 0.42, yy);
        ctx.bezierCurveTo(
          x - size * 0.14,
          yy - 14,
          x + size * 0.14,
          yy + 14,
          x + size * 0.42,
          yy
        );
        ctx.stroke();
      }
      break;
    case 'botanical':
      ctx.beginPath();
      ctx.moveTo(x, y + size * 0.42);
      ctx.quadraticCurveTo(x + size * 0.14, y, x, y - size * 0.42);
      ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(x - 16, y + i * 24, 15, 7, -0.45, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x + 16, y + i * 24 - 10, 15, 7, 0.45, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    default:
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(x - size * 0.4, y + i * 16);
        ctx.lineTo(x + size * 0.4, y + i * 16);
        ctx.stroke();
      }
      break;
  }

  ctx.restore();
}

function getOrCreateBumpTexture(material: CoverMaterialType): THREE.CanvasTexture {
  const cached = bumpCache.get(material);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  if (material === 'linen') {
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 256; i += 3) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else if (material === 'leather') {
    for (let i = 0; i < 1800; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      const shade = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (material === 'matte-paper') {
    for (let i = 0; i < 1200; i++) {
      const x = (i * 59) % 256;
      const y = (i * 97) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  bumpCache.set(material, tex);
  return tex;
}

function drawEditorialFrontCover(canvas: HTMLCanvasElement, book: SavieBook) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const primary = book.primaryColor || '#1D4ED8';
  const secondary = book.secondaryColor || '#F8FAFC';

  // Base coat
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, primary);
  grad.addColorStop(1, primary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle paper vignette
  const sheen = ctx.createRadialGradient(w * 0.3, h * 0.22, 20, w * 0.5, h * 0.5, h * 0.78);
  sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Spine crease shadow on left
  const crease = ctx.createLinearGradient(0, 0, 34, 0);
  crease.addColorStop(0, 'rgba(0,0,0,0.28)');
  crease.addColorStop(0.55, 'rgba(255,255,255,0.1)');
  crease.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = crease;
  ctx.fillRect(0, 0, 34, h);

  // Inner inset frame
  ctx.strokeStyle = secondary;
  ctx.globalAlpha = 0.36;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(48, 48, w - 96, h - 96);
  ctx.globalAlpha = 1;

  // Genre label top
  ctx.fillStyle = secondary;
  ctx.globalAlpha = 0.78;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((book.genre || 'SAVIE').toUpperCase(), w / 2, 110);
  ctx.globalAlpha = 1;

  // Center motif
  drawMotif(ctx, book.motif, w / 2, h * 0.43, 240, secondary);

  // Title
  ctx.fillStyle = secondary;
  ctx.font = '600 58px "Fraunces", Georgia, serif';
  const titleLines = wrapCanvasText(ctx, book.title, w - 140, 4);
  const startY = h * 0.58 - ((titleLines.length - 1) * 68) / 2;
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, w / 2, startY + idx * 70);
  });

  // Author
  ctx.globalAlpha = 0.9;
  ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
  const authorLines = wrapCanvasText(ctx, book.author, w - 140, 2);
  authorLines.forEach((line, idx) => {
    ctx.fillText(line, w / 2, h - 175 + idx * 36);
  });

  // Honest cover status mark
  ctx.globalAlpha = 0.68;
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  const bottomLabel =
    book.origin === 'personal_private'
      ? 'SAVIE · TÀI LIỆU CÁ NHÂN'
      : book.frontCoverUrl
        ? `SAVIE · ${book.publishedYear || 'ĐANG TẢI BÌA'}`
        : 'CHƯA CÓ BÌA XÁC THỰC · SAVIE';
  ctx.fillText(bottomLabel, w / 2, h - 82);
  ctx.globalAlpha = 1;
}

function drawBackCover(canvas: HTMLCanvasElement, book: SavieBook) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const primary = book.primaryColor || '#1D4ED8';
  const secondary = book.secondaryColor || '#F8FAFC';

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  const shade = ctx.createLinearGradient(w - 36, 0, w, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = shade;
  ctx.fillRect(w - 36, 0, 36, h);

  ctx.strokeStyle = secondary;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(48, 48, w - 96, h - 96);
  ctx.globalAlpha = 1;

  // Title header
  ctx.fillStyle = secondary;
  ctx.textAlign = 'left';
  ctx.font = '600 36px "Fraunces", Georgia, serif';
  const tLines = wrapCanvasText(ctx, book.title, w - 150, 2);
  tLines.forEach((l, i) => ctx.fillText(l, 76, 134 + i * 44));

  ctx.globalAlpha = 0.78;
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${book.author} · ${book.genre}`, 76, 240);

  // Divider
  ctx.globalAlpha = 0.3;
  ctx.fillRect(76, 268, 128, 3);
  ctx.globalAlpha = 0.9;

  // Synopsis body
  ctx.font = '400 26px "Lora", Georgia, serif';
  const synLines = wrapCanvasText(
    ctx,
    book.description || 'Thông tin thư mục ấn bản trên hệ thống thư viện SAVIE.',
    w - 152,
    10
  );
  synLines.forEach((l, i) => ctx.fillText(l, 76, 330 + i * 40));

  // Metadata footer & provenance honesty mark
  ctx.globalAlpha = 0.76;
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `NXB / Nguồn: ${book.publisher || 'Chưa xác minh'}`,
    76,
    h - 190
  );
  const isbnText = book.isbn13 || book.isbn10;
  ctx.fillText(
    `Ngôn ngữ: ${book.language || '—'} · Năm: ${book.publishedYear || '—'}${isbnText ? ` · ISBN: ${isbnText}` : ''}`,
    76,
    h - 152
  );
  ctx.globalAlpha = 0.6;
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    book.backGenerated ? 'Bìa sau thư mục dựng bởi SAVIE' : 'Bìa sau ấn bản xác thực',
    76,
    h - 86
  );

  // Small archival barcode block only when verified ISBN exists
  if (isbnText) {
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = secondary;
    ctx.fillRect(w - 220, h - 154, 140, 74);
    ctx.fillStyle = primary;
    for (let x = w - 210; x < w - 90; x += 6) {
      const bw = x % 12 === 0 ? 4 : 2;
      ctx.fillRect(x, h - 144, bw, 54);
    }
  }
  ctx.globalAlpha = 1;
}

function drawSpine(canvas: HTMLCanvasElement, book: SavieBook) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const primary = book.primaryColor || '#1D4ED8';
  const secondary = book.secondaryColor || '#F8FAFC';

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0.22)');
  grad.addColorStop(0.2, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  grad.addColorStop(0.85, 'rgba(0,0,0,0.06)');
  grad.addColorStop(1, 'rgba(0,0,0,0.24)');

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Decorative binding bands top & bottom
  ctx.fillStyle = secondary;
  ctx.globalAlpha = 0.42;
  ctx.fillRect(10, 48, w - 20, 4);
  ctx.fillRect(10, 60, w - 20, 2);
  ctx.fillRect(10, h - 62, w - 20, 2);
  ctx.fillRect(10, h - 50, w - 20, 4);

  // Rotated spine title + author
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = secondary;
  ctx.globalAlpha = 0.95;

  const fontSize = Math.max(24, Math.min(40, Math.round(w * 0.28)));
  ctx.font = `600 ${fontSize}px "Fraunces", Georgia, serif`;
  const titleText =
    book.title.length > 34 ? `${book.title.slice(0, 32).trim()}…` : book.title;
  ctx.fillText(titleText, 30, -5);

  ctx.globalAlpha = 0.72;
  ctx.font = `500 ${Math.max(16, Math.round(fontSize * 0.56))}px "Plus Jakarta Sans", sans-serif`;
  const shortAuthor =
    book.author.length > 22 ? `${book.author.slice(0, 20).trim()}…` : book.author;
  ctx.fillText(shortAuthor, -h * 0.31, 5);
  ctx.restore();

  // Year mark near bottom of spine
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = secondary;
  ctx.textAlign = 'center';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((book.publishedYear || '').slice(0, 4), w / 2, h - 84);
  ctx.globalAlpha = 1;
}

function drawPaperEdges(
  baseColor: string,
  verticalStriations: boolean,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const normalizedColor = (baseColor || '#ECE3CF').toLowerCase();
  const cacheKey = `${normalizedColor}:${verticalStriations ? 'v' : 'h'}`;
  const cached = paperEdgeCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseColor || '#ECE3CF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (verticalStriations) {
    for (let x = 0; x < canvas.width; x += 2) {
      const alpha = x % 6 === 0 ? 0.14 : 0.05;
      ctx.fillStyle = x % 4 === 0 ? `rgba(92,72,48,${alpha})` : `rgba(255,255,255,${alpha})`;
      ctx.fillRect(x, 0, 1, canvas.height);
    }
    const edgeShadow = ctx.createLinearGradient(0, 0, 0, canvas.height);
    edgeShadow.addColorStop(0, 'rgba(0,0,0,0.12)');
    edgeShadow.addColorStop(0.06, 'rgba(0,0,0,0)');
    edgeShadow.addColorStop(0.94, 'rgba(0,0,0,0)');
    edgeShadow.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = edgeShadow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    for (let y = 0; y < canvas.height; y += 2) {
      const alpha = y % 6 === 0 ? 0.12 : 0.04;
      ctx.fillStyle = y % 4 === 0 ? `rgba(92,72,48,${alpha})` : `rgba(255,255,255,${alpha})`;
      ctx.fillRect(0, y, canvas.width, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  paperEdgeCache.set(cacheKey, tex);
  return tex;
}

function drawCoverImagePreservingAspect(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  baseBgColor: string,
  addSpineFoldShadow: boolean
) {
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.fillStyle = baseBgColor || '#1E293B';
  ctx.fillRect(0, 0, targetW, targetH);

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const targetRatio = targetW / targetH;
  const ratioDiff = Math.abs(imgRatio - targetRatio);

  if (ratioDiff <= 0.14) {
    // Aspect ratios closely match: fill edge-to-edge without noticeable crop or distortion
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (imgRatio > targetRatio) {
      sw = img.naturalHeight * targetRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / targetRatio;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
  } else {
    // Preserve entire published artwork cleanly with letterbox padding (never distort/crop)
    let dw = targetW;
    let dh = targetH;
    if (imgRatio > targetRatio) {
      dh = targetW / imgRatio;
    } else {
      dw = targetH * imgRatio;
    }
    const dx = (targetW - dw) / 2;
    const dy = (targetH - dh) / 2;
    ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, dx, dy, dw, dh);
  }

  if (addSpineFoldShadow) {
    const fold = ctx.createLinearGradient(0, 0, 28, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0.28)');
    fold.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    fold.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fold;
    ctx.fillRect(0, 0, 28, targetH);
  }
}

export function createBookTextureSet(
  book: SavieBook,
  maxAnisotropy = 4
): BookTextureSet {
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = 768;
  frontCanvas.height = 1152;
  drawEditorialFrontCover(frontCanvas, book);
  const front = new THREE.CanvasTexture(frontCanvas);
  front.colorSpace = THREE.SRGBColorSpace;
  front.anisotropy = maxAnisotropy;

  if (book.frontCoverUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const ctx = frontCanvas.getContext('2d');
      if (!ctx || img.naturalWidth < 20 || img.naturalHeight < 20) return;
      drawCoverImagePreservingAspect(
        ctx,
        img,
        frontCanvas.width,
        frontCanvas.height,
        book.primaryColor,
        true
      );
      front.needsUpdate = true;
    };
    img.src = book.frontCoverUrl;
  }

  const backCanvas = document.createElement('canvas');
  backCanvas.width = 768;
  backCanvas.height = 1152;
  drawBackCover(backCanvas, book);
  const back = new THREE.CanvasTexture(backCanvas);
  back.colorSpace = THREE.SRGBColorSpace;
  back.anisotropy = maxAnisotropy;

  if (book.backCoverUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const ctx = backCanvas.getContext('2d');
      if (!ctx || img.naturalWidth < 20) return;
      drawCoverImagePreservingAspect(
        ctx,
        img,
        backCanvas.width,
        backCanvas.height,
        book.primaryColor,
        false
      );
      back.needsUpdate = true;
    };
    img.src = book.backCoverUrl;
  }

  const spineCanvas = document.createElement('canvas');
  spineCanvas.width = 200;
  spineCanvas.height = 1152;
  drawSpine(spineCanvas, book);
  const spine = new THREE.CanvasTexture(spineCanvas);
  spine.colorSpace = THREE.SRGBColorSpace;
  spine.anisotropy = maxAnisotropy;

  if (book.spineUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const ctx = spineCanvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, spineCanvas.width, spineCanvas.height);
      spine.needsUpdate = true;
    };
    img.src = book.spineUrl;
  }

  const foreEdge = drawPaperEdges(book.paperEdgeColor, true, maxAnisotropy);
  const topBottomEdge = drawPaperEdges(book.paperEdgeColor, false, maxAnisotropy);

  const bumpMap = getOrCreateBumpTexture(book.coverMaterial);

  return {
    front,
    back,
    spine,
    foreEdge,
    topBottomEdge,
    bumpMap,
    dispose: () => {
      front.dispose();
      back.dispose();
      spine.dispose();
    },
  };
}
