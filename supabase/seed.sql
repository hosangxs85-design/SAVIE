-- Optional seed records for public.books on Supabase
insert into public.books (
  slug, title, subtitle, author, genre, publisher, published_year, synopsis,
  language, page_count, thickness_mm, primary_color, secondary_color,
  paper_edge_color, cover_material, cover_source, copyright_info,
  content_format, can_read, can_download, is_published, content_json
)
values
(
  'de-men-phieu-luu-ky-mau',
  'Dế Mèn phiêu lưu ký',
  'Kinh điển thiếu nhi Việt Nam',
  'Tô Hoài',
  'Truyện đồng thoại',
  'Tư liệu mẫu SAVIE',
  '1941',
  'Hành trình trưởng thành của Dế Mèn từ chàng dế kiêu căng đến người bạn nghĩa hiệp kết giao bốn phương.',
  'vi',
  168,
  26,
  '#1E4D3B',
  '#F6F1DE',
  '#ECE3CF',
  'linen',
  'curated_illustration',
  'Đoạn trích giới thiệu mẫu trong SAVIE',
  'chapters',
  true,
  false,
  true,
  '[{"title":"Chương 1: Bài học đường đời đầu tiên","content":["Tôi sống độc lập từ thuở bé. Ấy là tục lệ lâu đời trong họ nhà dế chúng tôi.","Bởi ăn uống điều độ và làm việc có chừng mực nên tôi chóng lớn lắm. Đôi càng tôi mẫm bóng, những cái vuốt ở chân cứ cứng dần và nhọn hoắt."]}]'::jsonb
),
(
  'truyen-kieu-trich-doan-mau',
  'Truyện Kiều',
  'Đoạn trường tân thanh',
  'Nguyễn Du',
  'Truyện thơ Nôm',
  'Tư liệu mẫu SAVIE',
  '1820',
  'Kiệt tác lục bát 3.254 câu kể về mười lăm năm lưu lạc đầy bi kịch và lòng nhân đạo sâu sắc của Thúy Kiều.',
  'vi',
  290,
  36,
  '#1D3B78',
  '#F8F3E6',
  '#EDE4CF',
  'leather',
  'generated_auxiliary',
  'Văn bản cổ điển thuộc phạm vi công cộng (trích đoạn mẫu)',
  'chapters',
  true,
  false,
  true,
  '[{"title":"Mở đầu","content":["Trăm năm trong cõi người ta, / Chữ tài chữ mệnh khéo là ghét nhau. / Trải qua một cuộc bể dâu, / Những điều trông thấy mà đau đớn lòng."]}]'::jsonb
)
on conflict (slug) do nothing;
