import type { Book, MusicTrack } from '../types/book';

export const KHOAKHOA_AVATAR = '/src/assets/images/khoakhoa_avatar_1797426158928.jpg';

const COVER_MAT_BIEC = '/src/assets/images/cover_mat_biec_1797426159498.jpg';
const COVER_TUOI_THO = '/src/assets/images/cover_tuoi_tho_1797426162127.jpg';
const COVER_HOANG_TU_BE = '/src/assets/images/cover_hoang_tu_be_1797426161050.jpg';
const COVER_RUNG_NA_UY = '/src/assets/images/cover_rung_na_uy_1797426162133.jpg';
const COVER_DE_MEN = '/src/assets/images/cover_de_men_1797426163335.jpg';

export const TAB_GROUPS = [
  { id: 0 as const, label: 'Tất cả' },
  { id: 1 as const, label: 'Nguyễn Nhật Ánh' },
  { id: 2 as const, label: 'Văn học Việt Nam' },
  { id: 3 as const, label: 'Văn học nước ngoài' },
  { id: 4 as const, label: 'Truyện tranh' },
  { id: 5 as const, label: 'Sách của bạn' },
];

export const BUILTIN_TRACKS: MusicTrack[] = [
  {
    id: 'piano-adeline',
    title: 'Ballade pour Adeline (Ambient)',
    artist: 'Richard Clayderman · Piano Kệ Sách',
    duration: '03:20',
    kind: 'builtin',
    presetIndex: 0,
  },
  {
    id: 'piano-mariage',
    title: 'Mariage d’Amour (Lo-fi Piano)',
    artist: 'Tuyển tập Piano Thư Giãn',
    duration: '03:45',
    kind: 'builtin',
    presetIndex: 1,
  },
  {
    id: 'piano-rain',
    title: 'Mưa Chiều Trên Đồi Sim',
    artist: 'Nhạc Không Lời Đọc Sách',
    duration: '04:10',
    kind: 'builtin',
    presetIndex: 2,
  },
];

function makeLiteraryChapters(
  title: string,
  author: string,
  year: number | string,
  synopsis: string,
  sections: { heading: string; paragraphs: string[] }[]
) {
  return [
    {
      title: 'Lời mở đầu & Giới thiệu tác phẩm',
      content: [
        `${title} (${year}) là một tác phẩm tiêu biểu của ${author}.`,
        synopsis,
        'Bản đọc trên Khoaverse được trình bày theo bố cục trang sách giấy truyền thống, hỗ trợ lật trang 3D trên máy tính và vuốt ngang mượt mà trên điện thoại.',
        'Bạn có thể điều chỉnh cỡ chữ, chuyển chế độ đèn đọc sách ban đêm, đánh dấu trang hoặc tô sáng những câu văn yêu thích.',
      ],
    },
    ...sections.map((s) => ({
      title: s.heading,
      content: s.paragraphs,
    })),
  ];
}

