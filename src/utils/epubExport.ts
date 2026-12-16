import JSZip from 'jszip';
import type { Book } from '../types/book';

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function exportBookToEpub(book: Book): Promise<void> {
  const zip = new JSZip();
  const uid = `khoaverse-book-${book.bookId}`;
  const slug = book.title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  const oebps = zip.folder('OEBPS');
  if (!oebps) throw new Error('Không thể khởi tạo gói EPUB.');

  oebps.file(
    'style.css',
    `body { font-family: Georgia, serif; line-height: 1.7; padding: 1.5em; color: #1c1915; }
h1, h2 { font-weight: 600; margin-bottom: 0.7em; }
p { margin: 0 0 0.9em; text-align: justify; }`
  );

  const manifestItems: string[] = [
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="css" href="style.css" media-type="text/css"/>`,
  ];
  const spineItems: string[] = [];
  const navLinks: string[] = [];
  const ncxNavPoints: string[] = [];

  book.chapters.forEach((ch, idx) => {
    const fileName = `chapter-${idx + 1}.xhtml`;
    const id = `ch${idx + 1}`;
    const bodyHtml = ch.content.map((p) => `<p>${escXml(p)}</p>`).join('\n    ');
    oebps.file(
      fileName,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="vi">
<head>
  <title>${escXml(ch.title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <h2>${escXml(ch.title)}</h2>
  ${bodyHtml}
</body>
</html>`
    );
    manifestItems.push(`<item id="${id}" href="${fileName}" media-type="application/xhtml+xml"/>`);
    spineItems.push(`<itemref idref="${id}"/>`);
    navLinks.push(`<li><a href="${fileName}">${escXml(ch.title)}</a></li>`);
    ncxNavPoints.push(`<navPoint id="np-${idx + 1}" playOrder="${idx + 1}">
      <navLabel><text>${escXml(ch.title)}</text></navLabel>
      <content src="${fileName}"/>
    </navPoint>`);
  });

  oebps.file(
    'nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="vi">
<head><title>Mục lục</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>${escXml(book.title)}</h1>
    <ol>${navLinks.join('\n')}</ol>
  </nav>
</body>
</html>`
  );

  oebps.file(
    'toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${uid}"/>
    <meta name="dtb:depth" content="1"/>
  </head>
  <docTitle><text>${escXml(book.title)}</text></docTitle>
  <navMap>${ncxNavPoints.join('\n')}</navMap>
</ncx>`
  );

  oebps.file(
    'content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="vi">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${uid}</dc:identifier>
    <dc:title>${escXml(book.title)}</dc:title>
    <dc:creator>${escXml(book.author)}</dc:creator>
    <dc:language>vi</dc:language>
    <dc:description>${escXml(book.synopsis)}</dc:description>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta>
  </metadata>
  <manifest>${manifestItems.join('\n    ')}</manifest>
  <spine toc="ncx">${spineItems.join('\n    ')}</spine>
</package>`
  );

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'khoaverse-book'}.epub`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
