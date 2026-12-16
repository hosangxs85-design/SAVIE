import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabase';
import { mapSupabaseError } from '../lib/errors';
import type { BookFormat, CoverMaterialType, SavieBook, SavieChapter } from '../types/savie';

const DB_NAME = 'savie-personal-db-v2';
const STORE_NAME = 'personal-books';

interface LocalPersonalRecord {
  id: string;
  bookKey: string;
  ownerId: string | null;
  title: string;
  author: string;
  genre: string;
  publisher: string;
  publishedYear: string;
  description: string;
  language: string;
  format: BookFormat;
  pageCount: number;
  thicknessMm: number;
  primaryColor: string;
  secondaryColor: string;
  paperEdgeColor: string;
  coverMaterial: CoverMaterialType;
  coverDataUrl?: string | null;
  fileSizeBytes: number;
  fileBuffer: ArrayBuffer;
  chapters: SavieChapter[];
  createdAt: number;
}

function openLocalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveLocalPersonalRecord(rec: LocalPersonalRecord): Promise<void> {
  const db = await openLocalDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(rec);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteLocalPersonalRecord(id: string): Promise<void> {
  const db = await openLocalDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadLocalPersonalBooks(): Promise<SavieBook[]> {
  try {
    const db = await openLocalDb();
    const records: LocalPersonalRecord[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as LocalPersonalRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    records.sort((a, b) => b.createdAt - a.createdAt);
    return records.map((rec) => ({
      id: rec.id,
      bookKey: rec.bookKey,
      origin: 'personal_private',
      dataSource: 'local_device',
      ownerId: rec.ownerId,
      title: rec.title,
      subtitle: `${rec.format.toUpperCase()} cá nhân · ${rec.pageCount} trang`,
      author: rec.author,
      genre: rec.genre,
      publisher: rec.publisher || 'Tủ sách trên thiết bị',
      publishedYear: rec.publishedYear || String(new Date().getFullYear()),
      description: rec.description,
      language: rec.language,
      pageCount: rec.pageCount,
      categoryGroup: 5,
      thicknessMm: rec.thicknessMm,
      primaryColor: rec.primaryColor,
      secondaryColor: rec.secondaryColor,
      paperEdgeColor: rec.paperEdgeColor,
      coverMaterial: rec.coverMaterial,
      frontCoverUrl: rec.coverDataUrl || null,
      spineUrl: null,
      backCoverUrl: null,
      coverSource: rec.coverDataUrl ? 'user_uploaded' : 'generated_auxiliary',
      spineGenerated: true,
      backGenerated: true,
      format: rec.format,
      chapters: rec.chapters,
      storagePath: null,
      fileSizeBytes: rec.fileSizeBytes,
      localBuffer: rec.fileBuffer,
      copyrightInfo: 'Tài liệu cá nhân lưu cục bộ trên trình duyệt này',
      readingPermissionLabel: 'Riêng tư · Chỉ trên thiết bị của bạn',
      canRead: true,
      canDownload: true,
      visibility: 'private',
    }));
  } catch {
    return [];
  }
}

export async function fetchCloudPersonalBooks(userId: string): Promise<SavieBook[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const client = supabase;
  const { data, error } = await client
    .from('personal_books')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Không thể tải danh sách sách cá nhân.'));
  }

  const books = await Promise.all(
    (data || []).map(async (row) => {
      let signedCoverUrl: string | null = null;
      if (row.cover_storage_path) {
        const { data: signed } = await client.storage
          .from('private-personal-books')
          .createSignedUrl(row.cover_storage_path, 3600);
        signedCoverUrl = signed?.signedUrl || null;
      }

      const savieBook: SavieBook = {
        id: row.id,
        bookKey: `personal:${row.id}`,
        origin: 'personal_private',
        dataSource: 'supabase_db',
        ownerId: row.owner_id,
        title: row.title,
        subtitle: `${row.format.toUpperCase()} cá nhân · ${row.page_count} trang`,
        author: row.author,
        genre: row.genre,
        publisher: row.publisher || 'Tài liệu cá nhân',
        publishedYear: row.published_year || String(new Date(row.created_at).getFullYear()),
        description: row.description || `Tệp ${row.format.toUpperCase()} riêng tư thuộc tài khoản của bạn.`,
        language: row.language || 'Tiếng Việt',
        pageCount: row.page_count,
        categoryGroup: 5,
        thicknessMm: row.thickness_mm,
        primaryColor: row.primary_color,
        secondaryColor: row.secondary_color,
        paperEdgeColor: row.paper_edge_color,
        coverMaterial: row.cover_material,
        frontCoverUrl: signedCoverUrl,
        spineUrl: null,
        backCoverUrl: null,
        coverSource: signedCoverUrl ? 'user_uploaded' : 'generated_auxiliary',
        spineGenerated: true,
        backGenerated: true,
        format: row.format,
        chapters: [],
        storagePath: row.storage_path,
        fileSizeBytes: row.file_size_bytes,
        copyrightInfo: row.copyright_info,
        readingPermissionLabel: 'Riêng tư · Chỉ chủ sở hữu được đọc',
        canRead: row.can_read,
        canDownload: row.can_download,
        visibility: 'private',
      };
      return savieBook;
    })
  );

  return books;
}

export async function uploadPersonalBook(params: {
  userId: string | null;
  file: File;
  buffer: ArrayBuffer;
  title: string;
  author: string;
  genre: string;
  description: string;
  format: 'pdf' | 'epub';
  pageCount: number;
  coverBlob?: Blob | null;
  coverDataUrl?: string | null;
  chapters?: SavieChapter[];
}): Promise<SavieBook> {
  const thicknessMm = Math.max(16, Math.min(44, Math.round(14 + params.pageCount / 14)));
  const primaryColor = params.format === 'pdf' ? '#1D4ED8' : '#0F4C81';
  const secondaryColor = '#F8FAFC';

  // Cloud private storage + PostgreSQL when authenticated and configured
  if (params.userId && isSupabaseConfigured && supabase) {
    const client = requireSupabase();
    const bookId = crypto.randomUUID();
    const ext = params.format;
    const filePath = `${params.userId}/${bookId}/source.${ext}`;

    const { error: uploadError } = await client.storage
      .from('private-personal-books')
      .upload(filePath, params.buffer, {
        contentType: ext === 'pdf' ? 'application/pdf' : 'application/epub+zip',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(mapSupabaseError(uploadError, 'Không thể tải tệp lên kho lưu trữ riêng tư.'));
    }

    let coverPath: string | null = null;
    if (params.coverBlob) {
      const candidateCoverPath = `${params.userId}/${bookId}/cover.jpg`;
      const { error: coverErr } = await client.storage
        .from('private-personal-books')
        .upload(candidateCoverPath, params.coverBlob, {
          contentType: 'image/jpeg',
          upsert: true,
        });
      if (!coverErr) coverPath = candidateCoverPath;
    }

    const { data: inserted, error: dbError } = await client
      .from('personal_books')
      .insert({
        id: bookId,
        owner_id: params.userId,
        title: params.title,
        author: params.author || 'Tài liệu cá nhân',
        genre: params.genre || (ext === 'pdf' ? 'PDF cá nhân' : 'EPUB cá nhân'),
        published_year: String(new Date().getFullYear()),
        description:
          params.description ||
          `Sách ${ext.toUpperCase()} riêng tư (${params.pageCount} trang) tải lên bởi chủ sở hữu.`,
        language: 'Tiếng Việt',
        format: ext,
        file_size_bytes: params.file.size,
        page_count: params.pageCount,
        thickness_mm: thicknessMm,
        primary_color: primaryColor,
        secondary_color: secondaryColor,
        paper_edge_color: '#ECE3CF',
        cover_material: ext === 'epub' ? 'linen' : 'matte-paper',
        storage_path: filePath,
        cover_storage_path: coverPath,
        cover_source: coverPath ? 'user_uploaded' : 'generated_auxiliary',
        visibility: 'private',
        share_enabled: false,
        can_read: true,
        can_download: true,
      })
      .select('*')
      .single();

    if (dbError || !inserted) {
      // Roll back orphan storage objects cleanly
      await client.storage.from('private-personal-books').remove([filePath, ...(coverPath ? [coverPath] : [])]);
      throw new Error(mapSupabaseError(dbError, 'Không thể lưu thông tin sách cá nhân.'));
    }

    return {
      id: inserted.id,
      bookKey: `personal:${inserted.id}`,
      origin: 'personal_private',
      dataSource: 'supabase_db',
      ownerId: inserted.owner_id,
      title: inserted.title,
      subtitle: `${ext.toUpperCase()} cá nhân · ${inserted.page_count} trang`,
      author: inserted.author,
      genre: inserted.genre,
      publisher: 'Tủ sách riêng tư SAVIE',
      publishedYear: inserted.published_year,
      description: inserted.description,
      language: inserted.language,
      pageCount: inserted.page_count,
      categoryGroup: 5,
      thicknessMm: inserted.thickness_mm,
      primaryColor: inserted.primary_color,
      secondaryColor: inserted.secondary_color,
      paperEdgeColor: inserted.paper_edge_color,
      coverMaterial: inserted.cover_material,
      frontCoverUrl: params.coverDataUrl || null,
      spineUrl: null,
      backCoverUrl: null,
      coverSource: coverPath ? 'user_uploaded' : 'generated_auxiliary',
      spineGenerated: true,
      backGenerated: true,
      format: inserted.format,
      chapters: params.chapters || [],
      storagePath: inserted.storage_path,
      fileSizeBytes: inserted.file_size_bytes,
      localBuffer: params.buffer,
      copyrightInfo: inserted.copyright_info,
      readingPermissionLabel: 'Riêng tư · Chỉ chủ sở hữu được đọc',
      canRead: true,
      canDownload: true,
      visibility: 'private',
    };
  }

  // Device-only IndexedDB persistence (when signed out or Supabase not configured)
  const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const bookKey = `local:${localId}`;
  const rec: LocalPersonalRecord = {
    id: localId,
    bookKey,
    ownerId: null,
    title: params.title,
    author: params.author || 'Tài liệu trên thiết bị',
    genre: params.genre || (params.format === 'pdf' ? 'PDF cá nhân' : 'EPUB cá nhân'),
    publisher: 'Lưu cục bộ trên trình duyệt',
    publishedYear: String(new Date().getFullYear()),
    description:
      params.description ||
      `Tệp ${params.format.toUpperCase()} lưu cục bộ trong IndexedDB trên thiết bị này.`,
    language: 'Tiếng Việt',
    format: params.format,
    pageCount: params.pageCount,
    thicknessMm,
    primaryColor,
    secondaryColor,
    paperEdgeColor: '#ECE3CF',
    coverMaterial: params.format === 'epub' ? 'linen' : 'matte-paper',
    coverDataUrl: params.coverDataUrl || null,
    fileSizeBytes: params.file.size,
    fileBuffer: params.buffer,
    chapters: params.chapters || [],
    createdAt: Date.now(),
  };

  await saveLocalPersonalRecord(rec);

  return {
    id: rec.id,
    bookKey: rec.bookKey,
    origin: 'personal_private',
    dataSource: 'local_device',
    ownerId: null,
    title: rec.title,
    subtitle: `${rec.format.toUpperCase()} cục bộ · ${rec.pageCount} trang`,
    author: rec.author,
    genre: rec.genre,
    publisher: rec.publisher,
    publishedYear: rec.publishedYear,
    description: rec.description,
    language: rec.language,
    pageCount: rec.pageCount,
    categoryGroup: 5,
    thicknessMm: rec.thicknessMm,
    primaryColor: rec.primaryColor,
    secondaryColor: rec.secondaryColor,
    paperEdgeColor: rec.paperEdgeColor,
    coverMaterial: rec.coverMaterial,
    frontCoverUrl: rec.coverDataUrl || null,
    spineUrl: null,
    backCoverUrl: null,
    coverSource: rec.coverDataUrl ? 'user_uploaded' : 'generated_auxiliary',
    spineGenerated: true,
    backGenerated: true,
    format: rec.format,
    chapters: rec.chapters,
    storagePath: null,
    fileSizeBytes: rec.fileSizeBytes,
    localBuffer: rec.fileBuffer,
    copyrightInfo: 'Lưu cục bộ trên trình duyệt này (chưa đồng bộ đám mây)',
    readingPermissionLabel: 'Riêng tư · Lưu trên thiết bị',
    canRead: true,
    canDownload: true,
    visibility: 'private',
  };
}

export async function fetchPrivateBookBuffer(book: SavieBook): Promise<ArrayBuffer> {
  if (book.localBuffer) {
    return book.localBuffer;
  }
  if (book.storagePath && isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.storage
      .from('private-personal-books')
      .createSignedUrl(book.storagePath, 1800);
    if (error || !data?.signedUrl) {
      throw new Error(mapSupabaseError(error, 'Không thể cấp quyền đọc tệp riêng tư.'));
    }
    const resp = await fetch(data.signedUrl);
    if (!resp.ok) {
      throw new Error('Không thể tải nội dung tệp sách từ bộ nhớ riêng tư.');
    }
    return resp.arrayBuffer();
  }
  throw new Error('Không tìm thấy dữ liệu tệp gốc của cuốn sách.');
}

export async function downloadAuthorizedPersonalBook(book: SavieBook): Promise<void> {
  if (!book.canDownload) {
    throw new Error('Cuốn sách này không cho phép tải xuống.');
  }
  const buffer = await fetchPrivateBookBuffer(book);
  const mime = book.format === 'pdf' ? 'application/pdf' : 'application/epub+zip';
  const ext = book.format === 'pdf' ? 'pdf' : 'epub';
  const blob = new Blob([buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${book.title.replace(/[^\w\sÀ-ỹ-]/gi, '').trim() || 'savie-book'}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function deletePersonalBook(book: SavieBook): Promise<void> {
  if (book.dataSource === 'supabase_db' && isSupabaseConfigured && supabase) {
    const client = requireSupabase();
    if (book.storagePath) {
      const folderPrefix = book.storagePath.split('/').slice(0, 2).join('/');
      const { data: listed } = await client.storage.from('private-personal-books').list(folderPrefix);
      const targets = (listed || []).map((f) => `${folderPrefix}/${f.name}`);
      if (targets.length > 0) {
        await client.storage.from('private-personal-books').remove(targets);
      }
    }
    const { error } = await client.from('personal_books').delete().eq('id', book.id);
    if (error) {
      throw new Error(mapSupabaseError(error, 'Không thể xóa sách cá nhân.'));
    }
    return;
  }

  await deleteLocalPersonalRecord(book.id);
}