export const CATALOG_BOOKS: Book[] = [
  // === NHÓM 1: NGUYỄN NHẬT ÁNH ===
  {
    bookId: 1,
    title: 'Mắt biếc',
    sub: 'Tình cảm · Hoài niệm',
    genre: 'Truyện dài',
    year: 1990,
    author: 'Nguyễn Nhật Ánh',
    group: 1,
    colors: ['#244c3c', '#f5eedc'],
    coverImage: COVER_MAT_BIEC,
    motif: 'botanical',
    moods: ['buon', 'chualanh'],
    synopsis:
      'Mối tình đơn phương lặng lẽ của Ngạn dành cho cô bạn thuở nhỏ Hà Lan — đôi mắt biếc gắn với đồi sim tím làng Đo Đo và những mùa hè không bao giờ trở lại.',
    chapters: makeLiteraryChapters(
      'Mắt biếc',
      'Nguyễn Nhật Ánh',
      1990,
      'Câu chuyện về Ngạn, Hà Lan, Trà Long và làng Đo Đo êm đềm dưới rặng sim tím.',
      [
        {
          heading: 'Chương 1: Làng Đo Đo và đôi mắt biếc',
          paragraphs: [
            'Tôi sinh ra và lớn lên ở làng Đo Đo, một ngôi làng nhỏ bình yên nép mình bên những đồi sim tím ngát mỗi độ hè về. Ngày ấy, con đường đất đỏ dẫn từ xóm trên xuống chợ huyện rợp bóng tre xanh, nơi tiếng ve kêu râm ran suốt cả buổi trưa nắng.',
            'Hà Lan là cô bé hàng xóm có đôi mắt biếc đẹp đến nao lòng. Từ thuở còn cắp sách đi học trường làng, tôi đã quen với bước chân nhỏ nhắn của Hà Lan lon ton phía trước, còn tôi lẽo đẽo theo sau, tay ôm chiếc cặp sách sờn góc.',
            'Những buổi chiều tan học, chúng tôi thường rủ nhau lên đồi sim hái quả chín, ngồi trên tảng đá lớn nhìn nắng tắt dần sau rặng núi xa. Với tôi khi ấy, cả thế giới dường như gói gọn trong tiếng cười trong trẻo của Hà Lan.',
          ],
        },
        {
          heading: 'Chương 2: Đồi sim và cây đàn ghi-ta',
          paragraphs: [
            'Lớn lên một chút, chúng tôi phải rời làng Đo Đo ra thị trấn học trung học. Những buổi tối dưới ánh đèn dầu vàng vọt, tôi tập đánh những hợp âm đầu tiên trên cây đàn ghi-ta cũ kỹ để hát cho Hà Lan nghe.',
            'Nhưng thị trấn phồn hoa với ánh đèn rực rỡ dần cuốn hút Hà Lan. Cô bạn nhỏ ngày nào bắt đầu mơ về những con phố lớn, còn trái tim tôi vẫn mãi neo đậu nơi gốc sim già ở quê nhà.',
            'Dẫu thời gian trôi đi và mỗi người bước sang một ngã rẽ riêng, ký ức về đôi mắt biếc bên triền đồi năm ấy vẫn là khoảng trời dịu dàng nhất trong suốt cuộc đời Ngạn.',
          ],
        },
        {
          heading: 'Chương 3: Dư âm của tuổi thơ',
          paragraphs: [
            'Nhiều năm sau trở về làm thầy giáo làng, Ngạn gặp lại Trà Long — cô bé mang bóng dáng và nét tinh nghịch của Hà Lan ngày xưa. Nhưng tình cảm là điều không thể thay thế bằng ký ức.',
            'Cuối cùng, Ngạn chọn lặng lẽ rời đi trên chuyến tàu chiều, để lại sau lưng đồi sim tím và tình yêu nguyên vẹn thuở ban đầu, như một bản tình ca buồn mà đẹp mãi với thời gian.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 2,
    title: 'Cho tôi xin một vé đi tuổi thơ',
    sub: 'Tuổi thơ · Triết lý nhẹ',
    genre: 'Truyện dài',
    year: 2008,
    author: 'Nguyễn Nhật Ánh',
    group: 1,
    colors: ['#c6813e', '#fff8eb'],
    coverImage: COVER_TUOI_THO,
    motif: 'arch',
    moods: ['vui', 'met', 'chualanh'],
    synopsis:
      'Cuộc phiêu lưu kỳ thú trở về thế giới tám tuổi của cu Mùi, Tủn, Hải cò và Tí sún — nơi mọi quy tắc của người lớn được lật ngược bằng trí tưởng tượng hồn nhiên.',
    chapters: makeLiteraryChapters(
      'Cho tôi xin một vé đi tuổi thơ',
      'Nguyễn Nhật Ánh',
      2008,
      'Bốn đứa trẻ tám tuổi quyết định làm một cuộc "cách mạng" nhỏ để thoát khỏi sự nhàm chán của thế giới thường ngày.',
      [
        {
          heading: 'Chương 1: Tóm lại là đã hết một ngày',
          paragraphs: [
            'Một ngày nọ, khi đã ngoài bốn mươi tuổi, bỗng dưng tôi cảm thấy thèm được quay trở lại năm lên tám. Ngày ấy, mỗi buổi sáng thức dậy đều là một cuộc phiêu lưu mới mẻ, không vướng bận sổ sách hay những cuộc họp triền miên.',
            'Hội bốn đứa chúng tôi gồm cu Mùi, Hải cò, Tí sún và con Tủn thường tụ tập dưới gốc mận sau vườn để bàn đại sự. Đại sự của tụi nhỏ đôi khi chỉ là làm sao trốn ngủ trưa hoặc đặt tên mới cho tất cả đồ vật trong nhà.',
            'Theo phát minh vĩ đại của chúng tôi, từ hôm đó cái chén sẽ gọi là cái dép, còn quyển vở có thể gọi là củ khoai lang. Người lớn nghe thấy chắc chắn lắc đầu bó tay, nhưng tụi nhỏ thì cười lăn cười bò suốt cả buổi chiều.',
          ],
        },
        {
          heading: 'Chương 2: Tòa án tối cao tuổi lên tám',
          paragraphs: [
            'Trong thế giới trẻ thơ, nỗi buồn thường đến nhanh như cơn mưa rào rồi cũng tạnh ráo ngay khi có tiếng rao kem ống đầu ngõ. Chỉ một chiếc thuyền giấy thả trôi theo dòng mương sau mưa cũng đủ giữ chân bốn đứa hàng giờ liền.',
            'Đọc lại những trang viết này, người lớn bỗng nhận ra tấm vé trở về tuổi thơ thực ra chưa bao giờ bị mất; nó chỉ nằm yên trong ngăn kéo ký ức, chờ một buổi chiều thảnh thơi để ta mở ra.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 3,
    title: 'Cô gái đến từ hôm qua',
    sub: 'Tuổi học trò',
    genre: 'Truyện dài',
    year: 1989,
    author: 'Nguyễn Nhật Ánh',
    group: 1,
    colors: ['#9b8d87', '#1d1a16'],
    motif: 'circle',
    moods: ['vui', 'chualanh'],
    synopsis:
      'Chuyện học trò dở khóc dở cười giữa cậu bạn Thư hay mơ mộng và cô bạn cùng lớp Việt An thông minh, ẩn chứa bí mật ngọt ngào từ thuở bé.',
    chapters: makeLiteraryChapters(
      'Cô gái đến từ hôm qua',
      'Nguyễn Nhật Ánh',
      1989,
      'Anh chàng Thư từng tự hào là cậu bé bắt nạt cô bạn Tiểu Li ngày xưa, nào ngờ lớn lên lại bị Việt An xoay như chong chóng.',
      [
        {
          heading: 'Chương 1: Nhật ký anh chàng Thư',
          paragraphs: [
            'Ngày còn nhỏ, Thư vốn là cậu bé hay bày trò trêu chọc cô bạn hàng xóm Tiểu Li. Hễ có món gì ngon là Thư lại giả vờ làm anh lớn, bắt Tiểu Li làm theo đủ điều kiện mới chịu chia.',
            'Thế rồi gia đình Tiểu Li chuyển đi, để lại cho Thư một khoảng trống mơ hồ cùng lời hẹn ngây ngô thuở bé. Mãi đến năm lớp 12, lớp học xuất hiện cô bạn mới tên Việt An với ánh mắt sắc sảo và nụ cười bí ẩn.',
          ],
        },
        {
          heading: 'Chương 2: Cuốn sổ tay và viên kẹo ngọt',
          paragraphs: [
            'Để chinh phục Việt An, Thư vận dụng hết mọi bí kíp của quân sư quạt mo Hải gầy, nhưng lần nào cũng rơi vào tình huống dở khóc dở cười.',
            'Cho đến ngày cuối năm học, bí mật về cô bé Tiểu Li năm nào bất ngờ được hé lộ, nối liền quá khứ và hiện tại bằng một nụ cười ấm áp.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 4,
    title: 'Tôi thấy hoa vàng trên cỏ xanh',
    sub: 'Tuổi thơ miền Trung',
    genre: 'Truyện dài',
    year: 2010,
    author: 'Nguyễn Nhật Ánh',
    group: 1,
    colors: ['#4f7942', '#faf5e4'],
    motif: 'botanical',
    moods: ['chualanh', 'buon', 'met'],
    synopsis:
      'Ký ức nghèo khó mà rực rỡ tình anh em giữa Thiều và Tường nơi làng quê miền Trung đầy gió nắng, với những trò chơi dân dã và rung động đầu đời.',
    chapters: makeLiteraryChapters(
      'Tôi thấy hoa vàng trên cỏ xanh',
      'Nguyễn Nhật Ánh',
      2010,
      'Tác phẩm từng được chuyển thể thành bộ phim điện ảnh làm lay động hàng triệu khán giả.',
      [
        {
          heading: 'Chương 1: Chú cóc cậu ông trời',
          paragraphs: [
            'Em trai tôi tên Tường, hiền lành và thích nuôi đủ thứ con vật nhỏ nhặt trong vườn. Trong khi tôi lúc nào cũng láu cá và hay so bì, thì Tường lại tin vào mọi câu chuyện cổ tích mà tôi bịa ra.',
            'Mùa nắng hạn kéo dài, đám trẻ trong xóm chạy chân trần trên bãi cỏ cháy tìm dế, còn tôi và Mận lại có những buổi chiều lặng lẽ chia nhau củ khoai nướng thơm lừng.',
          ],
        },
        {
          heading: 'Chương 2: Cơn mưa đầu mùa',
          paragraphs: [
            'Khi cơn mưa lớn đổ xuống sau những ngày lũ lụt, hoa vàng bất ngờ nở rộ trên triền cỏ xanh non sau nhà. Giây phút ấy, Thiều nhận ra tình thương dành cho em trai và quê hương luôn sâu sắc hơn mọi lỗi lầm trẻ dại.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 5,
    title: 'Trước vòng chung kết',
    sub: 'Truyện dài đầu tay',
    genre: 'Truyện dài',
    year: 1985,
    author: 'Nguyễn Nhật Ánh',
    group: 1,
    colors: ['#3ea48d', '#fbf6e8'],
    motif: 'lines',
    moods: ['vui', 'phieuluu'],
    synopsis:
      'Truyện dài đầu tay của Nguyễn Nhật Ánh, xoay quanh một đội bóng thiếu nhi trên đường đến trận chung kết, nơi tình bạn và tinh thần đồng đội được thử thách.',
    chapters: makeLiteraryChapters(
      'Trước vòng chung kết',
      'Nguyễn Nhật Ánh',
      1985,
      'Cuốn sách đánh dấu bước ngoặt văn chương của Nguyễn Nhật Ánh dành cho tuổi mới lớn.',
      [
        {
          heading: 'Chương 1: Sân cỏ đầy nắng',
          paragraphs: [
            'Mùa hè năm ấy, cả khu phố xôn xao trước giải bóng đá thiếu nhi liên phường. Đội bóng của Bình và các bạn chỉ có những đôi giày vải cũ, nhưng tinh thần tập luyện thì hăng say không kém bất kỳ cầu thủ chuyên nghiệp nào.',
            'Mỗi buổi chiều sau giờ học, sân đất trống lại vang lên tiếng hò reo, tiếng bóng nảy thình thịch và những cuộc tranh luận chiến thuật bất tận.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 6,
    title: 'Bàn có năm chỗ ngồi',
    sub: 'Tuổi học trò',
    genre: 'Truyện dài',
    year: 1987,
    author: 'Nguyễn Nhật Ánh',
    group: 1,
    colors: ['#da7c70', '#1d1a16'],
    motif: 'grid',
    moods: ['vui', 'met'],
    synopsis:
      'Câu chuyện ấm áp về năm cô cậu học trò ngồi chung chiếc bàn gỗ đầu lớp, cùng nhau vượt qua kỳ thi và những hiểu lầm tuổi mới lớn.',
    chapters: makeLiteraryChapters(
      'Bàn có năm chỗ ngồi',
      'Nguyễn Nhật Ánh',
      1987,
      'Tình bạn trong sáng nơi lớp học với những trò đùa ngây thơ và sự sẻ chia chân thành.',
      [
        {
          heading: 'Chương 1: Chiếc bàn cuối dãy',
          paragraphs: [
            'Chiếc bàn dài có năm chỗ ngồi tưởng chừng chật chội nhưng lại chứa đủ mọi cá tính trái ngược nhau: từ cậu bạn mọt sách đến cô lớp phó nghiêm nghị.',
            'Những mẩu giấy chuyền tay dưới gầm bàn và những buổi đạp xe về chung đường đã gắn kết năm người bạn thành một kỷ niệm không thể nào quên.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 7,
    title: 'Kính vạn hoa',
    sub: 'Bộ truyện huyền thoại',
    genre: 'Truyện thiếu nhi',
    year: 1995,
    author: 'Nguyễn Nhật Ánh',
    group: 1,
    colors: ['#2b548a', '#fdf7e7'],
    motif: 'diamond',
    moods: ['vui', 'phieuluu', 'cangthang'],
    synopsis:
      'Những chuyến phiêu lưu bất tận của bộ ba Quý Ròm, Tiểu Long và nhỏ Hạnh qua hàng chục tập truyện lấp lánh tiếng cười tuổi học trò.',
    chapters: makeLiteraryChapters(
      'Kính vạn hoa',
      'Nguyễn Nhật Ánh',
      1995,
      'Mỗi lần xoay ống kính vạn hoa là một câu chuyện mới mở ra với bộ ba Sài Gòn.',
      [
        {
          heading: 'Chương 1: Nhà ảo thuật Quý Ròm',
          paragraphs: [
            'Quý Ròm nổi tiếng thông minh nhưng lại cực kỳ hiếu thắng và hay khoác lác. Bên cạnh cậu luôn có Tiểu Long to khỏe, thật thà và nhỏ Hạnh điềm tĩnh như một cuốn từ điển sống.',
            'Bất cứ nơi nào bộ ba này đặt chân tới — từ lớp học thêm, sân trường đến chuyến về quê ăn Tết — đều hóa thành một màn phá án hoặc trò đùa nhớ đời.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 8,
    title: 'Ngồi khóc trên cây',
    sub: 'Tình cảm · Miền quê',
    genre: 'Truyện dài',
    year: 2013,
    author: 'Nguyễn Nhật Ánh',
    group: 1,
    colors: ['#3c6e57', '#f7f2e7'],
    motif: 'botanical',
    moods: ['buon', 'chualanh'],
    synopsis:
      'Mùa hè của chàng sinh viên Đông nơi làng quê Quảng Nam bên cô bé Rùa hồn nhiên, giữa rừng cây xanh mát và những bí mật gia đình cảm động.',
    chapters: makeLiteraryChapters(
      'Ngồi khóc trên cây',
      'Nguyễn Nhật Ánh',
      2013,
      'Một câu chuyện vừa hồn nhiên vừa thấm đẫm lòng nhân hậu.',
      [
        {
          heading: 'Chương 1: Cô bé trên chạc cây',
          paragraphs: [
            'Lần đầu tiên Đông gặp Rùa là khi cô bé đang vắt vẻo trên cành ổi cao vút, đôi mắt đen láy nhìn xuống đầy tò mò. Ở làng quê yên bình ấy, thời gian dường như trôi chậm lại theo nhịp gió thổi qua triền sông.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 9,
    title: 'Con chó nhỏ mang giỏ hoa hồng',
    sub: 'Ấm áp · Thú cưng',
    genre: 'Truyện dài',
    year: 2016,
    author: 'Nguyễn Nhật Ánh',
    group: 1,
    colors: ['#b55d4c', '#fff7ee'],
    motif: 'circle',
    moods: ['vui', 'chualanh', 'met'],
    synopsis:
      'Thế giới đáng yêu qua góc nhìn của năm chú chó nhỏ Suku, Haili, Batô, Êmê và Pig sống chung dưới một mái nhà đầy ắp yêu thương.',
    chapters: makeLiteraryChapters(
      'Con chó nhỏ mang giỏ hoa hồng',
      'Nguyễn Nhật Ánh',
      2016,
      'Cuốn sách khiến bạn mỉm cười ngay từ trang đầu tiên với 5 chú cún cá tính.',
      [
        {
          heading: 'Chương 1: Năm thành viên bốn chân',
          paragraphs: [
            'Trong ngôi nhà nhỏ có khu vườn rợp bóng hoa giấy, năm chú chó nhỏ mỗi đứa một tính nết nhưng lại gắn bó như anh em ruột thịt. Mỗi buổi sáng thức dậy của chúng là một bản giao hưởng rộn ràng.',
          ],
        },
      ]
    ),
  },

  // === NHÓM 2: VĂN HỌC VIỆT NAM ===
  {
    bookId: 101,
    title: 'Dế Mèn phiêu lưu ký',
    sub: 'Kinh điển thiếu nhi',
    genre: 'Truyện đồng thoại',
    year: 1941,
    author: 'Tô Hoài',
    group: 2,
    colors: ['#3d5c3a', '#f6f1de'],
    coverImage: COVER_DE_MEN,
    motif: 'botanical',
    moods: ['phieuluu', 'vui', 'cangthang'],
    synopsis:
      'Hành trình trưởng thành từ chàng dế trẻ nông nổi đến hiệp sĩ hào hiệp kết bạn bốn phương của Dế Mèn và Dế Trũi qua muôn vàn thử thách.',
    chapters: makeLiteraryChapters(
      'Dế Mèn phiêu lưu ký',
      'Tô Hoài',
      1941,
      'Tác phẩm văn học thiếu nhi kinh điển bậc nhất Việt Nam, ca ngợi tình bạn và khát vọng hòa bình.',
      [
        {
          heading: 'Chương 1: Bài học đường đời đầu tiên',
          paragraphs: [
            'Tôi sống độc lập từ thuở bé. Ấy là tục lệ lâu đời trong họ nhà dế chúng tôi. Vả lại, mẹ thường bảo chúng tôi rằng: "Phải như thế để các con biết kiếm ăn một mình cho quen đi. Con cái mà cứ nhong nhong ăn bám vào bố mẹ thì chỉ sinh tính ỷ lại, xấu lắm, rồi ra đời không làm nên trò trống gì đâu."',
            'Bởi ăn uống điều độ và làm việc có chừng mực nên tôi chóng lớn lắm. Chẳng bao lâu, tôi đã trở thành một chàng dế thanh niên cường tráng. Đôi càng tôi mẫm bóng. Những cái vuốt ở chân, ở khoeo cứ cứng dần và nhọn hoắt.',
            'Nhưng tính nết tôi thuở ấy còn kiêu căng xốc nổi lắm. Cái bài học đầu tiên trên bờ đầm lầy năm ấy bên người bạn xấu số Dế Choắt đã theo tôi suốt cả quãng đường phiêu lưu sau này, nhắc tôi biết sống khiêm nhường và yêu thương đồng loại.',
          ],
        },
        {
          heading: 'Chương 2: Lên đường kết nghĩa anh em',
          paragraphs: [
            'Từ ngày rời hang đất, tôi đi qua những cánh đồng cỏ may, gặp bác Xiến Tóc, kết nghĩa huynh đệ cùng Dế Trũi. Đôi bạn chúng tôi cùng nhau vượt sông bằng chiếc bè lá sen, đối mặt với bao hiểm nguy từ đầm lầy đến vùng đất của các loài kiến, bọ ngựa.',
            'Đi một ngày đàng, học một sàng khôn — thế giới cỏ cây ngoài kia rộng lớn và kỳ vĩ hơn hang tối biết bao nhiêu.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 102,
    title: 'Số đỏ',
    sub: 'Trào phúng kiệt xuất',
    genre: 'Tiểu thuyết',
    year: 1936,
    author: 'Vũ Trọng Phụng',
    group: 2,
    colors: ['#8d2f2b', '#faf3e5'],
    motif: 'diamond',
    moods: ['vui', 'cangthang'],
    synopsis:
      'Cuộc đời kỳ lạ của Xuân Tóc Đỏ — từ kẻ lang thang nhặt bóng quần vợt bỗng chốc bước lên đỉnh cao danh vọng giữa xã hội thượng lưu giả tạo.',
    chapters: makeLiteraryChapters(
      'Số đỏ',
      'Vũ Trọng Phụng',
      1936,
      'Đỉnh cao nghệ thuật trào phúng của văn học hiện thực phê phán Việt Nam.',
      [
        {
          heading: 'Chương 1: Xuân Tóc Đỏ vào tiệm may Âu hóa',
          paragraphs: [
            'Xuân Tóc Đỏ vốn là đứa trẻ mồ côi lang thang đủ mọi ngóc ngách phố phường Hà Nội: khi thì bán phá xa, khi thì trèo me trèo sấu, rồi đi nhặt bóng ở sân quần vợt.',
            'Nhờ cái miệng dẻo quẹo và sự trớ trêu của thời cuộc "Âu hóa", Xuân được bà Phó Đoan để mắt và đưa vào tiệm may của vợ chồng Văn Minh — nơi mở đầu cho chuỗi hài kịch dở khóc dở cười của giới thượng lưu nửa mùa.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 103,
    title: 'Chí Phèo',
    sub: 'Hiện thực phê phán',
    genre: 'Truyện ngắn',
    year: 1941,
    author: 'Nam Cao',
    group: 2,
    colors: ['#4a3f35', '#f2eadc'],
    motif: 'lines',
    moods: ['buon'],
    synopsis:
      'Bi kịch bị tha hóa và khát vọng được làm người lương thiện của Chí Phèo bên bát cháo hành ấm nóng của Thị Nở nơi làng Vũ Đại.',
    chapters: makeLiteraryChapters(
      'Chí Phèo',
      'Nam Cao',
      1941,
      'Kiệt tác truyện ngắn Việt Nam thế kỷ XX với tiếng kêu xé lòng về nhân phẩm con người.',
      [
        {
          heading: 'Phần 1: Tiếng chửi đầu làng Vũ Đại',
          paragraphs: [
            'Hắn vừa đi vừa chửi. Bao giờ cũng thế, cứ rượu xong là hắn chửi. Bắt đầu hắn chửi trời. Có hề gì? Trời có của riêng nhà nào? Rồi hắn chửi đời. Thế cũng chẳng sao: đời là tất cả nhưng chẳng là ai.',
            'Nhưng sâu thẳm đằng sau những cơn say triền miên ấy là nỗi cô độc đến tận cùng của một con người từng hiền lành như đất, chỉ ước ao một mái nhà bình dị và hai chữ lương thiện.',
          ],
        },
        {
          heading: 'Phần 2: Bát cháo hành của Thị Nở',
          paragraphs: [
            'Buổi sáng hôm ấy, nắng rọi qua khe liếp túp lều ven sông. Mùi cháo hành bốc khói nghi ngút khiến mắt Chí Phèo bỗng ươn ướt. Lần đầu tiên trong đời, hắn thấy lòng mình mềm lại như chưa từng biết đến hận thù.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 104,
    title: 'Đất rừng phương Nam',
    sub: 'Nam Bộ hào sảng',
    genre: 'Tiểu thuyết',
    year: 1957,
    author: 'Đoàn Giỏi',
    group: 2,
    colors: ['#2b594b', '#f8f2df'],
    motif: 'waves',
    moods: ['phieuluu', 'chualanh'],
    synopsis:
      'Theo chân cậu bé An lưu lạc qua rừng tràm U Minh, kênh rạch Cà Mau và gặp gỡ những con người Nam Bộ nghĩa tình, bất khuất.',
    chapters: makeLiteraryChapters(
      'Đất rừng phương Nam',
      'Đoàn Giỏi',
      1957,
      'Bức tranh thiên nhiên trù phú và tình người ấm áp nơi tận cùng phương Nam.',
      [
        {
          heading: 'Chương 1: Xuôi dòng kênh rạch',
          paragraphs: [
            'Rừng U Minh hiện ra với tiếng gió rì rào trên ngọn tràm cao vút, mùi hương hoa tràm ngọt dịu và mặt nước sông Cửu Long lấp lánh ánh nắng phương Nam.',
            'Cùng với chú Võ Tòng và thằng Cò, cậu bé An học cách đi rừng lấy mật ong, nghe tiếng cá quẫy dưới xuồng ba lá và hiểu thế nào là tình đồng bào trong những ngày gian khó.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 105,
    title: 'Truyện Kiều',
    sub: 'Thi phẩm dân tộc',
    genre: 'Truyện thơ Nôm',
    year: 1820,
    author: 'Nguyễn Du',
    group: 2,
    colors: ['#2b3452', '#f7f0df'],
    motif: 'arch',
    moods: ['buon', 'chualanh'],
    synopsis:
      'Kiệt tác lục bát 3.254 câu kể về mười lăm năm lưu lạc đầy bi kịch của Thúy Kiều — tiếng nói nhân đạo bất hủ của đại thi hào Nguyễn Du.',
    chapters: makeLiteraryChapters(
      'Truyện Kiều (Đoạn trường tân thanh)',
      'Nguyễn Du',
      1820,
      'Kiệt tác văn học cổ điển Việt Nam được dịch ra hàng chục ngôn ngữ trên thế giới.',
      [
        {
          heading: 'Đoạn trích: Ngày xuân con én đưa thoi',
          paragraphs: [
            'Trăm năm trong cõi người ta, / Chữ tài chữ mệnh khéo là ghét nhau. / Trải qua một cuộc bể dâu, / Những điều trông thấy mà đau đớn lòng.',
            'Đầu lòng hai ả tố nga, / Thúy Kiều là chị, em là Thúy Vân. / Mai cốt cách, tuyết tinh thần, / Mỗi người một vẻ, mười phân vẹn mười.',
            'Ngày xuân con én đưa thoi, / Thiều quang chín chục đã ngoài sáu mươi. / Cỏ non xanh tận chân trời, / Cành lê trắng điểm một vài bông hoa.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 106,
    title: 'Vang bóng một thời',
    sub: 'Tùy bút & Truyện ngắn',
    genre: 'Văn xuôi nghệ thuật',
    year: 1940,
    author: 'Nguyễn Tuân',
    group: 2,
    colors: ['#5a4534', '#f8f2e4'],
    motif: 'circle',
    moods: ['chualanh', 'met'],
    synopsis:
      'Những trang văn tài hoa viết về thú chơi tao nhã xưa như ấm trà sương sớm, nét chữ phượng múa rồng bay trong "Chữ người tử tù".',
    chapters: makeLiteraryChapters(
      'Vang bóng một thời',
      'Nguyễn Tuân',
      1940,
      'Vẻ đẹp của cái tài, cái tâm và phong thái thanh cao vượt lên nghịch cảnh.',
      [
        {
          heading: 'Chữ người tử tù (Trích đoạn)',
          paragraphs: [
            'Đêm hôm ấy, lúc trại giam tỉnh Sơn chỉ còn vẳng có tiếng mõ trên vọng canh, một cảnh tượng xưa nay chưa từng có đã diễn ra trong buồng tối chật hẹp ẩm ướt.',
            'Dưới ánh sáng đỏ rực của bó đuốc tẩm dầu, người tù cổ đeo gông, chân vướng xiềng đang dậm tô nét chữ vuông tươi tắn trên tấm lụa trắng tinh, truyền lại cho viên quản ngục thông điệp giữ lấy thiên lương.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 107,
    title: 'Cánh đồng bất tận',
    sub: 'Miền Tây sông nước',
    genre: 'Tập truyện ngắn',
    year: 2005,
    author: 'Nguyễn Ngọc Tư',
    group: 2,
    colors: ['#375866', '#f4efe2'],
    motif: 'waves',
    moods: ['buon', 'chualanh'],
    synopsis:
      'Nỗi cô đơn mênh mông của ba cha con ông Út Vũ sống trên ghe chạy vịt đồng và khát khao được yêu thương giữa mênh mông sông nước Cửu Long.',
    chapters: makeLiteraryChapters(
      'Cánh đồng bất tận',
      'Nguyễn Ngọc Tư',
      2005,
      'Giọng văn mộc mạc mà sắc lẹm, day dứt về thân phận con người miền Tây.',
      [
        {
          heading: 'Phần 1: Theo đàn vịt chạy đồng',
          paragraphs: [
            'Mùa gặt đi qua đâu, ghe chúng tôi neo lại đó. Bầy vịt hàng ngàn con trắng xóa cả khúc sông, còn hai chị em Điền và Nương lớn lên trong tiếng gió thổi thông thốc qua cánh đồng vừa gặt xong còn thơm mùi rạ mới.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 108,
    title: 'Hà Nội băm sáu phố phường',
    sub: 'Ký sự văn hóa',
    genre: 'Bút ký',
    year: 1943,
    author: 'Thạch Lam',
    group: 2,
    colors: ['#6b4c3b', '#faf4e6'],
    motif: 'arch',
    moods: ['chualanh', 'met'],
    synopsis:
      'Bức họa tinh tế về hồn phố cổ Hà Nội qua những gánh hàng rong, thức quà cốm Vòng, phở nóng và nhịp sống êm đềm thanh lịch.',
    chapters: makeLiteraryChapters(
      'Hà Nội băm sáu phố phường',
      'Thạch Lam',
      1943,
      'Những trang viết nhẹ nhàng mà sâu lắng về ẩm thực và văn hóa đất kinh kỳ.',
      [
        {
          heading: 'Quà Hà Nội: Một thứ quà của lúa non',
          paragraphs: [
            'Cơn gió mùa hạ lướt qua vùng sen trên hồ, nhuần thấm cái hương thơm của lá, như báo trước mùa về của một thức quà thanh nhã và tinh khiết.',
            'Cốm không phải là thức quà của người vội; ăn cốm phải ăn từng chút ít, thong thả và ngẫm nghĩ, để thấy mùi thơm phức của lúa mới, của hoa cỏ dại trong màu xanh dịu mát.',
          ],
        },
      ]
    ),
  },

  // === NHÓM 3: VĂN HỌC NƯỚC NGOÀI ===
  {
    bookId: 201,
    title: 'Hoàng tử bé',
    sub: 'Kiệt tác nhân văn',
    genre: 'Truyện vừa triết lý',
    year: 1943,
    author: 'Antoine de Saint-Exupéry',
    group: 3,
    colors: ['#162c59', '#f9efd5'],
    coverImage: COVER_HOANG_TU_BE,
    motif: 'stars',
    moods: ['chualanh', 'buon', 'met'],
    synopsis:
      'Chàng hoàng tử nhỏ từ tiểu hành tinh B-612 du hành qua các vì sao để học cách "thuần hóa" một chú cáo và nhận ra điều cốt lõi chỉ có thể nhìn thấy bằng trái tim.',
    chapters: makeLiteraryChapters(
      'Hoàng tử bé',
      'Antoine de Saint-Exupéry',
      1943,
      'Cuốn sách dành cho trẻ em nhưng khiến mọi người lớn đều phải lặng mình suy ngẫm.',
      [
        {
          heading: 'Chương 1: Bức tranh con trăn nuốt voi',
          paragraphs: [
            'Hồi lên sáu, có lần tôi nhìn thấy một bức tranh tuyệt đẹp trong một cuốn sách về rừng hoang nhan đề "Những câu chuyện có thật". Bức tranh vẽ một con trăn đang nuốt một con thú dữ.',
            'Tôi đem kiệt tác của mình khoe với người lớn và hỏi xem bức tranh có làm họ sợ không. Họ trả lời: "Sao một cái mũ lại làm sợ được?"',
            'Mọi người lớn đều đã từng là trẻ con. Nhưng rất ít người trong số họ còn nhớ điều đó.',
          ],
        },
        {
          heading: 'Chương 21: Bí mật của chú cáo',
          paragraphs: [
            '"Đây là bí mật của mình. Rất đơn giản: người ta chỉ nhìn thấy rõ ràng bằng trái tim. Điều cốt lõi vô hình trong mắt trần."',
            '"Chính thời gian mà bạn đã bỏ ra cho bông hồng của bạn đã khiến bông hồng của bạn trở nên quan trọng đến thế."',
          ],
        },
      ]
    ),
  },
  {
    bookId: 202,
    title: 'Rừng Na Uy',
    sub: 'Haruki Murakami',
    genre: 'Tiểu thuyết',
    year: 1987,
    author: 'Haruki Murakami',
    group: 3,
    colors: ['#1d3b2c', '#f2ece0'],
    coverImage: COVER_RUNG_NA_UY,
    motif: 'botanical',
    moods: ['buon', 'chualanh'],
    synopsis:
      'Khi giai điệu "Norwegian Wood" vang lên trên chuyến bay đến Hamburg, Toru Watanabe hồi tưởng lại tuổi hai mươi đầy day dứt giữa Naoko và Midori.',
    chapters: makeLiteraryChapters(
      'Rừng Na Uy',
      'Haruki Murakami',
      1987,
      'Tác phẩm làm nên tên tuổi toàn cầu của nhà văn Nhật Bản Haruki Murakami.',
      [
        {
          heading: 'Chương 1: Đồng cỏ mùa thu',
          paragraphs: [
            'Năm ấy tôi ba mươi bảy tuổi, ngồi trên chiếc Boeing 747 chuẩn bị hạ cánh xuống sân bay Hamburg. Cơn mưa tháng Mười Một lạnh lẽo phủ kín đường băng, và dàn nhạc nhẹ trên loa bỗng tấu lên giai điệu "Norwegian Wood" của ban nhạc The Beatles.',
            'Giai điệu quen thuộc ấy tức thì kéo tôi ngược dòng thời gian trở về đồng cỏ thuở sinh viên năm nào, nơi cơn gió thu thổi qua những hàng thông và lời hứa mong manh của tuổi trẻ.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 203,
    title: 'Kafka bên bờ biển',
    sub: 'Haruki Murakami',
    genre: 'Tiểu thuyết kỳ ảo',
    year: 2002,
    author: 'Haruki Murakami',
    group: 3,
    colors: ['#2b394a', '#f3ead9'],
    motif: 'waves',
    moods: ['phieuluu', 'cangthang'],
    synopsis:
      'Hai số phận song hành: cậu thiếu niên mười lăm tuổi Kafka Tamura bỏ nhà đi và ông lão Nakata biết trò chuyện với loài mèo.',
    chapters: makeLiteraryChapters(
      'Kafka bên bờ biển',
      'Haruki Murakami',
      2002,
      'Một mê cung của giấc mơ, âm nhạc cổ điển, thư viện yên tĩnh và những phép ẩn dụ siêu thực.',
      [
        {
          heading: 'Chương 1: Chàng trai mang tên Quạ',
          paragraphs: [
            '"Đôi khi số phận giống như một cơn bão cát nhỏ không ngừng đổi hướng." Chàng trai mang tên Quạ cất giọng trầm tĩnh trong căn phòng tối trước giờ Kafka Tamura lên chuyến xe đêm rời Tokyo đến hòn đảo Shikoku.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 204,
    title: 'Nhà giả kim',
    sub: 'Hành trình theo đuổi giấc mơ',
    genre: 'Tiểu thuyết ngụ ngôn',
    year: 1988,
    author: 'Paulo Coelho',
    group: 3,
    colors: ['#b97a2c', '#fdf6e4'],
    motif: 'stars',
    moods: ['chualanh', 'phieuluu'],
    synopsis:
      'Cậu bé chăn cừu Santiago băng qua sa mạc Sahara để tìm kho báu trong giấc mơ, và khám phá ra ngôn ngữ chung của vũ trụ.',
    chapters: makeLiteraryChapters(
      'Nhà giả kim',
      'Paulo Coelho',
      1988,
      'Khi bạn khao khát một điều gì đó, cả vũ trụ sẽ hợp lực giúp bạn đạt được.',
      [
        {
          heading: 'Phần 1: Giấc mơ dưới gốc cây sung',
          paragraphs: [
            'Cậu tên là Santiago. Bóng chiều buông xuống khi cậu lùa đàn cừu vào một ngôi nhà thờ bỏ hoang ở Andalusia. Trên mái nhà thờ sụp đổ, một cây sung dâu mọc vươn lên giữa những bức tường cổ.',
            'Đêm đó cậu lại mơ cùng một giấc mơ đã lặp lại hai lần: một đứa trẻ dẫn cậu tới Kim tự tháp Ai Cập và bảo rằng nơi đó có kho báu đang chờ.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 205,
    title: '1984',
    sub: 'Phản địa đàng kinh điển',
    genre: 'Khoa học viễn tưởng',
    year: 1949,
    author: 'George Orwell',
    group: 3,
    colors: ['#283746', '#f4eddc'],
    motif: 'grid',
    moods: ['cangthang'],
    synopsis:
      'Winston Smith sống giữa xã hội bị giám sát toàn diện ở châu Đại Dương và âm thầm viết cuốn nhật ký đi tìm tự do tư tưởng.',
    chapters: makeLiteraryChapters(
      '1984',
      'George Orwell',
      1949,
      'Kiệt tác cảnh báo về quyền lực, sự thật và tự do cá nhân.',
      [
        {
          heading: 'Chương 1: Tháng Tư lạnh giá',
          paragraphs: [
            'Đó là một ngày tháng Tư nắng ráo nhưng lạnh buốt, và đồng hồ điểm mười ba giờ. Winston Smith, cằm rụt vào cổ áo để tránh gió buốt, lách nhanh qua cánh cửa kính của Chung cư Chiến Thắng.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 206,
    title: 'Thư viện nửa đêm',
    sub: 'Tiểu thuyết chữa lành',
    genre: 'Tiểu thuyết',
    year: 2020,
    author: 'Matt Haig',
    group: 3,
    colors: ['#154a53', '#e5e0c6'],
    motif: 'arch',
    moods: ['chualanh', 'buon'],
    synopsis:
      'Giữa ranh giới sự sống và cái chết, Nora Seed bước vào thư viện vô tận nơi mỗi cuốn sách mở ra một cuộc đời khác mà cô từng có thể sống.',
    chapters: makeLiteraryChapters(
      'Thư viện nửa đêm',
      'Matt Haig',
      2020,
      'Một câu chuyện ấm áp giúp người đọc trân trọng chính cuộc đời mình đang có.',
      [
        {
          heading: 'Chương 1: Đồng hồ dừng ở 00:00:00',
          paragraphs: [
            'Trong Thư viện Nửa Đêm, những giá sách màu xanh ngọc trải dài đến vô tận. Bà thủ thư Elm mỉm cười hiền hậu: "Giữa sự sống và cái chết có một thư viện. Mỗi cuốn sách ở đây cho cháu cơ hội thử một phiên bản cuộc đời khác."',
          ],
        },
      ]
    ),
  },
  {
    bookId: 207,
    title: 'Bắt trẻ đồng xanh',
    sub: 'Tuổi nổi loạn',
    genre: 'Tiểu thuyết',
    year: 1951,
    author: 'J. D. Salinger',
    group: 3,
    colors: ['#9b3228', '#faf1e2'],
    motif: 'lines',
    moods: ['buon', 'cangthang'],
    synopsis:
      'Ba ngày lang thang ở New York của cậu thiếu niên Holden Caulfield, mang trong mình nỗi chán ghét sự giả tạo và ước muốn bảo vệ sự ngây thơ.',
    chapters: makeLiteraryChapters(
      'Bắt trẻ đồng xanh',
      'J. D. Salinger',
      1951,
      'Tác phẩm biểu tượng của văn học Mỹ về tâm lý tuổi trưởng thành.',
      [
        {
          heading: 'Chương 1: Rời khỏi Pencey',
          paragraphs: [
            'Nếu các bạn thật sự muốn nghe tôi kể chuyện, hẳn điều đầu tiên các bạn muốn biết là tôi sinh ở đâu, tuổi thơ khốn khổ của tôi ra sao... Nhưng nói thật, tôi chẳng có hứng thú nói về chuyện đó chút nào.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 208,
    title: 'Khu vườn bí mật',
    sub: 'Thiếu nhi kinh điển',
    genre: 'Tiểu thuyết thiếu nhi',
    year: 1911,
    author: 'Frances Hodgson Burnett',
    group: 3,
    colors: ['#356045', '#f5f0df'],
    motif: 'botanical',
    moods: ['chualanh', 'vui', 'met'],
    synopsis:
      'Cô bé Mary Lennox khó tính tìm thấy chiếc chìa khóa rỉ sét dẫn vào khu vườn hoa hồng bị khóa kín suốt mười năm và làm hồi sinh cả điền trang.',
    chapters: makeLiteraryChapters(
      'Khu vườn bí mật',
      'Frances Hodgson Burnett',
      1911,
      'Phép màu của thiên nhiên, ánh nắng và tình bạn chân thành.',
      [
        {
          heading: 'Chương 1: Chiếc chìa khóa trong đất ẩm',
          paragraphs: [
            'Chú chim ức đỏ nhảy nhót trên bức tường rêu phủ đầy dây thường xuân, mổ nhẹ vào đám đất mới xới. Mary cúi xuống nhặt lên một chiếc chìa khóa cổ cũ kỹ đã nằm ngủ yên dưới lòng đất suốt mười năm trời.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 209,
    title: 'Anne tóc đỏ dưới chái nhà xanh',
    sub: 'Văn học Canada',
    genre: 'Tiểu thuyết',
    year: 1908,
    author: 'L. M. Montgomery',
    group: 3,
    colors: ['#4a6b4e', '#fbf5e6'],
    motif: 'botanical',
    moods: ['vui', 'chualanh'],
    synopsis:
      'Cô bé mồ côi Anne Shirley tóc đỏ rực với trí tưởng tượng bay bổng đến nhầm nhà anh em Matthew và Marilla, làm bừng sáng cả hòn đảo Hoàng tử Edward.',
    chapters: makeLiteraryChapters(
      'Anne tóc đỏ dưới chái nhà xanh',
      'L. M. Montgomery',
      1908,
      'Cuốn sách tràn ngập năng lượng tích cực, thiên nhiên thơ mộng và tình người.',
      [
        {
          heading: 'Chương 1: Ga Bright River',
          paragraphs: [
            'Thay vì một cậu bé trai để phụ việc đồng áng, ông Matthew rụt rè lại thấy đứng chờ ở sân ga là một cô bé mười một tuổi với hai bím tóc đỏ thắt gọn, đôi mắt xám to tròn lấp lánh niềm háo hức.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 210,
    title: 'Harry Potter và Hòn đá Phù thủy',
    sub: 'Thế giới phép thuật',
    genre: 'Kỳ ảo · Phiêu lưu',
    year: 1997,
    author: 'J. K. Rowling',
    group: 3,
    colors: ['#5a2127', '#f7e9cb'],
    motif: 'stars',
    moods: ['phieuluu', 'vui'],
    synopsis:
      'Lá thư từ trường Hogwarts mở ra cánh cửa thế giới phù thủy kỳ diệu cho cậu bé Harry Potter cùng hai người bạn Ron và Hermione.',
    chapters: makeLiteraryChapters(
      'Harry Potter và Hòn đá Phù thủy',
      'J. K. Rowling',
      1997,
      'Khởi đầu của bộ truyện giả tưởng vĩ đại nhất thời hiện đại.',
      [
        {
          heading: 'Chương 1: Sân ga 9¾',
          paragraphs: [
            'Đoàn tàu tốc hành Hogwarts sơn màu đỏ thẫm rít lên một hồi còi dài, nhả những làn khói trắng xóa lên mái vòm nhà ga. Harry kéo chiếc rương nặng trĩu lên toa, hồi hộp chờ đợi năm học phép thuật đầu tiên trong đời.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 211,
    title: 'Nghĩ giàu làm giàu',
    sub: 'Kỹ năng · Tư duy',
    genre: 'Kinh tế & Phát triển',
    year: 1937,
    author: 'Napoleon Hill',
    group: 3,
    colors: ['#201c1a', '#e8b540'],
    motif: 'diamond',
    moods: ['cangthang'],
    synopsis:
      '13 nguyên tắc kinh điển về mục tiêu rõ ràng, niềm tin kiên định và sức mạnh của nhóm trí tuệ ưu tú giúp biến ý tưởng thành thành tựu.',
    chapters: makeLiteraryChapters(
      'Nghĩ giàu làm giàu',
      'Napoleon Hill',
      1937,
      'Tác phẩm kinh điển đúc kết hơn 20 năm nghiên cứu các nhân vật thành công.',
      [
        {
          heading: 'Nguyên tắc 1: Khát vọng cháy bỏng',
          paragraphs: [
            'Mọi thành tựu vĩ đại đều bắt đầu từ một ý niệm rõ ràng kết hợp với khát vọng hành động không lay chuyển. Khi bạn xác định chính xác đích đến và sẵn sàng kiên trì đến cùng, mọi trở ngại chỉ còn là phép thử.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 212,
    title: 'Ba người lính ngự lâm',
    sub: 'Phiêu lưu cổ điển',
    genre: 'Tiểu thuyết lịch sử',
    year: 1844,
    author: 'Alexandre Dumas',
    group: 3,
    colors: ['#283746', '#f4eddc'],
    motif: 'diamond',
    moods: ['phieuluu'],
    synopsis:
      'D’Artagnan trẻ tuổi cùng Athos, Porthos và Aramis với lời thề bất hủ: "Một người vì mọi người, mọi người vì một người!"',
    chapters: makeLiteraryChapters(
      'Ba người lính ngự lâm',
      'Alexandre Dumas',
      1844,
      'Những cuộc đấu kiếm nghẹt thở, tình huynh đệ và âm mưu cung đình nước Pháp.',
      [
        {
          heading: 'Chương 1: Chàng trai xứ Gascogne',
          paragraphs: [
            'Tháng Tư năm 1625, thị trấn Meung bỗng náo động trước sự xuất hiện của một chàng thanh niên mười tám tuổi cưỡi con ngựa vàng gầy gò nhưng mang theo thanh kiếm dài và trái tim kiêu hãnh không khuất phục.',
          ],
        },
      ]
    ),
  },

  // === NHÓM 4: TRUYỆN TRANH ===
  {
    bookId: 301,
    title: 'Doraemon — Chú mèo máy đến từ tương lai',
    sub: 'Manga kinh điển',
    genre: 'Truyện tranh thiếu nhi',
    year: 1969,
    author: 'Fujiko F. Fujio',
    group: 4,
    colors: ['#1e6fb8', '#ffffff'],
    motif: 'circle',
    moods: ['vui', 'met', 'phieuluu'],
    synopsis:
      'Chiếc túi thần kỳ trước bụng chú mèo máy xanh da trời mang đến hàng ngàn bảo bối kỳ diệu, biến tuổi thơ của Nobita thành những chuyến phiêu lưu nhớ đời.',
    chapters: makeLiteraryChapters(
      'Doraemon — Chú mèo máy đến từ tương lai',
      'Fujiko F. Fujio',
      1969,
      'Bộ truyện tranh gắn liền với ký ức của nhiều thế hệ bạn đọc Việt Nam.',
      [
        {
          heading: 'Tập 1: Chú mèo máy từ ngăn kéo bàn học',
          paragraphs: [
            'Chiều Chủ nhật yên ắng, Nobita đang nằm dài trên sàn nhà than vãn về số phận hẩm hiu của mình thì ngăn kéo bàn học bỗng rung lên bần bật. Một chú mèo máy tròn xoe màu xanh từ thế kỷ 22 nhảy phốc ra ngoài!',
            'Từ chiếc bánh mì giúp trí nhớ, chong chóng tre đến cánh cửa thần kỳ, cuộc sống của Nobita, Shizuka, Suneo và Gian bỗng mở ra muôn vàn tình huống hài hước mà ấm áp tình bạn.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 302,
    title: 'Thám tử lừng danh Conan',
    sub: 'Trinh thám · Bí ẩn',
    genre: 'Manga trinh thám',
    year: 1994,
    author: 'Gosho Aoyama',
    group: 4,
    colors: ['#1c2b48', '#f7f2e7'],
    motif: 'diamond',
    moods: ['cangthang', 'phieuluu'],
    synopsis:
      'Cậu thám tử trung học Shinichi Kudo bị thu nhỏ thành cậu bé Conan Edogawa, âm thầm phá giải những vụ án hóc búa và truy tìm Tổ chức Áo đen.',
    chapters: makeLiteraryChapters(
      'Thám tử lừng danh Conan',
      'Gosho Aoyama',
      1994,
      '"Sự thật chỉ có một!" — Chuỗi suy luận sắc bén qua từng tập án.',
      [
        {
          heading: 'Hồ sơ 01: Thám tử nhí ở văn phòng Mori',
          paragraphs: [
            'Chiếc nơ thay đổi giọng nói và đôi giày tăng lực của tiến sĩ Agasa trở thành trợ thủ đắc lực giúp Conan phá án trong bóng tối, giữ bí mật thân phận để bảo vệ Ran và những người thân yêu.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 303,
    title: 'Thần đồng Đất Việt',
    sub: 'Truyện tranh Việt Nam',
    genre: 'Dân gian · Hài hước',
    year: 2002,
    author: 'Lê Linh',
    group: 4,
    colors: ['#8c4527', '#fbf4e2'],
    motif: 'arch',
    moods: ['vui', 'met'],
    synopsis:
      'Chú bé Trạng Tí thông minh tuyệt đỉnh cùng Sửu ẹo, Dần béo, Cả Mẹo bảo vệ ngôi làng Phan Thị và đối đáp tài tình trước sứ thần phương Bắc.',
    chapters: makeLiteraryChapters(
      'Thần đồng Đất Việt',
      'Lê Linh',
      2002,
      'Tái hiện sống động trí tuệ dân gian và văn hóa làng quê Việt Nam xưa.',
      [
        {
          heading: 'Tập 1: Pháp sư gọi bưởi',
          paragraphs: [
            'Làng Phan Thị những ngày đầu năm rộn rã tiếng trống đình. Cậu bé Tí tuy mới lên bảy nhưng đã nổi tiếng khắp vùng nhờ tài ứng đối lanh lợi, dùng mưu trí giải oan cho dân làng trước những tên quan tham.',
          ],
        },
      ]
    ),
  },
  {
    bookId: 304,
    title: 'Spy x Family',
    sub: 'Hài hước · Gia đình',
    genre: 'Manga hành động hài',
    year: 2019,
    author: 'Tatsuya Endo',
    group: 4,
    colors: ['#2b4d44', '#f7efe0'],
    motif: 'grid',
    moods: ['vui', 'cangthang'],
    synopsis:
      'Điệp viên Hoàng Hôn, nữ sát thủ Yor và cô bé đọc suy nghĩ Anya tạo thành một gia đình giả mà ngập tràn tiếng cười và sự gắn bó thật sự.',
    chapters: makeLiteraryChapters(
      'Spy x Family',
      'Tatsuya Endo',
      2019,
      'Mỗi thành viên đều giấu một bí mật động trời, chỉ có Anya là biết hết tất cả!',
      [
        {
          heading: 'Nhiệm vụ 1: Gia đình Forger ra mắt',
          paragraphs: [
            'Để tiếp cận mục tiêu tại Học viện danh giá Eden, điệp viên Twilight buộc phải nhận nuôi một cô bé và tìm một người vợ chỉ trong vòng bảy ngày. Anya — cô bé yêu đậu phộng — hào hứng thốt lên: "Waku waku!"',
          ],
        },
      ]
    ),
  },
  {
    bookId: 305,
    title: 'One Piece — Đảo Hải Tặc',
    sub: 'Phiêu lưu đại dương',
    genre: 'Manga phiêu lưu',
    year: 1997,
    author: 'Eiichiro Oda',
    group: 4,
    colors: ['#a83226', '#fbf2db'],
    motif: 'waves',
    moods: ['phieuluu', 'vui'],
    synopsis:
      'Cậu bé đội mũ rơm Monkey D. Luffy cùng băng hải tặc Mũ Rơm dong buồm ra Đại Hải Trình đi tìm kho báu vĩ đại One Piece.',
    chapters: makeLiteraryChapters(
      'One Piece — Đảo Hải Tặc',
      'Eiichiro Oda',
      1997,
      'Bản hùng ca về ước mơ, tự do và tình đồng đội không gì phá vỡ.',
      [
        {
          heading: 'Chương 1: Bình minh cuộc phiêu lưu',
          paragraphs: [
            'Đặt chiếc mũ rơm lên đầu, Luffy giương buồm rời làng Foosha ra khơi với tuyên bố vang dội: "Tôi nhất định sẽ trở thành Vua Hải Tặc!"',
          ],
        },
      ]
    ),
  },
];
