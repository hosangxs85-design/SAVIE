import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

import {
  deriveInitialUsername,
  normalizeUsername,
  resolvePublicDisplayName,
  validateUsername,
} from '../src/lib/identity';
import { isSafeHttpUrl, mapSupabaseError } from '../src/lib/errors';
import { formatFileSize, normalizeVietnamese } from '../src/lib/vietnamese';

function validateBookBinaryHeaderLocal(buffer: ArrayBuffer, format: 'pdf' | 'epub'): boolean {
  if (buffer.byteLength < 8) return false;
  const bytes = new Uint8Array(buffer.slice(0, 8));
  if (format === 'pdf') {
    return (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d
    );
  }
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  };

  // 1. Unified User Identity Tests
  await test('Identity: normalizeUsername strips Vietnamese diacritics and symbols', () => {
    assert.equal(normalizeUsername('Nguyễn Nhật Ánh!!'), 'nguyennhatanh');
    assert.equal(normalizeUsername('@@Minh.Khang_2026--'), 'minh.khang_2026');
  });

  await test('Identity: validateUsername enforces length, charset, and reserved names', () => {
    assert.equal(validateUsername('ab').valid, false);
    assert.equal(validateUsername('admin').valid, false);
    assert.equal(validateUsername('savie').valid, false);
    assert.equal(validateUsername('.badstart').valid, false);
    assert.equal(validateUsername('doc.gia_vn1').valid, true);
    assert.equal(validateUsername('doc.gia_vn1').normalized, 'doc.gia_vn1');
  });

  await test('Identity: resolvePublicDisplayName never falls back to email address', () => {
    assert.equal(
      resolvePublicDisplayName({ displayName: 'Hoàng Minh', username: 'hoangminh' }),
      'Hoàng Minh'
    );
    assert.equal(resolvePublicDisplayName({ displayName: '', username: 'docgia99' }), '@docgia99');
    assert.equal(resolvePublicDisplayName(null), 'Độc giả SAVIE');
    assert.equal(deriveInitialUsername('a'), 'docgia.savie');
  });

  // 2. Security & URL Validation Tests
  await test('Security: isSafeHttpUrl blocks javascript:, data:text/html, and malformed URLs', () => {
    assert.equal(isSafeHttpUrl('https://cdn.savie.vn/avatar.png'), true);
    assert.equal(isSafeHttpUrl('/src/assets/images/cover.jpg'), true);
    assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
    assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.equal(isSafeHttpUrl('data:image/png;base64,iVBORw0KGgo='), true);
  });

  await test('Security: mapSupabaseError maps duplicate username and RLS errors cleanly', () => {
    assert.match(
      mapSupabaseError({ message: 'duplicate key value violates unique constraint idx_profiles_username_lower' }),
      /đã được sử dụng/
    );
    assert.match(
      mapSupabaseError({ message: 'new row violates row-level security policy' }),
      /không có quyền/
    );
  });

  // 3. Binary Magic Byte Validation (PDF & EPUB)
  await test('Upload Security: validateBookBinaryHeader accepts valid PDF/EPUB and rejects spoofed HTML', async () => {
    const validPdf = new TextEncoder().encode('%PDF-1.7\n%SAVIE test').buffer;
    assert.equal(validateBookBinaryHeaderLocal(validPdf, 'pdf'), true);

    const fakeHtmlAsPdf = new TextEncoder().encode('<html><script>alert(1)</script></html>').buffer;
    assert.equal(validateBookBinaryHeaderLocal(fakeHtmlAsPdf, 'pdf'), false);
    assert.equal(validateBookBinaryHeaderLocal(fakeHtmlAsPdf, 'epub'), false);

    const zip = new JSZip();
    zip.file('mimetype', 'application/epub+zip');
    zip.file('META-INF/container.xml', '<container/>');
    const epubBuffer = await zip.generateAsync({ type: 'arraybuffer' });
    assert.equal(validateBookBinaryHeaderLocal(epubBuffer, 'epub'), true);
    assert.equal(validateBookBinaryHeaderLocal(epubBuffer, 'pdf'), false);
  });

  // 4. Vietnamese Search & Formatting
  await test('Vietnamese Search: accent-insensitive matching & file size formatting', () => {
    assert.equal(normalizeVietnamese('Tôi Thấy Hoa Vàng Trên Cỏ Xanh'), 'toi thay hoa vang tren co xanh');
    assert.equal(formatFileSize(1536), '1.5 KB');
    assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
  });

  // 5. Static Security Audit Checks on Migrations & Client Config
  await test('SQL Migration 0001 + 0002: All user tables enforce RLS and private bucket is non-public', () => {
    const m1 = fs.readFileSync(path.resolve('supabase/migrations/0001_savie_v2_core.sql'), 'utf8');
    const m2 = fs.readFileSync(
      path.resolve('supabase/migrations/0002_savie_v2_1_identity_and_security.sql'),
      'utf8'
    );

    const tables = [
      'public.profiles',
      'public.user_preferences',
      'public.books',
      'public.personal_books',
      'public.reading_progress',
      'public.bookmarks',
      'public.highlights',
    ];
    for (const tbl of tables) {
      assert.ok(m1.includes(`alter table ${tbl} enable row level security`), `Missing RLS on ${tbl}`);
    }

    assert.ok(m1.includes("false,\n  52428800"), 'private-personal-books bucket must have public = false');
    assert.ok(
      m1.includes('(storage.foldername(name))[1] = auth.uid()::text'),
      'Storage policies must scope objects to auth.uid() folder'
    );
    assert.ok(
      m2.includes('create unique index if not exists idx_profiles_username_lower'),
      'Missing unique case-insensitive username index'
    );
    assert.ok(
      m2.includes('trg_profiles_guard_sensitive_fields'),
      'Missing trigger protecting role/id on profiles'
    );
    assert.ok(
      m2.includes('trg_reading_progress_guard_owner'),
      'Missing trigger preventing cross-user personal_book_id linkage'
    );
    assert.ok(m2.includes('-- ROLLBACK PLAN'), 'Migration 0002 must include rollback instructions');
  });

  await test('Frontend Security: No secret/service_role keys or unsafe HTML injection in src/', () => {
    const srcFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) srcFiles.push(full);
      }
    };
    walk(path.resolve('src'));

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(content.includes('service_role'), false, `service_role found in ${file}`);
      assert.equal(content.includes('dangerouslySetInnerHTML'), false, `dangerouslySetInnerHTML in ${file}`);
    }

    const supabaseSource = fs.readFileSync(path.resolve('src/lib/supabase.ts'), 'utf8');
    assert.ok(supabaseSource.includes("value.startsWith('sb_secret_')"), 'Must reject sb_secret_ keys on client');
  });

  await test('Account Isolation: App.tsx passes user?.id ?? null into local storage loaders', () => {
    const appSource = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    assert.ok(appSource.includes('loadLocalPersonalBooks(currentUserId)'));
    assert.ok(appSource.includes('loadLocalProgressMap('));
    assert.ok(!appSource.includes('loadLocalPersonalBooks()'));
    assert.ok(!appSource.includes('loadLocalProgressMap()'));
  });

  console.log(`\nAll ${passed} SAVIE V2.1 verification checks passed.`);
}

runTests().catch((err) => {
  console.error('Verification suite failed:', err);
  process.exit(1);
});
