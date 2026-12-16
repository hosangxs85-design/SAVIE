import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export interface PdfMetadataSummary {
  pageCount: number;
  title?: string;
  author?: string;
  coverBlob: Blob | null;
  coverDataUrl: string | null;
}

export async function inspectPdfBuffer(buffer: ArrayBuffer): Promise<PdfMetadataSummary> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) });
  const doc = await loadingTask.promise;
  try {
    const pageCount = doc.numPages;
    let title: string | undefined;
    let author: string | undefined;

    try {
      const meta = await doc.getMetadata();
      const info = meta?.info as Record<string, unknown> | undefined;
      if (info && typeof info.Title === 'string' && info.Title.trim()) {
        title = info.Title.trim();
      }
      if (info && typeof info.Author === 'string' && info.Author.trim()) {
        author = info.Author.trim();
      }
    } catch {
      // Optional metadata missing
    }

    let coverDataUrl: string | null = null;
    let coverBlob: Blob | null = null;
    try {
      const page1 = await doc.getPage(1);
      const viewport = page1.getViewport({ scale: 1.0 });
      const maxWidth = 480;
      const scale = viewport.width > maxWidth ? maxWidth / viewport.width : 1.0;
      const scaledVp = page1.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(scaledVp.width));
      canvas.height = Math.max(1, Math.floor(scaledVp.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page1.render({ canvasContext: ctx, viewport: scaledVp, canvas }).promise;
        coverDataUrl = canvas.toDataURL('image/jpeg', 0.84);
        coverBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.84)
        );
      }
    } catch {
      // Ignore cover thumbnail failure
    }

    return { pageCount, title, author, coverBlob, coverDataUrl };
  } finally {
    await loadingTask.destroy();
  }
}

export class SaviePdfEngine {
  private loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
  private doc: pdfjsLib.PDFDocumentProxy | null = null;
  private pageCache = new Map<string, string>();
  private readonly maxCachedPages = 14;

  async load(buffer: ArrayBuffer): Promise<number> {
    await this.dispose();
    const task = pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) });
    this.loadingTask = task;
    this.doc = await task.promise;
    return this.doc.numPages;
  }

  get numPages(): number {
    return this.doc?.numPages ?? 0;
  }

  /**
   * Renders a PDF page into a crisp HiDPI data URL scaled accurately to the target box,
   * preserving original aspect ratio and layout without stretching or distortion.
   */
  async renderPageToCanvas(
    pageNum: number,
    canvas: HTMLCanvasElement,
    targetWidth: number,
    targetHeight: number
  ): Promise<{ renderedWidth: number; renderedHeight: number }> {
    if (!this.doc) {
      throw new Error('Tài liệu PDF chưa được nạp.');
    }
    const clampedPage = Math.max(1, Math.min(this.doc.numPages, pageNum));
    const page = await this.doc.getPage(clampedPage);
    const baseVp = page.getViewport({ scale: 1 });

    const fitScale = Math.min(
      Math.max(120, targetWidth) / baseVp.width,
      Math.max(160, targetHeight) / baseVp.height
    );
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const renderVp = page.getViewport({ scale: fitScale * dpr });

    const cssW = Math.max(1, Math.floor(baseVp.width * fitScale));
    const cssH = Math.max(1, Math.floor(baseVp.height * fitScale));

    canvas.width = Math.max(1, Math.floor(renderVp.width));
    canvas.height = Math.max(1, Math.floor(renderVp.height));
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Không thể khởi tạo khung vẽ cho trang PDF.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cacheKey = `${clampedPage}@${cssW}x${cssH}`;
    const cachedUrl = this.pageCache.get(cacheKey);
    if (cachedUrl) {
      // Touch LRU order
      this.pageCache.delete(cacheKey);
      this.pageCache.set(cacheKey, cachedUrl);
      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve();
        };
        img.onerror = () => reject(new Error('Cached page decode error'));
        img.src = cachedUrl;
      }).catch(async () => {
        await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;
      });
      return { renderedWidth: cssW, renderedHeight: cssH };
    }

    await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;

    // Cache compact PNG/JPEG snapshot with bounded LRU size to optimize memory on large PDFs
    try {
      const snapshot = canvas.toDataURL('image/jpeg', 0.9);
      this.pageCache.set(cacheKey, snapshot);
      if (this.pageCache.size > this.maxCachedPages) {
        const oldestKey = this.pageCache.keys().next().value;
        if (oldestKey) this.pageCache.delete(oldestKey);
      }
    } catch {
      // Ignore cache serialization error
    }

    return { renderedWidth: cssW, renderedHeight: cssH };
  }

  async dispose(): Promise<void> {
    this.pageCache.clear();
    this.doc = null;
    if (this.loadingTask) {
      try {
        await this.loadingTask.destroy();
      } catch {
        // Ignore cleanup errors
      }
      this.loadingTask = null;
    }
  }
}
