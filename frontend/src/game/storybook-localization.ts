import type { AppLanguage } from './language';
import type { CrossGameStory } from './storybook';

type LocalizedChapter = { title: string; text: string };
type LocalizedChoice = { label: string; response: string };
type LocalizedStory = {
  subtitle: string;
  chapters: readonly LocalizedChapter[];
  question: string;
  choices: readonly [LocalizedChoice, LocalizedChoice];
};
type StoryPack = Record<string, LocalizedStory>;

const STORY_TRANSLATIONS: Partial<Record<Exclude<AppLanguage, 'en'>, StoryPack>> = {
  vi: {
    'genshin-zhongli': {
      subtitle: 'Vị cố vấn nhớ cả thế giới, trừ chiếc ví của mình',
      chapters: [
        { title: 'Vị cố vấn với đôi mắt cổ xưa', text: 'Ở Liyue có một vị cố vấn sở hữu kiến thức vượt xa những giá sách thông thường. Ông có thể bình thản giải thích phong tục, nghi lễ và ý nghĩa của những hình khắc trên đá, bởi với ông, lịch sử luôn đáng để lắng nghe.' },
        { title: 'Một rắc rối rất đời thường', text: 'Dù uyên bác, vị tiên sinh lại có một nhược điểm vô cùng bình thường: đôi khi ông quên mang tiền để trả cho những điều mình thích. Một bữa ăn ngon hay chuyến dạo chơi thú vị có thể biến thành hóa đơn của người khác; có lẽ nhớ khế ước cổ còn dễ hơn nhớ mang ví.' },
        { title: 'Điều đá giữ lại', text: 'Zhongli nhắc chúng ta rằng một thành phố không chỉ được tạo nên từ nhà cửa. Nó còn được kết nối bởi lời hứa, phong tục và ký ức mà con người gìn giữ; thời đại có thể đổi thay nhưng ý nghĩa của một lời hứa vẫn có thể còn nguyên.' }
      ],
      question: 'Bạn sẽ hỏi vị cố vấn cổ điển này điều gì?',
      choices: [
        { label: 'Hỏi về một ký ức xưa', response: 'Fable mỉm cười: “Vậy hãy hỏi thật kiên nhẫn. Có những ký ức rất nặng lòng, và một người biết lắng nghe sẽ không thúc giục chúng.”' },
        { label: 'Hỏi về một bữa ăn ngon', response: 'Fable bật cười: “Một câu hỏi rất thực tế. Chỉ cần lần này có người nhớ mang ví trả tiền nhé.”' }
      ]
    },
    'genshin-nahida': {
      subtitle: 'Vị thần nhỏ lần đầu tìm hiểu thế giới qua những giấc mơ',
      chapters: [
        { title: 'Thế giới bên kia khung cửa', text: 'Hãy tưởng tượng bạn có hàng nghìn câu hỏi về thế giới nhưng không thể tự mình bước ra đường. Nahida từng sống cô lập trong Thánh Điện Surasthana; phần lớn hiểu biết của cô đến từ giấc mơ, tri thức và cuộc sống của những người ở ngoài tầm với.' },
        { title: 'Học cách lắng nghe', text: 'Một giấc mơ có thể cho ta thấy một nơi chốn, nhưng lắng nghe ai đó kể về ngày bình thường của họ sẽ hé lộ điều giấc mơ không thể: điều gì thật sự quan trọng với họ. Sự tò mò đã trở thành cây cầu nối Nahida với những người cô muốn thấu hiểu.' },
        { title: 'Những câu hỏi nhỏ bé', text: 'Câu chuyện của Nahida nhắc Fable rằng trí tuệ không chỉ nằm ở những lời giải lớn lao. Đôi khi nó bắt đầu bằng một câu hỏi dịu dàng, một người chịu lắng nghe và lòng can đảm học hỏi từ người khác.' }
      ],
      question: 'Người kể chuyện nên giữ lại bài học nào từ Nahida?',
      choices: [
        { label: 'Luôn tò mò', response: '“Hay lắm,” Fable nói. “Sự tò mò có thể mở những cánh cửa mà sức mạnh không thể lay chuyển.”' },
        { label: 'Lắng nghe thật kỹ', response: '“Một lựa chọn tuyệt vời. Khi được cho không gian để nói, người ta thường bộc lộ điều quan trọng nhất với mình.”' }
      ]
    },
    'hsr-march-7th': {
      subtitle: 'Cô gái biến quá khứ thất lạc thành lý do để khám phá',
      chapters: [
        { title: 'Tỉnh giấc trong băng', text: 'Đội tàu Astral Express tìm thấy một cô gái trôi dạt trong lớp băng vĩnh cửu. Khi tỉnh lại, cô không còn nhớ cuộc đời trước đó và đã chọn tên mới từ ngày mình được cứu: March 7th.' },
        { title: 'Chiếc máy ảnh chứa đầy ngày mai', text: 'Quá khứ trống rỗng có thể khiến mỗi ngày mới trở thành lời nhắc về mất mát. Nhưng March chọn sưu tầm khoảnh khắc bằng ảnh: có tấm ảnh giúp cô hiểu mình đến từ đâu, cũng có tấm đơn giản vì hành trình hiện tại xứng đáng được ghi nhớ.' },
        { title: 'Cái tên được tạo nên từ lựa chọn', text: 'Câu chuyện của March không chỉ nói về điều cô không thể nhớ. Nó còn nói về những người bạn đồng hành và con người mà cô tiếp tục lựa chọn trở thành: một khởi đầu vẫn có thể chân thật, dù chương trước đó đã thất lạc.' }
      ],
      question: 'March nên lưu điều gì trong cuốn album tiếp theo?',
      choices: [
        { label: 'Một tấm ảnh nhóm thật ngớ ngẩn', response: 'Fable gật đầu: “Những bức ảnh ngốc nghếch thường lại là thứ bạn bè trân trọng lâu nhất.”' },
        { label: 'Khung cảnh yên bình nhìn từ tàu', response: '“Một lựa chọn đẹp. Đôi khi một nơi trở thành nhà nhờ những người ngồi cạnh cửa sổ.”' }
      ]
    },
    'hsr-dan-heng': {
      subtitle: 'Người lữ khách hiểu rằng quá khứ không thể định nghĩa toàn bộ con người',
      chapters: [
        { title: 'Người lưu trữ trầm lặng', text: 'Trong nhóm Nameless có một chàng trai kín đáo thích hồ sơ và quan sát hơn những lời giải thích dài dòng. Dan Heng du hành cùng Astral Express, mang theo trách nhiệm mà những người mới gặp chưa chắc nhìn thấy.' },
        { title: 'Cái tên và di sản', text: 'Câu chuyện của anh trở nên phức tạp bởi kiếp sống trước và di sản gắn liền với nó. Sức mạnh, lịch sử và kỳ vọng của người khác có thể cố định nghĩa một người trước cả khi họ kịp tự nói về mình.' },
        { title: 'Tự chọn trang tiếp theo', text: 'Fable tự hỏi: nếu quá khứ để lại một cái bóng, tương lai có nhất thiết phải đứng mãi trong đó không? Ta có thể thừa nhận những gì đã xảy ra mà vẫn giữ quyền lựa chọn con đường tiếp theo.' }
      ],
      question: 'Đâu là cách công bằng nhất để nhìn nhận một người có quá khứ phức tạp?',
      choices: [
        { label: 'Qua những lựa chọn hiện tại', response: '“Một câu trả lời sâu sắc,” Fable nói. “Ai cũng nên có cơ hội viết tiếp câu chuyện vượt ra ngoài trang đầu tiên.”' },
        { label: 'Lắng nghe toàn bộ câu chuyện', response: '“Đúng vậy. Bối cảnh không xóa bỏ trách nhiệm, nhưng giúp ta hiểu người kia đang mang theo điều gì.”' }
      ]
    },
    'zzz-anby': {
      subtitle: 'Người yêu phim trầm lặng với quá khứ ít khi nhắc đến',
      chapters: [
        { title: 'Gương mặt bình thản giữa thành phố ồn ào', text: 'New Eridu đầy tiếng ồn, nguy hiểm và những người đang cố mưu sinh. Anby bước qua nơi ấy với vẻ bình tĩnh và kỷ luật đáng nể; cô hiếm khi kể về cuộc sống trước đây nên vẫn còn nhiều câu hỏi chưa được giải đáp.' },
        { title: 'Một mái nhà giữa Cunning Hares', text: 'Nicole đưa Anby vào nhóm Cunning Hares. Dù thiếu tiền, thường xuyên gặp rắc rối và đôi lúc khá hỗn loạn, nhóm vẫn trở thành nơi Anby có thể thuộc về. Tình yêu điện ảnh khiến cô đôi khi xem logic trong phim như kim chỉ nam cho đời thường.' },
        { title: 'Sự tin tưởng lặng lẽ', text: 'Fable nghĩ câu chuyện của Anby nằm trong những điều nhỏ bé khiến một đội nhóm trở thành gia đình: có người giữ chỗ, chia sẻ bữa ăn hay giải thích một câu đùa mà không làm ai thấy ngượng. Không phải mối liên kết quan trọng nào cũng cần lời tuyên bố thật lớn.' }
      ],
      question: 'Bạn sẽ giới thiệu bộ phim nào cho Anby?',
      choices: [
        { label: 'Một bộ hài ngớ ngẩn', response: 'Fable bật cười: “Có khi cô ấy sẽ phân tích từng câu đùa như một chiến thuật. Như thế lại càng vui.”' },
        { label: 'Một câu chuyện ấm áp về tình bạn', response: '“Lựa chọn tuyệt vời. Có lẽ cô ấy sẽ nhớ những cảnh lặng yên lâu hơn cả đoạn kết.”' }
      ]
    },
    'zzz-nicole': {
      subtitle: 'Nhà môi giới lanh lợi nhưng có lẽ ngân sách mới là đối thủ lớn nhất',
      chapters: [
        { title: 'Người dẫn dắt luôn có kế hoạch', text: 'Nicole dẫn dắt Cunning Hares, một đội nhận đủ loại ủy thác liên quan đến Hollows. Cô biết thương lượng, ứng biến và tìm đường vượt khó khi lối đi thẳng không còn khả thi.' },
        { title: 'Rắc rối mang tên tiền bạc', text: 'Có một chuyện mà những kế hoạch thông minh của cô không phải lúc nào cũng giải quyết được: tài chính của đội. Nicole thích tiền, nhưng quản lý tiền lại là việc khác; nợ nần và chi phí khiến Cunning Hares luôn đứng gần rắc rối.' },
        { title: 'Một đội nhóm đáng giá hơn', text: 'Fable đoán kỹ năng tốt nhất của Nicole không phải mặc cả, mà là giữ mọi người ở bên nhau qua thêm một nhiệm vụ kỳ lạ. Kế hoạch hoàn hảo có thể thất bại, nhưng một đội kiên trì và tin tưởng nhau vẫn có thể tìm được đường về.' }
      ],
      question: 'Cunning Hares nên làm gì với khoản thưởng bất ngờ?',
      choices: [
        { label: 'Tiết kiệm phần lớn', response: '“Rất hợp lý,” Fable nói. “Dù Nicole có thể gọi đó là một cuộc phiêu lưu quá nhàm chán.”' },
        { label: 'Chiêu đãi cả đội', response: '“Một ý tưởng hào phóng. Nhưng nhớ chừa lại một đồng cho tiền thuê nhà ngày mai nhé.”' }
      ]
    },
    'wuwa-jiyan': {
      subtitle: 'Người được nuôi dạy để chữa lành nhưng đã cầm vũ khí bảo vệ mọi người',
      chapters: [
        { title: 'Con đường trước bộ quân phục', text: 'Jiyan sinh ra trong một gia đình gắn bó với y học. Sự chăm sóc và công việc giúp đỡ người khác định hình con đường ban đầu của anh, trước khi thế giới buộc anh phải lựa chọn khác.' },
        { title: 'Midnight Rangers', text: 'Khi hiểm họa từ Tacet Discords đến gần, Jiyan rời vai trò vốn được chuẩn bị để trở thành một người lính. Anh vươn lên dẫn dắt Midnight Rangers ở Jinzhou, mang theo quyết tâm và gánh nặng bảo vệ những người trông cậy vào mình.' },
        { title: 'Trái tim của người bảo vệ', text: 'Fable khép trang sách mà không tô vẽ chiến trận thành điều huy hoàng. Người bảo vệ không chỉ được định nghĩa bởi sức mạnh, mà còn bởi điều họ muốn gìn giữ; trái tim của một người chữa lành vẫn có thể tồn tại sau khi đôi tay học cách cầm vũ khí.' }
      ],
      question: 'Một người lãnh đạo nên nhớ điều gì trong ngày khó khăn?',
      choices: [
        { label: 'Những con người đứng sau mệnh lệnh', response: '“Chính xác,” Fable nói. “Mỗi kế hoạch được tạo ra để bảo vệ ai đó, chứ không chỉ để trông thật thông minh.”' },
        { label: 'Lý do họ bắt đầu', response: '“Đó là chiếc la bàn tốt. Nhớ lại lý do ban đầu có thể giúp người mệt mỏi chọn bước tiếp theo.”' }
      ]
    },
    'endfield-perlica': {
      subtitle: 'Giọng nói vững vàng giữ cho một chiến dịch khó khăn không rối loạn',
      chapters: [
        { title: 'Người giám sát ở trung tâm', text: 'Perlica là giám sát viên và người phát ngôn của Endfield Industries. Công việc của cô không chỉ là ra lệnh: cô còn theo dõi việc phát triển, ứng dụng Techno-Protocol và điều hành Dijiang.' },
        { title: 'Khi kế hoạch gặp khủng hoảng', text: 'Mọi việc trở nên khó khăn hơn khi khủng hoảng bất ngờ xuất hiện. Perlica phải di chuyển giữa các căn cứ và tiền đồn, đưa ra quyết định và giữ hoạt động không sụp đổ trong lúc mọi người đối mặt những vấn đề lớn hơn sức một cá nhân.' },
        { title: 'Công việc thầm lặng của lãnh đạo', text: 'Fable nghĩ lãnh đạo là hàng nghìn hành động nhỏ: kiểm tra hệ thống, đảm bảo mọi người biết bước tiếp theo và giữ bình tĩnh để người khác làm tốt nhất. Không phải anh hùng nào cũng đứng ở tiền tuyến.' }
      ],
      question: 'Sự trợ giúp nào sẽ khiến ngày của Perlica dễ dàng hơn?',
      choices: [
        { label: 'Thêm một người đồng đội đáng tin', response: '“Thực tế và tử tế,” Fable nói. “Một người đồng đội đáng tin đôi khi quý hơn cả bài diễn văn hùng hồn.”' },
        { label: 'Một giờ yên tĩnh không còi báo động', response: '“Mình nghĩ cô ấy xứng đáng. Ngay cả người ngăn nắp nhất cũng cần một tách trà bình yên.”' }
      ]
    },
    'genshin-furina': {
      subtitle: 'Nghệ sĩ tìm thấy ý nghĩa trong câu chuyện phía sau sân khấu',
      chapters: [
        { title: 'Cuộc sống dưới ánh đèn', text: 'Ở Fontaine, Furina gắn liền với sân khấu và nghệ thuật trình diễn. Cô hiểu một cử chỉ, khoảng dừng hay màn xuất hiện đúng lúc có thể giữ ánh mắt của cả khán phòng.' },
        { title: 'Khi màn nhung khép lại', text: 'Fable tự hỏi điều gì xảy ra sau tràng pháo tay. Một nghệ sĩ vẫn là một con người khi ánh đèn tắt, và cảm xúc ẩn sau vai diễn công chúng có thể phức tạp hơn cảnh tượng mà mọi người nhớ đến.' },
        { title: 'Chọn điều để tin', text: 'Câu chuyện của Furina để lại cho Fable một suy nghĩ: dù cuộc sống khó đoán, con người vẫn có thể chọn điều đáng để tin tưởng. Sân khấu có thể kết thúc, nhưng lòng can đảm mở chương mới thuộc về chính người nghệ sĩ.' }
      ],
      question: 'Mỗi nghệ sĩ nên có điều gì sau khi sân khấu khép màn?',
      choices: [
        { label: 'Một nơi yên tĩnh để nghỉ ngơi', response: '“Đúng vậy,” Fable nói. “Ngay cả ánh đèn rực rỡ nhất cũng nên nhường chỗ cho một buổi tối bình yên.”' },
        { label: 'Một người bạn nhìn thấy con người thật', response: '“Một câu trả lời thật đẹp. Đôi khi khán giả tốt nhất chỉ là một người chịu lắng nghe mà không phán xét.”' }
      ]
    },
    'hsr-himeko': {
      subtitle: 'Nhà khoa học sửa chữa đoàn tàu mắc kẹt rồi chọn đi về phía những vì sao',
      chapters: [
        { title: 'Con tàu chờ được trở về', text: 'Khi còn trẻ, Himeko bắt gặp Astral Express bị mắc kẹt tại quê hương mình. Nhiều người có thể nhìn thấy một cỗ máy bất khả thi rồi bỏ đi, nhưng Himeko lại thấy một thử thách đáng để tìm hiểu.' },
        { title: 'Những năm tháng sửa chữa', text: 'Sự tò mò và nhiều năm nỗ lực đã giúp cô đưa con tàu hoạt động trở lại. Nhưng sửa xong Express chưa phải kết thúc: đó là khởi đầu của hành trình cần những người bạn đồng hành dám hướng mắt về bầu trời xa lạ.' },
        { title: 'Một chỗ ngồi dành cho lữ khách khác', text: 'Fable thích nhất điều này: Himeko không giữ con tàu như chiến thắng riêng. Cô biến nó thành mái nhà cho một đội ngũ và lời mời khám phá; đôi khi điều tuyệt nhất ta xây dựng là nơi để người khác bắt đầu.' }
      ],
      question: 'Ai xứng đáng có chỗ ngồi tiếp theo trên Astral Express?',
      choices: [
        { label: 'Người đang có một câu hỏi', response: '“Tất nhiên rồi,” Fable đáp. “Sự tò mò là tấm vé tuyệt vời cho một hành trình dài.”' },
        { label: 'Người cần một khởi đầu mới', response: '“Thật hào phóng. Một chuyến đi có thể trở thành mái nhà cho người vẫn đang tìm đường.”' }
      ]
    },
    'wuwa-shorekeeper': {
      subtitle: 'Người hộ vệ học ngôn ngữ của sự gắn kết và cảm xúc',
      chapters: [
        { title: 'Danh hiệu gắn với trách nhiệm', text: 'Shorekeeper được biết đến là người bảo hộ Black Shores. Một danh hiệu như vậy có thể trở thành toàn bộ bản sắc: mục đích phải hoàn thành, nơi cần bảo vệ và lời hứa định hình từng ngày.' },
        { title: 'Nhiều hơn một chức năng', text: 'Câu chuyện của cô còn hướng đến điều khó đo lường hơn. Qua cuộc gặp gỡ một người khác, cô dần hiểu mong muốn, sự gắn kết và cảm xúc; đó không phải nhiệm vụ để hoàn thành mà là trải nghiệm khiến trách nhiệm có ý nghĩa nhân văn.' },
        { title: 'Ý nghĩa của việc ở lại', text: 'Fable nhẹ nhàng khép sách. Bảo vệ một nơi chốn rất quan trọng, nhưng những mối liên kết khiến nơi ấy đáng được bảo vệ cũng vậy. Đôi khi người hộ vệ nhận ra cảm giác thuộc về không phải mệnh lệnh; nó lớn lên từ việc được thấu hiểu và tự nguyện quan tâm.' }
      ],
      question: 'Điều gì khiến một nơi đáng được bảo vệ?',
      choices: [
        { label: 'Những người gọi nơi đó là nhà', response: '“Đúng vậy,” Fable nói. “Một nơi trở nên quý giá nhờ những cuộc đời hiện diện ở đó.”' },
        { label: 'Những ký ức được tạo nên ở đó', response: '“Và ký ức cho mọi người lý do để quay lại. Hai câu trả lời ấy thuộc về nhau.”' }
      ]
    },
    'wuwa-changli': {
      subtitle: 'Nhà chiến lược xem mỗi nước đi là một phần của kế hoạch lớn hơn',
      chapters: [
        { title: 'Trí tuệ được rèn luyện cho đường dài', text: 'Changli từng là Tổng thư ký Central Secretariat và sau đó trở thành cố vấn của Magistrate Jinzhou. Công việc đòi hỏi cô hiểu con người, thời điểm và những hệ quả có thể theo sau một quyết định.' },
        { title: 'Sự kiên nhẫn của nhà chiến lược', text: 'Tham vọng của cô rất bền bỉ, và cô nổi tiếng vì tính toán từng nước đi trong cuộc chạy đua với thời gian. Một chiến lược gia giỏi phải nhìn xa hơn chiến thắng dễ dàng và cân nhắc ngày mai sẽ đòi hỏi điều gì.' },
        { title: 'Trí tuệ vượt ra ngoài dự đoán', text: 'Fable nghĩ lập kế hoạch rất hữu ích, nhưng không thể thay thế khả năng phán đoán. Bản đồ cho thấy những con đường có thể đi, chứ không thể quyết định điều gì đáng làm; kế hoạch sáng suốt luôn chừa chỗ cho con người, bất ngờ và lòng trắc ẩn.' }
      ],
      question: 'Một nhà chiến lược khôn ngoan không bao giờ được quên điều gì?',
      choices: [
        { label: 'Con người không phải quân cờ', response: '“Một quy tắc rất quan trọng,” Fable đáp. “Kế hoạch tốt phải nhớ đến những cuộc đời nằm bên trong nó.”' },
        { label: 'Mọi kế hoạch đều cần chỗ để thay đổi', response: '“Chính xác. Thế giới hiếm khi đi theo một sơ đồ hoàn hảo, dù nó đẹp đến đâu.”' }
      ]
    },
    'genshin-yae-miko': {
      subtitle: 'Vu nữ kiêm biên tập viên thích gặp gỡ những con người thú vị',
      chapters: [
        { title: 'Người trông coi Đại Narukami Shrine', text: 'Yae Miko là Guuji của Đại Narukami Shrine tại Inazuma. Vẻ duyên dáng có thể khiến cô trông dễ đoán, nhưng cô thông minh, tinh ý và hiếm khi nói hết những gì mình đang nghĩ.' },
        { title: 'Những câu chuyện cũng là một ngôi đền', text: 'Miko còn quản lý Yae Publishing House. Cô thích tiểu thuyết khác thường và những người không chịu trở nên nhàm chán; với cô, một câu chuyện hay là cơ hội quan sát cách con người suy nghĩ, che giấu, gây bất ngờ và thay đổi.' },
        { title: 'Cáo con thích một tình tiết hay', text: 'Fable mỉm cười. Có người sưu tầm tiền xu, người sưu tầm vỏ sò, còn Miko sưu tầm những phản ứng thú vị. Sự tò mò cũng có thể tinh nghịch, và người thông minh vẫn có thể vui vì một câu chuyện ngốc nghếch.' }
      ],
      question: 'Fable nên gửi cuốn sách nào cho Yae Miko?',
      choices: [
        { label: 'Một bí ẩn có cú ngoặt thông minh', response: '“Có lẽ cô ấy sẽ đoán ra thủ phạm từ sớm,” Fable nói, “nhưng vẫn đọc tiếp để xem tác giả có làm cô bất ngờ không.”' },
        { label: 'Một chuyện tình lãng mạn thật ngớ ngẩn', response: 'Fable cười tinh quái: “Một lựa chọn nguy hiểm. Có khi cô ấy còn thích drama hơn cả nhân vật.”' }
      ]
    },
    'zzz-lycaon': {
      subtitle: 'Quý ông chuẩn mực với lòng trung thành mạnh mẽ như bản năng',
      chapters: [
        { title: 'Ấn tượng đầu tiên hoàn hảo', text: 'Von Lycaon là người hầu cận đáng tin cậy của Victoria Housekeeping. Anh lý trí, khôn ngoan và lịch thiệp, gần như không chịu nổi vết bẩn hay sự bừa bộn; ngay cả việc khó khăn cũng được anh xử lý cẩn thận.' },
        { title: 'Hơn cả phép lịch sự', text: 'Ẩn dưới phong thái chỉn chu là một chiến binh tài giỏi và con người có bản năng mạnh mẽ. Anh không trao lòng trung thành một cách tùy tiện, nhưng khi đã chọn đi theo ai, anh sẽ tận tâm với lựa chọn đó.' },
        { title: 'Lời hứa sau bộ đồng phục', text: 'Fable nghĩ câu chuyện của Lycaon nhắc ta rằng lòng tốt và sức mạnh không cần phải ồn ào. Đôi khi sự đáng tin cậy thể hiện ở việc đến đúng giờ, nhớ điều quan trọng với người khác và ở lại khi công việc trở nên khó khăn.' }
      ],
      question: 'Món quà cảm ơn nào hợp nhất với Lycaon?',
      choices: [
        { label: 'Một bộ ấm trà được lau chùi cẩn thận', response: '“Hoàn hảo,” Fable nói. “Có khi anh ấy còn kiểm tra từng chiếc tách trước khi nhận.”' },
        { label: 'Một ngày không ai cần anh giúp đỡ', response: '“Đó có lẽ mới là món quà hiếm hơn. Ngay cả người luôn đáng tin cũng xứng đáng được đặt khay xuống.”' }
      ]
    },
    'wuwa-jinhsi': {
      subtitle: 'Vị Magistrate biến hy vọng thành trách nhiệm',
      chapters: [
        { title: 'Magistrate của Jinzhou', text: 'Jinhsi giữ chức Magistrate của Jinzhou. Vai trò công khai đặt cô gần với hy vọng và nỗi lo của người dân; danh hiệu nghe có vẻ lớn lao, nhưng ý nghĩa hằng ngày nằm trong những quyết định dành cho một cộng đồng đang sống.' },
        { title: 'Ánh sáng cho thành phố', text: 'Phần giới thiệu chính thức mô tả cô như người dệt ánh sáng bầu trời thành những tia hy vọng cho mọi người. Fable nghĩ điều đó không có nghĩa hứa rằng ngày mai sẽ dễ dàng, mà là giúp mọi người tin ngày mai vẫn đáng để cố gắng.' },
        { title: 'Hy vọng cần có đôi tay', text: 'Một thành phố không thể sống chỉ bằng lời hay ý đẹp. Hy vọng trở thành hiện thực khi ai đó lắng nghe, đưa ra lựa chọn khó khăn và tiếp tục tìm đường tiến lên; đó là điều người kể chuyện muốn ghi nhớ trong câu chuyện của Jinhsi.' }
      ],
      question: 'Một nhà lãnh đạo nên làm gì khi tương lai bất định?',
      choices: [
        { label: 'Cho mọi người một lý do để hy vọng', response: '“Đúng vậy,” Fable đáp. “Hy vọng không thay thế hành động, nhưng có thể giúp mọi người bắt đầu.”' },
        { label: 'Lắng nghe trước khi đưa ra lời hứa', response: '“Một câu trả lời sáng suốt. Lời hứa có ý nghĩa hơn khi nó bắt đầu bằng sự thấu hiểu.”' }
      ]
    }
  },
  ja: {
    'genshin-zhongli': {
      subtitle: '世界のことは覚えているのに、財布のことは忘れてしまう紳士',
      chapters: [
        { title: '古い眼差しを持つ相談役', text: '璃月には、どんな図書館の棚よりも広い知識を持つ相談役がいる。風習や儀式、古い石刻の意味まで落ち着いて説明できるのは、歴史には耳を傾ける価値があると考えているからだ。' },
        { title: '現代の小さな困りごと', text: '博識な紳士にも、ごく普通の弱点がある。好きな食事や美しい品を楽しんでも、支払いの準備を忘れてしまうことがあるのだ。古い契約を覚えるほうが、財布を持ってくることより簡単なのかもしれない。' },
        { title: '石が残すもの', text: '鍾離は、都市は建物だけでできているのではないと教えてくれる。約束や習慣、人々が受け継ぐ記憶も街を形づくり、時代が変わっても約束の意味は残り続ける。' }
      ],
      question: 'この古風な相談役に何を尋ねたい？',
      choices: [
        { label: '昔の思い出について尋ねる', response: 'フェーブルは微笑む。「それなら、急がずに聞いてあげて。重い記憶もあるから、優しい聞き手は答えを急かさないんだ。」' },
        { label: 'おいしい食事について尋ねる', response: 'フェーブルはくすりと笑う。「実に現実的な質問だね。今度こそ誰かが支払いを覚えているといいけれど。」' }
      ]
    },
    'genshin-nahida': {
      subtitle: '夢を通じて初めて世界を知った小さな神',
      chapters: [
        { title: '窓の向こうにある世界', text: '世界について無数の疑問があるのに、街を歩くことができないと想像してみて。ナヒーダは長い間、スラサタンナ聖処に隔離され、夢や知識、遠くにいる人々の暮らしを通して世界を知った。' },
        { title: '耳を傾けて学ぶ', text: '夢は場所を見せてくれるけれど、誰かの何気ない一日を聞けば、その人にとって何が大切なのかがわかる。好奇心は、ナヒーダと理解したい人々をつなぐ橋になった。' },
        { title: '小さな問いかけ', text: 'ナヒーダの物語は、知恵とは壮大な答えを知ることだけではないと教えてくれる。優しい質問と、根気強く聞く人、そして他者から学ぶ勇気から始まることもある。' }
      ],
      question: '語り手はナヒーダの物語からどんな教訓を残すべき？',
      choices: [
        { label: '好奇心を忘れない', response: 'フェーブルはうなずく。「好奇心は、力だけでは開けられない扉を開くんだ。」' },
        { label: '注意深く耳を傾ける', response: '「素晴らしい選択だね。人は安心して話せる場所があると、本当に大切なことを教えてくれる。」' }
      ]
    },
    'hsr-march-7th': {
      subtitle: '失われた過去を、旅に出る理由へ変えた少女',
      chapters: [
        { title: '氷の中での目覚め', text: '星穹列車の仲間たちは、永遠の氷の中を漂う少女を見つけた。目覚めた彼女には以前の記憶がなく、救助された日付から新しい名前「三月なのか」を選んだ。' },
        { title: '明日を写すカメラ', text: '過去を失えば、毎日が喪失を思い出させるかもしれない。それでも三月は写真を撮り、旅の瞬間を集め始めた。自分のルーツを探すためだけでなく、今の旅そのものを残すためでもある。' },
        { title: '自分で選んだ名前', text: '三月の物語は、思い出せないことだけではない。共に旅する仲間と、自分で選び続ける未来の話でもある。前の章がなくても、新しい始まりは本物になれる。' }
      ],
      question: '三月は次のアルバムに何を残すべき？',
      choices: [
        { label: 'おどけた集合写真', response: 'フェーブルはうなずく。「くだらない写真ほど、友達が長く大切にすることがあるんだ。」' },
        { label: '列車から眺める静かな景色', response: '「美しい選択だね。窓のそばにいる人たちのおかげで、場所が家になることもある。」' }
      ]
    },
    'hsr-dan-heng': {
      subtitle: '過去だけが人のすべてではないと学ぶ旅人',
      chapters: [
        { title: '静かな記録係', text: 'ナナシビトの中には、長い説明より記録や観察を好む寡黙な青年がいる。丹恒は星穹列車と旅を続け、初対面の人には見えない責任も背負っている。' },
        { title: '名前と受け継いだもの', text: '彼の物語は、前世とその遺産によって複雑になっていく。力や歴史、他人の期待は、本人が語る前からその人を定義しようとすることがある。' },
        { title: '次のページを選ぶ', text: '過去が影を落としたなら、未来もその中に立ち続けなければならないのだろうか。過去を認めながらも、その先の選択を手放さずにいることはできる。' }
      ],
      question: '複雑な過去を持つ人を、最も公平に見る方法は？',
      choices: [
        { label: '今の選択で判断する', response: 'フェーブルは言う。「人には最初のページを越えて、自分の物語を書き続ける余地があるべきだね。」' },
        { label: '物語の全体を聞く', response: '「そうだね。事情は責任を消さないけれど、その人が何を抱えているかを理解する助けになる。」' }
      ]
    },
    'zzz-anby': {
      subtitle: 'あまり過去を語らない、静かな映画好き',
      chapters: [
        { title: '騒がしい街の穏やかな顔', text: '新エリー都は騒音や危険、暮らしを守ろうとする人々であふれている。アンビーは落ち着きと規律を保って街を歩くが、昔のことをほとんど話さないため、謎が残る。' },
        { title: '邪兎屋という居場所', text: 'ニコに誘われ、アンビーは邪兎屋の一員になった。お金に困り、騒動に巻き込まれることも多いが、そこは彼女が居場所を感じられる仲間たちだ。映画好きの彼女は、映画の理屈を日常の指針のように扱うこともある。' },
        { title: '静かな信頼', text: '席を取っておくこと、食事を分けること、誰かを恥ずかしがらせずに冗談を説明すること。チームが家のように感じられるのは、そんな小さな行動のおかげだ。大切な絆に大げさな言葉は必要ない。' }
      ],
      question: 'アンビーにどんな映画を勧める？',
      choices: [
        { label: 'くだらないコメディ', response: 'フェーブルは笑う。「彼女は冗談まで戦術のように分析するかもしれない。それもまた面白いね。」' },
        { label: '温かな友情の物語', response: '「いい選択だね。結末よりも、静かな場面を長く覚えているかもしれない。」' }
      ]
    },
    'zzz-nicole': {
      subtitle: '巧みな仲介人。その最大の敵は予算かもしれない',
      chapters: [
        { title: '計画を持つリーダー', text: 'ニコールはホロウに関わる依頼を請け負う邪兎屋を率いている。交渉し、即興で動き、まっすぐな道がないときも困難を切り抜ける方法を見つける。' },
        { title: 'お金の問題', text: '彼女の賢い計画でも解決しきれないことがある。それは事務所の財政だ。ニコールはお金が好きだが、管理は別の話。借金や出費は、邪兎屋をいつも問題の近くに置いてしまう。' },
        { title: 'チームにはもっと価値がある', text: 'フェーブルは、ニコールの一番の才能は値段交渉ではなく、奇妙な仕事をもう一つ乗り越えるまで仲間をつなぎ留めることだと思う。完璧な計画が失敗しても、互いを信じるチームなら帰り道を見つけられる。' }
      ],
      question: '思いがけない報酬を邪兎屋はどう使うべき？',
      choices: [
        { label: '大部分を貯金する', response: 'フェーブルは言う。「賢明だね。ニコールは退屈な冒険だと言うかもしれないけれど。」' },
        { label: 'みんなにごちそうする', response: '「太っ腹な考えだね。ただ、明日の家賃のために一枚は残しておこう。」' }
      ]
    },
    'wuwa-jiyan': {
      subtitle: '人を癒やす道から、守るために武器を取った人物',
      chapters: [
        { title: '制服を着る前の道', text: '忌炎は医術に携わる家に生まれた。人を助けるための気配りや仕事が、世界に別の選択を迫られるまで彼の進む道を形づくっていた。' },
        { title: '夜帰軍', text: '残像の脅威が迫ると、忌炎は用意されていた役割を離れ兵士となった。彼は今州の夜帰軍を率いるまでになり、頼る人々を守る決意と重責を背負っている。' },
        { title: '守る者の心', text: 'フェーブルは戦いを美化せずにページを閉じる。守る者を定義するのは力だけではなく、何を守ろうとしているかだ。武器を持つ手にも、癒やし手としての心は残り得る。' }
      ],
      question: '困難な日に、指揮官が覚えておくべきことは？',
      choices: [
        { label: '命令の向こうにいる人々', response: '「その通りだね」とフェーブルは言う。「計画は賢く見せるためではなく、誰かを守るためにあるんだ。」' },
        { label: '始めた理由', response: '「よい羅針盤だね。最初の理由を思い出せば、疲れた人も次の一歩を選びやすくなる。」' }
      ]
    },
    'endfield-perlica': {
      subtitle: '困難な作戦を支える、落ち着いた声',
      chapters: [
        { title: '中心に立つ監督者', text: 'ペリカはエンドフィールド工業の監督者であり、スポークスパーソンでもある。命令を出すだけでなく、テクノプロトコルの開発と応用、そしてディジアンの運用も見守っている。' },
        { title: '計画が危機に出会うとき', text: '予想外の危機が訪れるたび、仕事は難しくなる。ペリカは基地や前哨地を行き来し、周囲の人々が大きな問題に向き合う中で、作戦が崩れないよう判断を重ねる。' },
        { title: 'リーダーシップの静かな仕事', text: 'リーダーシップとは、小さな行動の積み重ねなのかもしれない。仕組みが動いているか確かめ、次に何をすべきか伝え、周囲が力を発揮できるよう落ち着きを保つ。すべての英雄が最前線に立つわけではない。' }
      ],
      question: 'ペリカの一日を楽にする助けはどれ？',
      choices: [
        { label: '信頼できる仲間の手', response: 'フェーブルは言う。「実用的で優しいね。頼れる仲間は、立派な演説より価値があることもある。」' },
        { label: '警報の鳴らない静かな一時間', response: '「彼女にはその時間が必要だと思う。整理上手な人にも、穏やかなお茶の時間は必要だから。」' }
      ]
    },
    'genshin-furina': {
      subtitle: '舞台の向こう側に物語の意味を見つける演者',
      chapters: [
        { title: 'スポットライトの下の人生', text: 'フォンテーヌでフリーナは舞台と演技の芸術に深く結びついている。身振りや沈黙、絶妙な登場のタイミングが、観客全員の視線を集めることを知っている。' },
        { title: '幕が下りたあと', text: '拍手が消えたあと、何が残るのだろう。照明が消えても演者は一人の人間であり、公の役割の裏に隠れた感情は、皆が覚えている場面よりずっと複雑かもしれない。' },
        { title: '信じるものを選ぶ', text: '人生が予測できなくても、人は信じる価値のあるものを選べる。舞台は終わっても、次の章を始める勇気は観客ではなく本人のものだ。' }
      ],
      question: '幕が下りたあと、すべての演者に必要なものは？',
      choices: [
        { label: '静かに休める場所', response: 'フェーブルは言う。「そうだね。どんなに眩しいスポットライトも、穏やかな夜の場所を残しておくべきだ。」' },
        { label: '本当の自分を見てくれる友達', response: '「素敵な答えだね。最高の観客は、判断せずに耳を傾けてくれるたった一人かもしれない。」' }
      ]
    },
    'hsr-himeko': {
      subtitle: '立ち往生した列車を修理し、星々を選んだ科学者',
      chapters: [
        { title: '帰る場所を待つ列車', text: '若い頃、姫子は故郷の世界で立ち往生した星穹列車を見つけた。多くの人なら不可能な機械を見て立ち去ったかもしれないが、姫子は理解する価値のある挑戦だと考えた。' },
        { title: '長い修理の年月', text: '好奇心と努力を重ね、姫子は列車を再び動かした。しかし修理は物語の終わりではない。未知の空へ目を向ける仲間と共に出発する旅の始まりだった。' },
        { title: '次の旅人のための席', text: 'フェーブルが最も好きなのは、姫子が列車を自分だけの勝利にしなかったことだ。仲間たちの家にし、探検への招待に変えた。時には、最高の建物とは誰かが始められる場所なのだ。' }
      ],
      question: '星穹列車の次の席には誰がふさわしい？',
      choices: [
        { label: '疑問を抱いている人', response: 'フェーブルは答える。「もちろん。好奇心は長い旅にぴったりの切符だよ。」' },
        { label: '新しい始まりを必要とする人', response: '「寛大な考えだね。旅は、道を探している人の家にもなれる。」' }
      ]
    },
    'wuwa-shorekeeper': {
      subtitle: '絆と感情の言葉を学ぶ守護者',
      chapters: [
        { title: '務めを表す称号', text: 'ショアキーパーはブラックショアの守護者として知られている。その称号は、果たすべき目的、守る場所、日々を形づくる約束そのものになり得る。' },
        { title: '役割だけではない存在', text: '彼女の物語は、簡単に測れないものへも向かっていく。別の誰かと出会うことで、願いや絆、感情を理解し始める。それらは達成する仕事ではなく、務めに人間らしい意味を与える経験だ。' },
        { title: 'そこにいることの意味', text: '場所を守ることは大切だが、それを守る価値のあるものにするつながりも大切だ。帰属意識は命令ではない。誰かに理解され、自ら大切にしようと選ぶことで育っていく。' }
      ],
      question: '場所を守る価値があるのはなぜ？',
      choices: [
        { label: 'そこを故郷と呼ぶ人がいるから', response: 'フェーブルは言う。「そうだね。場所は、そこで生きる人々によって大切になるんだ。」' },
        { label: 'そこで作られた思い出があるから', response: '「思い出が人々に戻る理由を与えてくれる。二つの答えは一緒にあるんだよ。」' }
      ]
    },
    'wuwa-changli': {
      subtitle: '一手一手を大きな計画の一部として考える戦略家',
      chapters: [
        { title: '長い戦いに備えた知性', text: '長離は中央秘書局の秘書長を務め、のちに今州の令尹の参謀となった。人々やタイミング、一つの決断の先に起こる結果を理解することが仕事に求められる。' },
        { title: '戦略家の忍耐', text: '彼女の野心は揺るがず、時間との競争の中で一手ずつ計算することで知られる。優れた戦略家は簡単な勝利だけを見ず、明日何が必要になるかを考えなければならない。' },
        { title: '予測を超える知恵', text: '計画は役に立つが、判断を置き換えるものではない。地図は道を示せても、何をする価値があるかまでは決められない。賢い計画には、人や驚き、思いやりのための余地がある。' }
      ],
      question: '賢い戦略家が決して忘れてはならないことは？',
      choices: [
        { label: '人は盤上の駒ではない', response: 'フェーブルは答える。「とても大切な決まりだね。計画は、その中にいる人々の人生を忘れてはいけない。」' },
        { label: 'どんな計画にも変更の余地がいる', response: '「その通り。どんなに美しい図面でも、世界はきれいに従ってくれないからね。」' }
      ]
    },
    'genshin-yae-miko': {
      subtitle: '面白い人々を好む、巫女であり出版編集者',
      chapters: [
        { title: '鳴神大社の宮司', text: '八重神子は稲妻の鳴神大社で宮司を務めている。優雅な態度は人を安心させるが、彼女は賢く観察眼が鋭く、考えていることをすべて口にするわけではない。' },
        { title: '物語もまた一つの社', text: '神子は八重堂も取り仕切っている。風変わりな小説と退屈を嫌う人が好きで、良い物語は人の考え方や隠し事、驚き、変化を知る機会だと考えている。' },
        { title: '筋書きを楽しむ狐', text: 'フェーブルは微笑む。硬貨を集める人も貝殻を集める人もいるが、神子は面白い反応を集めている。好奇心は遊び心にもなり、賢い人もばかばかしい物語を楽しめる。' }
      ],
      question: 'フェーブルは八重神子にどんな本を送るべき？',
      choices: [
        { label: '巧妙なひねりのあるミステリー', response: 'フェーブルは言う。「きっと早く犯人を当ててしまうだろうね。それでも作者が驚かせられるか確かめるために読み続けるかも。」' },
        { label: 'とびきり愉快な恋愛小説', response: 'フェーブルはにやりと笑う。「危険な選択だね。登場人物よりドラマそのものを楽しむかもしれない。」' }
      ]
    },
    'zzz-lycaon': {
      subtitle: '鋭い本能と同じくらい強い忠誠心を持つ、几帳面な紳士',
      chapters: [
        { title: '完璧に整った第一印象', text: 'フォン・ライカンはヴィクトリア家政の信頼される従者だ。理性的で賢く優雅な彼は、汚れや乱雑さをほとんど許せない。難しい仕事にも、細部を大切にする姿勢で取り組む。' },
        { title: '礼儀正しさ以上のもの', text: '磨かれた所作の下には、優れた戦士と強い本能を持つ人間がいる。忠誠を軽々しく差し出すことはないが、一度誰かに従うと決めれば、その選択に真剣に向き合う。' },
        { title: '制服の向こうにある約束', text: '優しさと強さは大声で示す必要はない。時間を守り、相手にとって大切なことを覚え、仕事が難しくなってもそばにいる。そんな信頼こそが物語の教えだ。' }
      ],
      question: 'ライカンへのお礼に最適な贈り物は？',
      choices: [
        { label: '丁寧に磨かれたティーセット', response: 'フェーブルは言う。「申し分ないね。受け取る前にカップを一つずつ確認するかもしれない。」' },
        { label: '誰からも助けを求められない一日', response: '「そちらのほうが珍しい贈り物かもしれない。頼れる人にも、トレイを置く時間は必要だからね。」' }
      ]
    },
    'wuwa-jinhsi': {
      subtitle: '希望を責任へと変える今州の令尹',
      chapters: [
        { title: '今州の令尹', text: '今汐は今州の令尹を務めている。その役割は、彼女を人々の希望や不安の近くに置く。称号は壮大に聞こえるが、日々の意味は生きる共同体のために行う決断の中にある。' },
        { title: '街を照らす光', text: '公式紹介では、空の輝きを人々の希望の光へと織り上げる人物として描かれている。明日が必ず楽になると約束するのではなく、明日も努力する価値があると信じられるようにすることなのかもしれない。' },
        { title: '希望には手が必要', text: '美しい言葉だけで街は生きられない。誰かが耳を傾け、難しい選択をし、前へ進む道を探し続けるとき、希望は現実になる。それが語り手の覚えておきたい教訓だ。' }
      ],
      question: '未来が不確かなとき、リーダーは何をすべき？',
      choices: [
        { label: '人々に希望を持つ理由を与える', response: 'フェーブルは答える。「希望は行動の代わりではないけれど、人々が一歩を踏み出す助けになる。」' },
        { label: '約束する前に耳を傾ける', response: '「賢い答えだね。理解から始まる約束のほうが、ずっと意味を持つんだ。」' }
      ]
    }
  },
  'zh-CN': {
    'genshin-zhongli': {
      subtitle: '记得世间万物，却常常忘记带钱包的先生',
      chapters: [
        { title: '眼中藏着岁月的顾问', text: '璃月有一位顾问，学识仿佛远远超过任何图书馆的藏书。他能从容讲解习俗、仪式和古老石刻的含义，因为在他看来，历史始终值得倾听。' },
        { title: '一个很日常的小麻烦', text: '这位博学先生也有一个再普通不过的弱点：享受喜欢的美食或出游时，他不一定记得带钱。或许记住古老契约，比记得带上钱包还要容易。' },
        { title: '石头留下的东西', text: '钟离提醒我们，一座城市不只是由建筑组成。承诺、共同的习俗和人们愿意珍藏的记忆同样构成城市；时代会改变，但承诺的意义仍能留存。' }
      ],
      question: '你会向这位古典的顾问请教什么？',
      choices: [
        { label: '询问一段旧日回忆', response: '菲布尔微笑道：“那就耐心地问吧。有些回忆很沉重，善于倾听的人不会催促它们。”' },
        { label: '询问一顿美味佳肴', response: '菲布尔笑了：“这是个非常实际的问题。只希望这次有人记得带钱包结账。”' }
      ]
    },
    'genshin-nahida': {
      subtitle: '最初通过梦境认识世界的小小神明',
      chapters: [
        { title: '窗外的世界', text: '想象一下，你对世界有数不清的问题，却无法亲自走上街头。纳西妲曾长期被隔离在净善宫，她通过梦境、知识以及远方人们的生活来认识世界。' },
        { title: '从倾听中学习', text: '梦境可以展示一个地方，但听一个人讲述平凡的一天，才能知道什么对他真正重要。好奇心成为纳西妲与她想要理解的人们之间的桥梁。' },
        { title: '小小的问题', text: '纳西妲的故事提醒菲布尔，智慧不只是知道宏大的答案。有时它始于一个温柔的问题、一位耐心的倾听者，以及向他人学习的勇气。' }
      ],
      question: '说书人应该从纳西妲的故事中留下什么教训？',
      choices: [
        { label: '保持好奇', response: '菲布尔点点头：“好奇心能打开仅凭力量无法推动的门。”' },
        { label: '认真倾听', response: '“这是很好的选择。给一个人足够的空间，他往往会告诉你自己最在意的事情。”' }
      ]
    },
    'hsr-march-7th': {
      subtitle: '把失去的过去变成探索理由的少女',
      chapters: [
        { title: '从冰中苏醒', text: '星穹列车的伙伴们发现了一位漂浮在永恒寒冰中的少女。她醒来后失去了此前人生的记忆，于是用获救的日期为自己取名：三月七。' },
        { title: '装满明天的相机', text: '失去过去，本可能让每一天都成为失落的提醒。但三月七开始收集瞬间、拍摄照片：有些照片或许能帮助她理解自己的来处，另一些则只是因为这段旅程值得被记住。' },
        { title: '由选择写下的名字', text: '三月七的故事不只关于她无法记起的事情，也关于同行的伙伴，以及她不断选择成为的那个人。即使前一章遗失了，一个新的开始仍然可以是真实的。' }
      ],
      question: '三月七下一本相册应该留下什么？',
      choices: [
        { label: '一张搞怪的合照', response: '菲布尔点头：“那些傻乎乎的照片，往往是朋友最珍惜的回忆。”' },
        { label: '列车窗外安静的风景', response: '“真美。有时，因为窗边坐着某些人，一个地方才会成为家。”' }
      ]
    },
    'hsr-dan-heng': {
      subtitle: '逐渐明白过去并不能定义一个人的旅人',
      chapters: [
        { title: '安静的档案管理员', text: '无名客中有一位寡言的青年，比起长篇解释，他更喜欢记录和观察。丹恒与星穹列车同行，也承担着初次见面的人未必看得见的责任。' },
        { title: '名字与传承', text: '他的故事因前世和随之而来的遗产而变得复杂。力量、历史和他人的期待，可能在一个人开口之前就试图替他定义一切。' },
        { title: '选择下一页', text: '菲布尔停下来思考：如果过去投下了阴影，未来就必须永远站在其中吗？一个人可以承认过去发生的事，同时仍保留选择下一步的权利。' }
      ],
      question: '评价一个有复杂过去的人，最公平的方式是什么？',
      choices: [
        { label: '看他现在做出的选择', response: '菲布尔说道：“每个人都应该有机会写下超越第一页的故事。”' },
        { label: '听完整个故事', response: '“没错。背景不会抹去责任，却能帮助我们理解一个人正在承受什么。”' }
      ]
    },
    'zzz-anby': {
      subtitle: '很少谈及过去、安静又喜欢电影的少女',
      chapters: [
        { title: '喧闹城市里的平静面容', text: '新艾利都充满噪声、危险和努力生活的人。安比以冷静和纪律穿行其中，却很少谈起从前，因此留下了许多未解的问题。' },
        { title: '狡兔屋里的归属感', text: '妮可将安比带进狡兔屋。这个团队时常缺钱、麻烦不断，也有些混乱，但却成了安比可以归属的地方。她热爱电影，有时甚至把电影中的逻辑当成日常生活的指南。' },
        { title: '安静的信任', text: '菲布尔认为，团队之所以像家，是因为有人为你留座、分享一顿饭，或在不让你难堪的情况下解释一个笑话。重要的羁绊不一定需要戏剧化的宣言。' }
      ],
      question: '你会给安比推荐哪种电影？',
      choices: [
        { label: '一部傻气的喜剧', response: '菲布尔笑道：“她也许会像分析战术一样分析每个笑点，那反而会更有趣。”' },
        { label: '温暖的友情故事', response: '“很好的选择。她或许会在结局之后，仍然记得那些安静的片段。”' }
      ]
    },
    'zzz-nicole': {
      subtitle: '精明的中间人，而最大的敌人也许是自己的预算',
      chapters: [
        { title: '总有计划的领队', text: '妮可领导着狡兔屋，这是一家承接空洞相关委托的杂务事务所。她懂得谈判、随机应变，也能在直路走不通时找到解决困难的方法。' },
        { title: '金钱带来的难题', text: '有件事并不总能被她的聪明计划解决：事务所的财务。妮可喜欢钱，但管理钱是另一回事。债务和开销让狡兔屋即使完成委托，也总在麻烦边缘。' },
        { title: '团队更有价值', text: '菲布尔猜想，妮可最好的本领并不是讨价还价，而是让大家在又一份古怪委托中继续团结。完美计划可能失败，但互相信任又不轻易放弃的团队仍能找到回家的路。' }
      ],
      question: '狡兔屋应该如何使用意外获得的报酬？',
      choices: [
        { label: '把大部分存起来', response: '菲布尔说道：“很理智。不过妮可可能会说这是一场无聊的冒险。”' },
        { label: '请全队吃一顿', response: '“很慷慨。只记得留下一枚硬币，给明天的房租。”' }
      ]
    },
    'wuwa-jiyan': {
      subtitle: '原本走在疗愈之路，却为保护他人拿起武器的人',
      chapters: [
        { title: '制服之前的道路', text: '忌炎出生于一个从事医术的家庭。照料他人和帮助人们的工作塑造了他的早期道路，直到世界要求他做出不同的选择。' },
        { title: '夜归军', text: '当残象的威胁逼近，忌炎离开原本为他准备的角色，成为一名士兵。他后来领导今州夜归军，肩负着保护那些依赖他的人们的决心与重担。' },
        { title: '守护者的心', text: '菲布尔合上书页，却不把战斗描绘成荣耀。守护者不只由力量定义，更由他们想要保护的事物定义。即使双手学会了握住武器，疗愈者的心仍然可以留存。' }
      ],
      question: '艰难的一天里，领导者应该记住什么？',
      choices: [
        { label: '命令背后的人们', response: '菲布尔说道：“正是如此。计划是为了保护某个人，而不只是看起来聪明。”' },
        { label: '自己最初出发的理由', response: '“那是很好的指南针。记住初心，能帮助疲惫的人选择下一步。”' }
      ]
    },
    'endfield-perlica': {
      subtitle: '让艰难行动保持秩序的沉稳声音',
      chapters: [
        { title: '行动核心的监督者', text: '佩丽卡是终末地工业的监督者与发言人。她的工作不只是下达命令，还包括监督科技协议的开发与应用，以及管理地劫。' },
        { title: '计划遇上危机时', text: '意外危机出现时，工作会变得更加困难。佩丽卡需要在基地与前哨之间奔走、做出决定，确保行动不会在周围的人面对巨大难题时崩溃。' },
        { title: '领导力的安静工作', text: '菲布尔想到，领导力是数千件小事：确认系统正常、让大家知道接下来该做什么，并保持冷静，让其他人发挥最好的一面。并非每位英雄都站在战场最前方。' }
      ],
      question: '什么帮助能让佩丽卡的一天轻松一些？',
      choices: [
        { label: '多一双可靠的援手', response: '菲布尔说道：“既实际又温柔。可靠的队友有时比宏大的演讲更有价值。”' },
        { label: '一小时没有警报的安静时间', response: '“我想她值得拥有。再有条理的人，也需要一杯安静的茶。”' }
      ]
    },
    'genshin-furina': {
      subtitle: '在舞台之外寻找故事意义的表演者',
      chapters: [
        { title: '聚光灯下的生活', text: '在枫丹，芙宁娜与舞台和表演艺术紧密相连。她懂得一个动作、一段停顿或恰到好处的登场，如何吸引整个观众席的目光。' },
        { title: '幕布落下之后', text: '菲布尔想知道掌声消失后会发生什么。灯光熄灭后，表演者仍然是一个人；公众角色背后的情感，可能比所有人记住的那一幕更加复杂。' },
        { title: '选择相信什么', text: '即使生活难以预测，人们仍然能选择值得相信的东西。舞台可以结束，但开启下一章的勇气属于表演者本人，而不是观众。' }
      ],
      question: '谢幕后，每位表演者都应该拥有什么？',
      choices: [
        { label: '一个安静休息的地方', response: '菲布尔说道：“是啊。再耀眼的聚光灯，也应该为平静的夜晚留出空间。”' },
        { label: '一个看见真实自己的朋友', response: '“很美的回答。最好的观众，有时只需要一个愿意倾听而不评判的人。”' }
      ]
    },
    'hsr-himeko': {
      subtitle: '修好一列受困的列车，然后选择驶向星辰的科学家',
      chapters: [
        { title: '等待回家的列车', text: '年轻时，姬子在自己的世界发现了受困的星穹列车。许多人或许会看到一台不可能修复的机器而离开，但她却看到了一个值得理解的挑战。' },
        { title: '漫长的修复', text: '多年的好奇与努力让列车重新启程。但修好列车不是故事的终点，而是一段新旅程的开端；这段旅程需要愿意仰望陌生星空的伙伴。' },
        { title: '为下一位旅人留座', text: '菲布尔最喜欢这一点：姬子没有把列车当成自己的私人胜利。她把它变成伙伴们的家和探索的邀请。有时，我们建造的最好事物，是让别人也能开始的地方。' }
      ],
      question: '谁值得成为星穹列车的下一位乘客？',
      choices: [
        { label: '心中带着疑问的人', response: '菲布尔答道：“当然。好奇心是长途旅程的一张好车票。”' },
        { label: '需要重新开始的人', response: '“很慷慨。旅程也可以成为仍在寻找方向之人的家。”' }
      ]
    },
    'wuwa-shorekeeper': {
      subtitle: '学习羁绊与情感语言的守护者',
      chapters: [
        { title: '象征职责的称号', text: '守岸人是黑海岸的守护者。这样的称号可能成为一个人的全部身份：要完成的使命、要保护的地方，以及塑造每一天的承诺。' },
        { title: '不只是一个职能', text: '她的故事也走向更难衡量的事物。通过与另一个人的相遇，她开始理解愿望、羁绊与情感。这些不是待完成的任务，而是让职责拥有人的意义的体验。' },
        { title: '留下来的意义', text: '保护一个地方很重要，让它值得被保护的联系也同样重要。归属感不是命令；它来自被理解，以及自己选择去关心。' }
      ],
      question: '是什么让一个地方值得守护？',
      choices: [
        { label: '把那里称作家的人们', response: '菲布尔说道：“是啊。一个地方因生活在其中的人而变得珍贵。”' },
        { label: '在那里创造的回忆', response: '“回忆让人们有理由回来。这两个答案本就相连。”' }
      ]
    },
    'wuwa-changli': {
      subtitle: '把每一步都视为更大计划一部分的谋略家',
      chapters: [
        { title: '为长远布局而磨砺的头脑', text: '长离曾任中枢秘书长，后来成为今州令尹的参事。她的工作要求她理解人心、时机，以及一个决定可能带来的后果。' },
        { title: '谋略家的耐心', text: '她的野心坚定，也以在与时间赛跑时计算每一步而闻名。优秀的谋略家不能只看眼前最容易的胜利，还要思考明天会提出什么要求。' },
        { title: '超越预测的智慧', text: '计划很有用，却无法取代判断。地图能展示可能的道路，却不能决定什么值得去做。明智的计划会为人、意外与同理心留有余地。' }
      ],
      question: '聪明的谋略家绝不能忘记什么？',
      choices: [
        { label: '人不是棋盘上的棋子', response: '菲布尔答道：“这是很重要的原则。计划不能忘记其中真实的人生。”' },
        { label: '每个计划都需要调整的空间', response: '“正是如此。无论图纸多么漂亮，世界很少会完全照着它运行。”' }
      ]
    },
    'genshin-yae-miko': {
      subtitle: '喜欢有趣之人的巫女与出版编辑',
      chapters: [
        { title: '鸣神大社的宫司', text: '八重神子是稻妻鸣神大社的宫司。她优雅的举止让人觉得容易看透，但她聪明而善于观察，也很少把心中所想全部说出来。' },
        { title: '故事也是另一座神社', text: '神子还管理八重堂。她喜欢特别的小说和拒绝无聊的人；在她看来，好故事不只是一连串事件，更能让人看见一个人如何思考、隐藏、制造惊喜并发生改变。' },
        { title: '喜欢精彩情节的狐狸', text: '菲布尔微微一笑。有人收集硬币，有人收集贝壳，而神子收集有趣的反应。好奇心也可以很顽皮，聪明的人同样会享受傻气的故事。' }
      ],
      question: '菲布尔应该送给八重神子哪本书？',
      choices: [
        { label: '有巧妙反转的悬疑故事', response: '菲布尔说道：“她可能很早就猜到真相，却还是会读下去，看看作者能不能让她惊讶。”' },
        { label: '荒诞有趣的爱情故事', response: '菲布尔笑道：“这是个危险的选择。她也许会比角色本人更享受其中的戏剧性。”' }
      ]
    },
    'zzz-lycaon': {
      subtitle: '举止精准、忠诚如本能般坚定的绅士',
      chapters: [
        { title: '无可挑剔的第一印象', text: '冯·莱卡恩是维多利亚家政值得信赖的侍者。他理性、睿智而优雅，几乎无法容忍污渍和混乱；面对困难工作时，他也相信细节值得认真对待。' },
        { title: '不止是礼仪', text: '整洁礼貌之下，是一位能力出众的战士和本能敏锐的人。他不会轻易交付忠诚，但一旦选择追随某人，就会认真坚持这份决定。' },
        { title: '制服背后的承诺', text: '菲布尔认为，善良与力量不必大声展示。准时赴约、记住他人在意的事，以及工作困难时依然留下，这些可靠的小事也能说明一切。' }
      ],
      question: '什么礼物最适合感谢莱卡恩？',
      choices: [
        { label: '一套擦拭得一尘不染的茶具', response: '菲布尔说道：“无可挑剔。也许他会在收下之前逐一检查每只杯子。”' },
        { label: '一天之内没有人需要他帮忙', response: '“这也许才是更稀有的礼物。再可靠的人，也值得放下托盘休息一会儿。”' }
      ]
    },
    'wuwa-jinhsi': {
      subtitle: '将希望化为责任的今州令尹',
      chapters: [
        { title: '今州令尹', text: '今汐担任今州令尹。她的公开职责让她贴近居民的希望与担忧。头衔听起来很宏大，但它的日常意义体现在为一个真实社区所做的决定中。' },
        { title: '照亮城市的光', text: '官方介绍将她描绘为把天空的光辉编织成希望微光的人。菲布尔想，这不是承诺明天一定轻松，而是帮助人们相信明天依然值得努力。' },
        { title: '希望需要双手', text: '一座城市不能只靠美丽的话语生存。有人愿意倾听、做出艰难决定并不断寻找前进道路时，希望才会成为现实。这正是说书人想记住的部分。' }
      ],
      question: '未来不确定时，领导者应该怎么做？',
      choices: [
        { label: '给人们一个期待的理由', response: '菲布尔答道：“希望不能代替行动，却能帮助人们迈出第一步。”' },
        { label: '许诺之前先倾听', response: '“这是明智的答案。先理解他人，再许下的承诺才更有分量。”' }
      ]
    }
  },
  hi: {
    'genshin-zhongli': {
      subtitle: 'दुनिया की हर बात याद रखने वाले, पर अपना बटुआ भूल जाने वाले सज्जन',
      chapters: [
        { title: 'पुरानी नज़रों वाला सलाहकार', text: 'लियुए में एक ऐसा सलाहकार है जिसका ज्ञान किसी भी पुस्तकालय से कहीं आगे तक फैला हुआ लगता है। वह रीति-रिवाज़, समारोह और पत्थरों पर बनी पुरानी नक्काशी का अर्थ शांत मन से समझाता है, क्योंकि उसके लिए इतिहास सुनने योग्य है।' },
        { title: 'आज की एक छोटी परेशानी', text: 'इतने विद्वान सज्जन की भी एक साधारण कमज़ोरी है: कभी-कभी वह अपनी पसंद की चीज़ों का आनंद लेते समय भुगतान करना भूल जाते हैं। शायद पुराना करार याद रखना, बटुआ साथ लाने से आसान है।' },
        { title: 'पत्थरों में बची बातें', text: 'झोंगली याद दिलाते हैं कि शहर केवल इमारतों से नहीं बनता। वादे, साझा परंपराएँ और लोगों की सँभाली हुई यादें भी उसे बनाती हैं; समय बदल सकता है, पर वादे का अर्थ बना रह सकता है।' }
      ],
      question: 'आप इस पुराने ढंग के सलाहकार से क्या पूछेंगे?',
      choices: [
        { label: 'किसी पुरानी याद के बारे में पूछें', response: 'फेबल मुस्कराता है: “तो धैर्य से पूछना। कुछ यादें भारी होती हैं, और अच्छा श्रोता उन्हें जल्दी नहीं कराता।”' },
        { label: 'किसी स्वादिष्ट भोजन के बारे में पूछें', response: 'फेबल हँसता है: “बहुत व्यावहारिक सवाल है। बस इस बार कोई बिल चुकाने के लिए बटुआ लाना न भूले।”' }
      ]
    },
    'genshin-nahida': {
      subtitle: 'छोटी देवी जिसने सपनों के ज़रिए दुनिया को जानना शुरू किया',
      chapters: [
        { title: 'खिड़की के पार की दुनिया', text: 'सोचो कि तुम्हारे मन में दुनिया के बारे में हज़ार सवाल हों, लेकिन तुम गलियों में चल न सको। नाहिदा लंबे समय तक सुरस्थान के मंदिर में अलग-थलग रहीं और सपनों, ज्ञान तथा दूर के लोगों के जीवन से दुनिया को समझती रहीं।' },
        { title: 'सुनकर सीखना', text: 'सपना कोई जगह दिखा सकता है, लेकिन किसी की साधारण दिनचर्या सुनने से पता चलता है कि उसके लिए क्या मायने रखता है। जिज्ञासा नाहिदा और उन लोगों के बीच पुल बन गई जिन्हें वह समझना चाहती थीं।' },
        { title: 'छोटे-छोटे सवाल', text: 'नाहिदा की कहानी याद दिलाती है कि बुद्धिमत्ता केवल बड़े उत्तर जानने में नहीं है। कभी-कभी इसकी शुरुआत एक कोमल सवाल, धैर्य से सुनने वाले व्यक्ति और दूसरों से सीखने के साहस से होती है।' }
      ],
      question: 'कहानीकार को नाहिदा की कहानी से कौन-सी सीख रखनी चाहिए?',
      choices: [
        { label: 'जिज्ञासु बने रहना', response: 'फेबल सिर हिलाता है: “जिज्ञासा ऐसे दरवाज़े खोल सकती है जिन्हें केवल ताकत नहीं खोल सकती।”' },
        { label: 'ध्यान से सुनना', response: '“बहुत अच्छा चुनाव। जब किसी को खुलकर बोलने की जगह मिलती है, तो वह अक्सर अपनी सबसे अहम बात बता देता है।”' }
      ]
    },
    'hsr-march-7th': {
      subtitle: 'जिस लड़की ने खोए अतीत को खोज की वजह बना लिया',
      chapters: [
        { title: 'बर्फ़ में जागना', text: 'एस्ट्रल एक्सप्रेस के साथियों ने एक लड़की को अनंत बर्फ़ में बहते हुए पाया। जागने पर उसे अपने पुराने जीवन की यादें नहीं थीं, इसलिए उसने बचाए जाने की तारीख से अपना नया नाम चुना: मार्च 7।' },
        { title: 'कल से भरा कैमरा', text: 'खोया हुआ अतीत हर नए दिन को दुख की याद बना सकता था। लेकिन मार्च ने तस्वीरों में पल इकट्ठा करने शुरू किए—कुछ तस्वीरें उसकी जड़ों को समझने में मदद कर सकती थीं, और कुछ बस इसलिए थीं क्योंकि यह यात्रा याद रखने योग्य थी।' },
        { title: 'चुनकर बनाया गया नाम', text: 'मार्च की कहानी सिर्फ़ उन बातों की नहीं जिन्हें वह याद नहीं कर सकती। यह उन साथियों और उस इंसान की भी कहानी है जिसे वह हर दिन बनना चुनती है। पिछला अध्याय खो गया हो, तब भी नई शुरुआत सच्ची हो सकती है।' }
      ],
      question: 'मार्च को अगले फोटो एल्बम में क्या रखना चाहिए?',
      choices: [
        { label: 'एक मज़ेदार समूह फ़ोटो', response: 'फेबल सिर हिलाता है: “अजीब-सी तस्वीरें अक्सर वही होती हैं जिन्हें दोस्त सबसे लंबे समय तक सँभालते हैं।”' },
        { label: 'ट्रेन से दिखता शांत नज़ारा', response: '“सुंदर चुनाव। कभी-कभी खिड़की के पास बैठे लोगों की वजह से कोई जगह घर बन जाती है।”' }
      ]
    },
    'hsr-dan-heng': {
      subtitle: 'वह यात्री जो सीखता है कि अतीत किसी व्यक्ति का पूरा परिचय नहीं',
      chapters: [
        { title: 'शांत अभिलेखपाल', text: 'नामहीनों में एक संकोची युवक है जिसे लंबी बातें करने से अधिक रिकॉर्ड और निरीक्षण पसंद हैं। दान हेंग एस्ट्रल एक्सप्रेस के साथ यात्रा करते हैं और ऐसी ज़िम्मेदारियाँ उठाते हैं जो नए परिचितों को दिखाई नहीं देतीं।' },
        { title: 'नाम और विरासत', text: 'उनका जीवन पहले जन्म और उससे जुड़ी विरासत के कारण जटिल हो जाता है। शक्ति, इतिहास और दूसरों की उम्मीदें किसी व्यक्ति को उसकी बात सुनने से पहले ही परिभाषित करने की कोशिश कर सकती हैं।' },
        { title: 'अगला पन्ना चुनना', text: 'फेबल सोचता है: अगर अतीत छाया छोड़ जाए, तो क्या भविष्य को हमेशा उसी में खड़ा रहना होगा? हम बीती बातों को स्वीकार कर सकते हैं, फिर भी आगे का रास्ता चुनने का अधिकार अपने पास रख सकते हैं।' }
      ],
      question: 'जटिल अतीत वाले व्यक्ति को परखने का सबसे न्यायपूर्ण तरीका क्या है?',
      choices: [
        { label: 'आज के उसके फैसलों से', response: 'फेबल कहता है: “हर व्यक्ति को पहले पन्ने से आगे अपनी कहानी लिखने का अवसर मिलना चाहिए।”' },
        { label: 'पूरी कहानी सुनकर', response: '“हाँ। परिस्थितियाँ ज़िम्मेदारी मिटाती नहीं, लेकिन यह समझने में मदद करती हैं कि कोई क्या सह रहा है।”' }
      ]
    },
    'zzz-anby': {
      subtitle: 'शांत स्वभाव की फ़िल्म प्रेमी, जो अपने अतीत की बात कम करती है',
      chapters: [
        { title: 'शोर भरे शहर में शांत चेहरा', text: 'न्यू एरिडू शोर, ख़तरे और रोज़ी कमाने की कोशिश करते लोगों से भरा है। एन्बी शांत और अनुशासित रहती है, लेकिन अपने पुराने जीवन के बारे में कम बोलती है, इसलिए कई सवाल बाकी हैं।' },
        { title: 'कनिंग हेयर्स में एक जगह', text: 'निकोल ने एन्बी को कनिंग हेयर्स में शामिल किया। टीम के पास पैसे कम हैं और मुसीबतें अधिक, फिर भी वह एन्बी के लिए अपनापन बन जाती है। फ़िल्मों से उसका लगाव इतना है कि वह कभी-कभी फ़िल्मों के तर्क को रोज़मर्रा की ज़िंदगी का नियम मान लेती है।' },
        { title: 'खामोश भरोसा', text: 'फेबल सोचता है कि किसी टीम को घर जैसा बनाने वाली चीज़ें छोटी होती हैं: किसी के लिए जगह बचाना, भोजन बाँटना या बिना शर्मिंदा किए मज़ाक समझाना। हर अहम रिश्ता बड़े भाषण से नहीं बनता।' }
      ],
      question: 'आप एन्बी को कौन-सी फ़िल्म सुझाएँगे?',
      choices: [
        { label: 'एक बेतुकी कॉमेडी', response: 'फेबल हँसता है: “वह हर मज़ाक का विश्लेषण किसी रणनीति की तरह कर सकती है। इससे फ़िल्म और मज़ेदार हो जाएगी।”' },
        { label: 'दोस्ती की गर्मजोशी भरी कहानी', response: '“अच्छा चुनाव। शायद वह अंत से भी ज़्यादा शांत दृश्यों को याद रखे।”' }
      ]
    },
    'zzz-nicole': {
      subtitle: 'चतुर मध्यस्थ, जिसका सबसे बड़ा दुश्मन शायद अपना बजट है',
      chapters: [
        { title: 'योजना बनाने वाली नेता', text: 'निकोल कनिंग हेयर्स का नेतृत्व करती है, जो हॉलो से जुड़े काम लेती है। वह सौदेबाज़ी, तुरंत उपाय और सीधे रास्ते बंद होने पर भी हल खोजने में माहिर है।' },
        { title: 'पैसे की परेशानी', text: 'एक बात है जिसे उसकी चतुर योजनाएँ हमेशा हल नहीं कर पातीं: एजेंसी की आर्थिक स्थिति। निकोल को पैसा पसंद है, लेकिन उसे सँभालना अलग बात है। कर्ज़ और खर्च टीम को परेशानी के करीब रखते हैं।' },
        { title: 'टीम का मूल्य', text: 'फेबल सोचता है कि निकोल की सबसे अच्छी कला मोलभाव नहीं, बल्कि एक और अजीब काम के दौरान टीम को साथ रखना है। योजना नाकाम हो सकती है, लेकिन भरोसा करने वाली टीम घर लौटने का रास्ता खोज सकती है।' }
      ],
      question: 'कनिंग हेयर्स को अचानक मिले इनाम का क्या करना चाहिए?',
      choices: [
        { label: 'ज़्यादातर बचाकर रखना', response: 'फेबल कहता है: “समझदारी भरा फैसला। हालाँकि निकोल इसे बहुत उबाऊ रोमांच कह सकती है।”' },
        { label: 'पूरी टीम को दावत देना', response: '“दिलदार विचार है। बस कल के किराए के लिए एक सिक्का बचा लेना।”' }
      ]
    },
    'wuwa-jiyan': {
      subtitle: 'चिकित्सक बनने की राह पर पले, फिर दूसरों की रक्षा के लिए हथियार उठाए',
      chapters: [
        { title: 'वर्दी से पहले का रास्ता', text: 'जियान का जन्म चिकित्सा से जुड़े परिवार में हुआ। दूसरों की देखभाल और मदद का काम उसकी शुरुआती राह बना, जब तक दुनिया ने उससे अलग चुनाव करने को नहीं कहा।' },
        { title: 'मिडनाइट रेंजर्स', text: 'टैसेट डिस्कॉर्ड्स का ख़तरा बढ़ा तो जियान ने पहले से तय भूमिका छोड़कर सैनिक का रास्ता चुना। वह जिनझोउ में मिडनाइट रेंजर्स का नेता बना और उन लोगों की रक्षा का भार उठाया जो उस पर निर्भर थे।' },
        { title: 'रक्षक का दिल', text: 'फेबल युद्ध को महिमामंडित किए बिना पन्ना बंद करता है। रक्षक की पहचान सिर्फ़ ताकत से नहीं, बल्कि उस चीज़ से होती है जिसे वह सुरक्षित रखना चाहता है। हथियार थामने वाले हाथों में भी चिकित्सक का दिल रह सकता है।' }
      ],
      question: 'कठिन दिन में एक नेता को क्या याद रखना चाहिए?',
      choices: [
        { label: 'आदेशों के पीछे के लोग', response: 'फेबल कहता है: “बिल्कुल। योजना किसी की रक्षा के लिए होती है, सिर्फ़ चतुर दिखने के लिए नहीं।”' },
        { label: 'शुरू करने की वजह', response: '“यह अच्छा दिशासूचक है। शुरुआत का कारण याद रखने से थका हुआ व्यक्ति अगला कदम चुन सकता है।”' }
      ]
    },
    'endfield-perlica': {
      subtitle: 'कठिन अभियान को व्यवस्थित रखने वाली स्थिर आवाज़',
      chapters: [
        { title: 'केंद्र में निगरानी करने वाली', text: 'पेरलिका एंडफ़ील्ड इंडस्ट्रीज़ की पर्यवेक्षक और प्रवक्ता है। उसका काम केवल आदेश देना नहीं; वह टेक्नो-प्रोटोकॉल के विकास और उपयोग तथा दिजियांग के संचालन पर भी नज़र रखती है।' },
        { title: 'जब योजना संकट से मिले', text: 'अचानक संकट आने पर काम और कठिन हो जाता है। पेरलिका ठिकानों और चौकियों के बीच जाती है, फैसले लेती है और आसपास के लोग बड़ी मुश्किलों का सामना कर रहे हों तब भी अभियान को बिखरने नहीं देती।' },
        { title: 'नेतृत्व का शांत काम', text: 'फेबल सोचता है कि नेतृत्व हज़ार छोटे कामों से बनता है: व्यवस्था की जाँच करना, अगला कदम बताना और इतना शांत रहना कि बाकी लोग अपना सर्वश्रेष्ठ दे सकें। हर नायक युद्ध के मोर्चे पर नहीं खड़ा होता।' }
      ],
      question: 'कौन-सी मदद पेरलिका का दिन आसान कर सकती है?',
      choices: [
        { label: 'एक और भरोसेमंद साथी', response: 'फेबल कहता है: “व्यावहारिक और दयालु। भरोसेमंद साथी कभी-कभी बड़े भाषण से अधिक मूल्यवान होता है।”' },
        { label: 'बिना अलार्म वाला एक शांत घंटा', response: '“मुझे लगता है वह इसकी हक़दार है। सबसे व्यवस्थित व्यक्ति को भी शांति से चाय पीने का समय चाहिए।”' }
      ]
    },
    'genshin-furina': {
      subtitle: 'मंच से परे कहानी का अर्थ खोजने वाली कलाकार',
      chapters: [
        { title: 'रोशनी के नीचे का जीवन', text: 'फ़ॉन्टेन में फ़ुरिना मंच और अभिनय की कला से जुड़ी है। वह जानती है कि एक इशारा, ठहराव और सही समय पर प्रवेश पूरे दर्शक समूह का ध्यान खींच सकता है।' },
        { title: 'पर्दा गिरने के बाद', text: 'फेबल सोचता है कि तालियाँ थमने के बाद क्या होता होगा। रोशनी बुझने पर कलाकार फिर भी एक इंसान होती है, और सार्वजनिक भूमिका के पीछे की भावनाएँ दर्शकों को याद रहने वाले दृश्य से कहीं अधिक जटिल हो सकती हैं।' },
        { title: 'विश्वास चुनना', text: 'जीवन अनिश्चित हो तब भी लोग किसी मूल्यवान चीज़ पर विश्वास करना चुन सकते हैं। मंच समाप्त हो सकता है, लेकिन अगला अध्याय शुरू करने का साहस कलाकार का अपना होता है।' }
      ],
      question: 'पर्दा गिरने के बाद हर कलाकार को क्या मिलना चाहिए?',
      choices: [
        { label: 'आराम करने की शांत जगह', response: 'फेबल कहता है: “हाँ। सबसे चमकदार रोशनी को भी शांत शाम के लिए जगह छोड़नी चाहिए।”' },
        { label: 'ऐसा दोस्त जो असली इंसान को देखे', response: '“सुंदर जवाब। कभी-कभी सबसे अच्छा दर्शक वही होता है जो बिना परखे सुनता है।”' }
      ]
    },
    'hsr-himeko': {
      subtitle: 'फँसी हुई ट्रेन की मरम्मत कर तारों की ओर चल पड़ी वैज्ञानिक',
      chapters: [
        { title: 'घर लौटने की प्रतीक्षा करती ट्रेन', text: 'युवा होने पर हिमेको ने अपने गृह-जगत में एस्ट्रल एक्सप्रेस को फँसा हुआ पाया। कई लोग ऐसी असंभव मशीन देखकर आगे बढ़ जाते, लेकिन उसने इसे समझने लायक चुनौती माना।' },
        { title: 'लंबी मरम्मत', text: 'जिज्ञासा और वर्षों की मेहनत ने ट्रेन को फिर चलाया। पर एक्सप्रेस की मरम्मत कहानी का अंत नहीं थी; यह उन साथियों के साथ यात्रा की शुरुआत थी जो अनजाने आकाश की ओर देखना चाहते थे।' },
        { title: 'अगले यात्री के लिए एक सीट', text: 'फेबल को यह बात सबसे अच्छी लगती है कि हिमेको ने ट्रेन को अपनी निजी जीत नहीं बनाया। उसने इसे साथियों का घर और खोज का निमंत्रण बनाया। कभी-कभी सबसे अच्छी चीज़ वह होती है जहाँ दूसरे भी नई शुरुआत कर सकें।' }
      ],
      question: 'एस्ट्रल एक्सप्रेस की अगली सीट किसे मिलनी चाहिए?',
      choices: [
        { label: 'किसी ऐसे व्यक्ति को जिसके मन में सवाल हो', response: 'फेबल कहता है: “बिल्कुल। जिज्ञासा लंबी यात्रा का अच्छा टिकट है।”' },
        { label: 'किसी ऐसे व्यक्ति को जिसे नई शुरुआत चाहिए', response: '“दयालु विचार। यात्रा उस इंसान का घर बन सकती है जो अभी अपना रास्ता खोज रहा है।”' }
      ]
    },
    'wuwa-shorekeeper': {
      subtitle: 'बंधन और भावनाओं की भाषा सीखती हुई रक्षक',
      chapters: [
        { title: 'कर्तव्य बताने वाला पद', text: 'शोरकीपर ब्लैक शोर्स की रक्षक के रूप में जानी जाती है। ऐसा पद पूरी पहचान बन सकता है: निभाने का उद्देश्य, बचाने की जगह और हर दिन को दिशा देने वाला वादा।' },
        { title: 'एक काम से बढ़कर', text: 'उसकी कहानी उन चीज़ों की ओर भी जाती है जिन्हें मापना आसान नहीं। किसी दूसरे से मिलने पर वह इच्छाओं, रिश्तों और भावनाओं को समझने लगती है। ये पूरे करने वाले काम नहीं, बल्कि ऐसे अनुभव हैं जो कर्तव्य को मानवीय अर्थ देते हैं।' },
        { title: 'रुके रहने का अर्थ', text: 'किसी जगह की रक्षा करना महत्वपूर्ण है, और उससे जुड़े रिश्ते भी उतने ही महत्वपूर्ण हैं। अपनापन कोई आदेश नहीं; वह समझे जाने और स्वयं परवाह करने के चुनाव से बढ़ता है।' }
      ],
      question: 'किसी जगह को बचाने योग्य क्या बनाता है?',
      choices: [
        { label: 'वे लोग जो उसे अपना घर कहते हैं', response: 'फेबल कहता है: “हाँ। वहाँ रहने वाले लोगों से ही कोई जगह अनमोल बनती है।”' },
        { label: 'वहाँ बनी यादें', response: '“और यादें ही लोगों को लौटने का कारण देती हैं। दोनों जवाब एक-दूसरे से जुड़े हैं।”' }
      ]
    },
    'wuwa-changli': {
      subtitle: 'हर चाल को बड़ी योजना का हिस्सा मानने वाली रणनीतिकार',
      chapters: [
        { title: 'लंबी योजना के लिए तैयार बुद्धि', text: 'चांगली ने केंद्रीय सचिवालय की सचिव-जनरल के रूप में काम किया और बाद में जिनझोउ के मजिस्ट्रेट की सलाहकार बनी। उसके काम में लोगों, सही समय और एक फैसले के संभावित परिणामों को समझना शामिल है।' },
        { title: 'रणनीतिकार का धैर्य', text: 'उसका संकल्प दृढ़ है और समय के साथ दौड़ते हुए हर चाल की गणना करना उसकी पहचान है। अच्छा रणनीतिकार केवल आसान जीत नहीं देखता; वह सोचता है कि आने वाला कल क्या माँगेगा।' },
        { title: 'अनुमान से आगे की बुद्धि', text: 'योजना उपयोगी है, लेकिन निर्णय का स्थान नहीं ले सकती। नक्शा संभावित रास्ते दिखाता है, यह नहीं तय करता कि क्या करना सार्थक है। समझदार योजना लोगों, अप्रत्याशित घटनाओं और करुणा के लिए जगह छोड़ती है।' }
      ],
      question: 'एक समझदार रणनीतिकार को क्या कभी नहीं भूलना चाहिए?',
      choices: [
        { label: 'लोग शतरंज के मोहरे नहीं हैं', response: 'फेबल कहता है: “बहुत महत्वपूर्ण नियम है। योजना को उसके भीतर जीते लोगों को नहीं भूलना चाहिए।”' },
        { label: 'हर योजना में बदलने की जगह होनी चाहिए', response: '“बिल्कुल। दुनिया शायद ही कभी किसी सुंदर नक्शे के अनुसार चलती है।”' }
      ]
    },
    'genshin-yae-miko': {
      subtitle: 'दिलचस्प लोगों को पसंद करने वाली पुजारिन और प्रकाशन संपादक',
      chapters: [
        { title: 'ग्रैंड नारुकामी श्राइन की पुजारिन', text: 'याए मिको इनाज़ुमा के ग्रैंड नारुकामी श्राइन की गुजी है। उसका सुंदर व्यवहार उसे समझना आसान दिखा सकता है, लेकिन वह चतुर और सूक्ष्म निरीक्षक है, और अपने मन की हर बात नहीं कहती।' },
        { title: 'कहानियाँ भी एक और मंदिर हैं', text: 'मिको याए पब्लिशिंग हाउस भी संभालती है। उसे अनोखे उपन्यास और उबाऊ न बनने वाले लोग पसंद हैं। उसके लिए अच्छी कहानी किसी के सोचने, छिपाने, चौंकाने और बदलने के तरीके को देखने का अवसर है।' },
        { title: 'कहानी पसंद करने वाली लोमड़ी', text: 'फेबल मुस्कराता है। कोई सिक्के इकट्ठा करता है, कोई सीपियाँ, और मिको दिलचस्प प्रतिक्रियाएँ। जिज्ञासा शरारती भी हो सकती है, और बुद्धिमान व्यक्ति भी मज़ेदार कहानी का आनंद ले सकता है।' }
      ],
      question: 'फेबल को याए मिको के लिए कौन-सी किताब भेजनी चाहिए?',
      choices: [
        { label: 'चतुर मोड़ वाली रहस्य कहानी', response: 'फेबल कहता है: “वह शायद अपराधी जल्दी पहचान ले, फिर भी पढ़ती रहेगी कि लेखक उसे चौंका सकता है या नहीं।”' },
        { label: 'बेतुकी-सी रोमांटिक कहानी', response: 'फेबल मुस्कराता है: “खतरनाक चुनाव है। शायद उसे किरदारों से ज़्यादा नाटक पसंद आए।”' }
      ]
    },
    'zzz-lycaon': {
      subtitle: 'सटीक स्वभाव वाला सज्जन, जिसकी वफ़ादारी उसकी सहज प्रवृत्ति जितनी मज़बूत है',
      chapters: [
        { title: 'बिल्कुल सजी पहली छवि', text: 'वॉन लाइकॉन विक्टोरिया हाउसकीपिंग का भरोसेमंद परिचारक है। वह विवेकशील, बुद्धिमान और शिष्ट है, और दाग़ व अव्यवस्था उसे लगभग असहनीय लगते हैं। कठिन काम में भी वह बारीकियों का ध्यान रखता है।' },
        { title: 'अच्छे व्यवहार से बढ़कर', text: 'सुसंस्कृत व्यवहार के नीचे एक कुशल योद्धा और तेज़ सहज-बोध वाला व्यक्ति है। वह आसानी से वफ़ादारी नहीं देता, लेकिन किसी के साथ चलने का निर्णय कर ले तो उसे पूरी गंभीरता से निभाता है।' },
        { title: 'वर्दी के पीछे का वादा', text: 'फेबल सोचता है कि दयालुता और ताकत को शोर मचाने की ज़रूरत नहीं। समय पर पहुँचना, दूसरे की अहम बात याद रखना और कठिन काम में साथ बने रहना—भरोसेमंदी इन्हीं छोटी बातों में दिखती है।' }
      ],
      question: 'लाइकॉन को धन्यवाद देने के लिए सबसे अच्छा उपहार क्या होगा?',
      choices: [
        { label: 'बहुत अच्छी तरह साफ़ किया हुआ चाय सेट', response: 'फेबल कहता है: “बेहतरीन। वह इसे लेने से पहले हर प्याले की जाँच कर सकता है।”' },
        { label: 'एक दिन जब किसी को उसकी मदद न चाहिए', response: '“शायद वही दुर्लभ उपहार होगा। भरोसेमंद इंसान को भी ट्रे नीचे रखकर आराम करने का समय चाहिए।”' }
      ]
    },
    'wuwa-jinhsi': {
      subtitle: 'उम्मीद को ज़िम्मेदारी में बदलने वाली जिनझोउ की मजिस्ट्रेट',
      chapters: [
        { title: 'जिनझोउ की मजिस्ट्रेट', text: 'जिन्शी जिनझोउ की मजिस्ट्रेट है। उसकी सार्वजनिक भूमिका उसे वहाँ के लोगों की आशाओं और चिंताओं के करीब रखती है। पद बड़ा सुनाई दे सकता है, लेकिन उसका रोज़ का अर्थ जीवित समुदाय के लिए लिए गए फैसलों में है।' },
        { title: 'शहर के लिए रोशनी', text: 'उसका आधिकारिक परिचय उसे ऐसे व्यक्ति के रूप में बताता है जो आकाश की चमक को लोगों की उम्मीद की किरणों में बुनती है। शायद इसका अर्थ आसान कल का वादा करना नहीं, बल्कि लोगों को यह विश्वास दिलाना है कि कल के लिए मेहनत करना अब भी सार्थक है।' },
        { title: 'उम्मीद को हाथ चाहिए', text: 'सुंदर शब्दों से कोई शहर जीवित नहीं रह सकता। उम्मीद तब सच होती है जब कोई सुनता है, कठिन फैसला लेता है और आगे बढ़ने का रास्ता खोजता रहता है। यही बात कहानीकार याद रखना चाहता है।' }
      ],
      question: 'भविष्य अनिश्चित हो तो नेता को क्या करना चाहिए?',
      choices: [
        { label: 'लोगों को उम्मीद की वजह देना', response: 'फेबल कहता है: “उम्मीद कार्रवाई की जगह नहीं लेती, लेकिन लोगों को पहला कदम उठाने में मदद कर सकती है।”' },
        { label: 'वादा करने से पहले सुनना', response: '“समझदारी भरा जवाब। समझने से शुरू हुआ वादा अधिक मायने रखता है।”' }
      ]
    }
  },
  ko: {
    'genshin-zhongli': {
      subtitle: '세상은 다 기억해도 지갑은 자주 잊는 신사',
      chapters: [
        { title: '오랜 세월을 담은 눈빛의 상담가', text: '리월에는 어느 도서관의 장서보다 넓은 지식을 지닌 상담가가 있다. 풍습과 의식, 오래된 석각의 의미까지 차분히 설명하는 이유는 역사가 귀 기울일 가치가 있다고 믿기 때문이다.' },
        { title: '아주 일상적인 작은 문제', text: '박식한 신사에게도 평범한 약점이 있다. 좋아하는 식사나 외출을 즐기면서 계산할 준비를 잊곤 한다. 오래된 계약을 기억하는 일이 지갑을 챙기는 것보다 쉬운 모양이다.' },
        { title: '돌이 간직한 것', text: '종려는 도시가 건물만으로 이루어지지 않는다고 알려 준다. 약속과 관습, 사람들이 간직하는 기억도 도시를 만든다. 시대는 바뀌어도 약속의 의미는 남을 수 있다.' }
      ],
      question: '이 고풍스러운 상담가에게 무엇을 물어보고 싶어?',
      choices: [
        { label: '오래된 추억에 관해 묻기', response: '페이블이 미소 짓는다. “그렇다면 서두르지 말고 물어봐. 무거운 기억도 있으니 다정한 청자는 재촉하지 않는 법이지.”' },
        { label: '맛있는 식사에 관해 묻기', response: '페이블이 웃는다. “아주 현실적인 질문이네. 이번에는 누군가 계산할 돈을 챙기길 바라야겠어.”' }
      ]
    },
    'genshin-nahida': {
      subtitle: '꿈을 통해 처음으로 세상을 배운 작은 신',
      chapters: [
        { title: '창밖에 펼쳐진 세상', text: '세상에 수많은 질문이 있지만 거리로 나갈 수 없다고 상상해 봐. 나히다는 오랫동안 수라스탄나의 신전에서 격리되어 꿈과 지식, 멀리 있는 사람들의 삶을 통해 세상을 알아갔다.' },
        { title: '귀 기울이며 배우기', text: '꿈은 장소를 보여 줄 수 있지만 누군가의 평범한 하루를 들으면 그 사람에게 무엇이 중요한지 알 수 있다. 호기심은 나히다와 그녀가 이해하고 싶었던 사람들 사이의 다리가 되었다.' },
        { title: '작은 질문들', text: '나히다의 이야기는 지혜가 거창한 답을 아는 것만은 아니라고 알려 준다. 다정한 질문과 인내심 있게 듣는 사람, 그리고 다른 이에게서 배우려는 용기에서 시작될 수도 있다.' }
      ],
      question: '이야기꾼은 나히다의 이야기에서 어떤 교훈을 남겨야 할까?',
      choices: [
        { label: '호기심을 잃지 않기', response: '페이블이 고개를 끄덕인다. “호기심은 힘만으로 열 수 없는 문을 열어 주지.”' },
        { label: '주의 깊게 듣기', response: '“멋진 선택이야. 말할 공간을 얻으면 사람들은 자신에게 정말 중요한 것을 들려주곤 해.”' }
      ]
    },
    'hsr-march-7th': {
      subtitle: '잃어버린 과거를 탐험의 이유로 바꾼 소녀',
      chapters: [
        { title: '얼음 속에서 깨어나다', text: '은하열차의 동료들은 영원한 얼음 속을 떠도는 소녀를 발견했다. 깨어난 그녀는 이전 삶의 기억을 잃었고, 구조된 날짜에서 새 이름인 삼칠이를 골랐다.' },
        { title: '내일을 담는 카메라', text: '과거를 잃으면 매일이 상실을 떠올리게 할 수 있다. 하지만 삼칠이는 순간을 모으고 사진을 찍기 시작했다. 자신의 뿌리를 이해하기 위해서이기도 하고, 지금의 여정 자체가 기억할 가치가 있기 때문이기도 하다.' },
        { title: '스스로 선택한 이름', text: '삼칠이의 이야기는 기억하지 못하는 것만이 아니다. 함께 여행하는 친구들과 스스로 선택하며 만들어 가는 자신에 관한 이야기이기도 하다. 앞 장이 사라져도 새로운 시작은 진짜가 될 수 있다.' }
      ],
      question: '삼칠이의 다음 사진첩에는 무엇을 담아야 할까?',
      choices: [
        { label: '우스꽝스러운 단체 사진', response: '페이블이 고개를 끄덕인다. “엉뚱한 사진이 친구들이 가장 오래 소중히 여기는 추억이 되곤 하지.”' },
        { label: '열차 창밖의 고요한 풍경', response: '“아름다운 선택이야. 창가에 앉은 사람들 덕분에 어떤 곳이 집이 되기도 해.”' }
      ]
    },
    'hsr-dan-heng': {
      subtitle: '과거가 한 사람의 전부는 아니라는 것을 배우는 여행자',
      chapters: [
        { title: '조용한 기록관', text: '무명객 중에는 긴 설명보다 기록과 관찰을 좋아하는 과묵한 청년이 있다. 단항은 은하열차와 함께 여행하며 처음 만난 사람들은 알아채지 못할 책임도 짊어진다.' },
        { title: '이름과 유산', text: '그의 이야기는 전생과 그에 얽힌 유산 때문에 복잡해진다. 힘과 역사, 다른 사람들의 기대는 당사자가 말하기도 전에 한 사람을 규정하려 들 수 있다.' },
        { title: '다음 페이지를 고르다', text: '페이블은 생각한다. 과거가 그림자를 드리운다면 미래도 그 안에 서 있어야만 할까? 우리는 지나간 일을 인정하면서도 다음 선택을 스스로 할 권리를 지킬 수 있다.' }
      ],
      question: '복잡한 과거를 지닌 사람을 가장 공정하게 판단하는 방법은?',
      choices: [
        { label: '지금 내리는 선택으로 보기', response: '페이블이 말한다. “누구나 첫 페이지를 넘어 자신의 이야기를 계속 쓸 기회를 가져야 해.”' },
        { label: '이야기 전체를 듣기', response: '“맞아. 상황이 책임을 없애 주지는 않지만, 그 사람이 무엇을 짊어지고 있는지 이해하도록 도와주지.”' }
      ]
    },
    'zzz-anby': {
      subtitle: '과거를 거의 말하지 않는 조용한 영화 애호가',
      chapters: [
        { title: '시끄러운 도시 속 차분한 얼굴', text: '뉴에리두는 소음과 위험, 생계를 위해 애쓰는 사람들로 가득하다. 앤비는 차분함과 규율을 지키며 그곳을 지나지만 과거 이야기는 거의 하지 않아 많은 의문을 남긴다.' },
        { title: '교활한 토끼굴의 자리', text: '니콜은 앤비를 교활한 토끼굴에 데려왔다. 돈은 부족하고 문제는 끊이지 않지만, 그곳은 앤비가 소속감을 느낄 수 있는 곳이 되었다. 영화에 대한 애정 때문에 영화의 논리를 일상 지침처럼 여기기도 한다.' },
        { title: '조용한 신뢰', text: '자리를 남겨 주고, 식사를 나누고, 누군가를 민망하게 만들지 않고 농담을 설명해 주는 것. 그런 작은 행동이 팀을 집처럼 느끼게 한다. 중요한 유대에는 거창한 연설이 필요하지 않다.' }
      ],
      question: '앤비에게 어떤 영화를 추천할까?',
      choices: [
        { label: '엉뚱한 코미디', response: '페이블이 웃는다. “그녀는 농담 하나하나를 전술처럼 분석할지도 몰라. 그러면 더 재미있겠지.”' },
        { label: '따뜻한 우정 이야기', response: '“좋은 선택이야. 결말보다 조용한 장면들을 더 오래 기억할지도 몰라.”' }
      ]
    },
    'zzz-nicole': {
      subtitle: '영리한 해결사, 하지만 가장 큰 적은 예산일지도 모른다',
      chapters: [
        { title: '계획을 세우는 리더', text: '니콜은 공동과 관련된 의뢰를 맡는 교활한 토끼굴을 이끈다. 협상과 즉흥적인 대응에 능하며, 곧장 가는 길이 막혀도 해결책을 찾아낸다.' },
        { title: '돈이라는 문제', text: '그녀의 영리한 계획으로도 늘 해결되지 않는 일이 있다. 바로 사무소의 재정이다. 니콜은 돈을 좋아하지만 관리하는 일은 또 다르다. 빚과 지출은 교활한 토끼굴을 늘 곤란한 상황 가까이에 둔다.' },
        { title: '팀의 더 큰 가치', text: '페이블은 니콜의 가장 큰 재능이 흥정이 아니라 또 하나의 이상한 일을 함께 해낼 때까지 팀을 지키는 것이라고 생각한다. 완벽한 계획은 실패할 수 있지만 서로 믿는 팀은 집으로 돌아갈 길을 찾을 수 있다.' }
      ],
      question: '교활한 토끼굴은 뜻밖의 보상을 어떻게 써야 할까?',
      choices: [
        { label: '대부분 저축하기', response: '페이블이 말한다. “현명하네. 하지만 니콜은 아주 지루한 모험이라고 부를지도 몰라.”' },
        { label: '팀 전체에게 한턱내기', response: '“후한 생각이야. 내일 집세를 위해 동전 하나는 남겨 두렴.”' }
      ]
    },
    'wuwa-jiyan': {
      subtitle: '치유자의 길에서 출발해 다른 이들을 지키려 무기를 든 사람',
      chapters: [
        { title: '제복을 입기 전의 길', text: '기염은 의술에 헌신하는 가문에서 태어났다. 돌봄과 타인을 돕는 일이 그의 어린 시절 길을 만들었지만, 세상은 그에게 다른 선택을 요구했다.' },
        { title: '야귀군', text: '잔상들의 위협이 가까워지자 기염은 준비된 역할을 떠나 군인이 되었다. 그는 금주에서 야귀군을 이끄는 자리에 올랐고, 자신을 의지하는 사람들을 지키겠다는 결의와 책임을 짊어졌다.' },
        { title: '수호자의 마음', text: '페이블은 전투를 미화하지 않고 책장을 덮는다. 수호자는 힘만으로 정의되지 않고 무엇을 지키려 하는지로 정의된다. 무기를 쥔 손에도 치유자의 마음은 남을 수 있다.' }
      ],
      question: '힘든 날에 지도자가 기억해야 할 것은?',
      choices: [
        { label: '명령 뒤에 있는 사람들', response: '페이블이 말한다. “바로 그거야. 계획은 똑똑해 보이기 위해서가 아니라 누군가를 지키기 위해 존재해.”' },
        { label: '처음 시작한 이유', response: '“좋은 나침반이야. 시작한 이유를 기억하면 지친 사람도 다음 걸음을 선택할 수 있어.”' }
      ]
    },
    'endfield-perlica': {
      subtitle: '어려운 작전을 정돈되게 이끄는 침착한 목소리',
      chapters: [
        { title: '중심의 감독자', text: '페를리카는 엔드필드 산업의 감독자이자 대변인이다. 명령을 내리는 일뿐 아니라 테크노 프로토콜의 개발과 적용, 지장강의 운영도 살핀다.' },
        { title: '계획이 위기를 만날 때', text: '예상하지 못한 위기가 닥치면 업무는 더 어려워진다. 페를리카는 기지와 전초기지를 오가며 결정을 내리고, 주변 사람들이 큰 문제를 마주한 가운데 작전이 무너지지 않게 한다.' },
        { title: '리더십의 조용한 일', text: '리더십은 수많은 작은 행동의 합일지도 모른다. 시스템이 작동하는지 확인하고, 다음 일을 알려 주며, 다른 사람들이 최선을 다할 수 있도록 침착함을 지키는 것. 모든 영웅이 전장 앞에 서는 것은 아니다.' }
      ],
      question: '페를리카의 하루를 더 편하게 해 줄 도움은?',
      choices: [
        { label: '믿을 수 있는 동료 한 명 더', response: '페이블이 말한다. “실용적이고 다정하네. 믿을 수 있는 동료는 거창한 연설보다 더 가치 있을 때가 있어.”' },
        { label: '경보가 울리지 않는 조용한 한 시간', response: '“그녀에게 꼭 필요한 시간일 것 같아. 가장 정돈된 사람도 평온하게 차를 마실 시간이 필요하지.”' }
      ]
    },
    'genshin-furina': {
      subtitle: '무대 너머의 이야기에서 의미를 찾는 공연자',
      chapters: [
        { title: '스포트라이트 아래의 삶', text: '폰타인에서 푸리나는 무대와 공연 예술에 깊이 연결되어 있다. 몸짓 하나, 잠깐의 침묵, 정확한 등장 타이밍이 객석 전체의 시선을 사로잡을 수 있음을 안다.' },
        { title: '막이 내린 뒤', text: '페이블은 박수가 멈춘 뒤 무엇이 남는지 궁금해한다. 조명이 꺼져도 공연자는 한 사람이며, 대중 앞의 역할 뒤에 숨은 감정은 모두가 기억하는 장면보다 훨씬 복잡할 수 있다.' },
        { title: '믿을 것을 선택하기', text: '삶을 예측할 수 없어도 사람은 믿을 가치가 있는 것을 선택할 수 있다. 무대는 끝나도 다음 장을 시작할 용기는 관객이 아니라 공연자 자신에게 있다.' }
      ],
      question: '공연이 끝난 뒤 모든 공연자에게 필요한 것은?',
      choices: [
        { label: '조용히 쉴 수 있는 곳', response: '페이블이 말한다. “그래. 가장 밝은 스포트라이트도 평온한 저녁을 위한 자리를 남겨 둬야 해.”' },
        { label: '진짜 자신을 알아봐 주는 친구', response: '“아름다운 대답이야. 가장 좋은 관객은 판단하지 않고 들어 주는 한 사람일 때도 있지.”' }
      ]
    },
    'hsr-himeko': {
      subtitle: '멈춰 선 열차를 고치고 별을 향해 떠난 과학자',
      chapters: [
        { title: '집을 기다리는 열차', text: '어린 시절 히메코는 고향 세계에 멈춰 선 은하열차를 발견했다. 많은 이들은 불가능해 보이는 기계를 보고 지나쳤겠지만, 히메코는 이해해 볼 가치가 있는 도전으로 여겼다.' },
        { title: '긴 수리의 시간', text: '호기심과 오랜 노력이 열차를 다시 움직이게 했다. 하지만 열차를 고친 것이 이야기의 끝은 아니었다. 낯선 하늘을 바라볼 동료들과 떠나는 여정의 시작이었다.' },
        { title: '다음 여행자를 위한 자리', text: '페이블이 가장 좋아하는 점은 히메코가 열차를 자신만의 승리로 남기지 않았다는 것이다. 그녀는 그것을 동료들의 집이자 탐험의 초대장으로 만들었다. 때로 가장 멋진 건 다른 이들도 시작할 수 있는 장소다.' }
      ],
      question: '은하열차의 다음 좌석은 누가 차지해야 할까?',
      choices: [
        { label: '질문을 품은 사람', response: '페이블이 답한다. “물론이지. 호기심은 긴 여행을 위한 훌륭한 승차권이야.”' },
        { label: '새로운 시작이 필요한 사람', response: '“다정한 생각이야. 여행은 아직 길을 찾는 사람의 집이 될 수도 있어.”' }
      ]
    },
    'wuwa-shorekeeper': {
      subtitle: '유대와 감정의 언어를 배우는 수호자',
      chapters: [
        { title: '의무를 나타내는 칭호', text: '쇼어키퍼는 검은 해안의 수호자로 알려져 있다. 그런 칭호는 한 사람의 정체성 전체가 될 수 있다. 이루어야 할 목적, 지켜야 할 장소, 하루하루를 만드는 약속처럼.' },
        { title: '기능 이상의 존재', text: '그녀의 이야기는 쉽게 측정할 수 없는 곳으로도 향한다. 다른 사람을 만나며 욕망과 유대, 감정을 이해하기 시작한다. 그것들은 완료해야 할 과제가 아니라 의무에 인간적인 의미를 더하는 경험이다.' },
        { title: '머무르는 것의 의미', text: '장소를 지키는 일도 중요하지만, 그곳을 지킬 가치가 있게 만드는 관계도 중요하다. 소속감은 명령이 아니다. 이해받고 스스로 아끼기로 선택하면서 자라난다.' }
      ],
      question: '어떤 장소가 지킬 가치가 있게 만드는 것은?',
      choices: [
        { label: '그곳을 집이라 부르는 사람들', response: '페이블이 말한다. “맞아. 그곳에 살아가는 사람들 덕분에 장소는 소중해져.”' },
        { label: '그곳에서 만들어진 추억', response: '“추억은 사람들이 돌아올 이유를 만들어 주지. 두 답은 서로 이어져 있어.”' }
      ]
    },
    'wuwa-changli': {
      subtitle: '모든 수를 더 큰 계획의 일부로 보는 책략가',
      chapters: [
        { title: '긴 게임을 위해 단련된 지성', text: '창리는 중앙 비서국의 비서장을 지냈고, 이후 금주 영윤의 참모가 되었다. 그녀의 일에는 사람과 타이밍, 하나의 결정이 가져올 결과를 이해하는 능력이 필요하다.' },
        { title: '책략가의 인내', text: '그녀의 야망은 굳건하며 시간과 경쟁하면서 한 수씩 계산하는 것으로 알려져 있다. 뛰어난 책략가는 쉬운 승리만 보는 것이 아니라 내일 무엇이 필요할지도 생각해야 한다.' },
        { title: '예측을 넘어선 지혜', text: '계획은 유용하지만 판단을 대신할 수는 없다. 지도는 가능한 길을 보여 줄 뿐 무엇이 할 가치가 있는지는 정해 주지 않는다. 현명한 계획은 사람과 뜻밖의 일, 연민을 위한 여지를 남긴다.' }
      ],
      question: '현명한 책략가가 절대 잊어서는 안 되는 것은?',
      choices: [
        { label: '사람은 판 위의 말이 아니다', response: '페이블이 답한다. “아주 중요한 원칙이야. 계획 안에 살아가는 사람들의 삶을 잊어선 안 돼.”' },
        { label: '모든 계획에는 바꿀 여지가 필요하다', response: '“바로 그래. 아무리 아름다운 설계도라도 세상은 그대로 움직이지 않으니까.”' }
      ]
    },
    'genshin-yae-miko': {
      subtitle: '흥미로운 사람을 좋아하는 무녀이자 출판 편집자',
      chapters: [
        { title: '그랜드 나루카미 신사의 궁사', text: '야에 미코는 이나즈마의 그랜드 나루카미 신사 궁사다. 우아한 태도 때문에 쉽게 읽힐 것 같지만, 그녀는 영리하고 관찰력이 뛰어나며 생각을 전부 말하지는 않는다.' },
        { title: '이야기도 또 하나의 신사', text: '미코는 야에 출판사도 관리한다. 독특한 소설과 지루해지기를 거부하는 사람을 좋아한다. 좋은 이야기는 사건의 나열이 아니라 사람이 생각하고, 숨기고, 놀라게 하고, 변하는 모습을 볼 기회다.' },
        { title: '좋은 줄거리를 즐기는 여우', text: '페이블이 미소 짓는다. 누군가는 동전을 모으고, 누군가는 조개껍데기를 모으지만 미코는 흥미로운 반응을 모은다. 호기심은 장난스러울 수도 있고, 똑똑한 사람도 우스운 이야기를 즐길 수 있다.' }
      ],
      question: '페이블은 야에 미코에게 어떤 책을 보내야 할까?',
      choices: [
        { label: '영리한 반전이 있는 미스터리', response: '페이블이 말한다. “그녀는 범인을 일찍 알아챌지도 몰라. 그래도 작가가 놀라게 할 수 있는지 보려고 계속 읽겠지.”' },
        { label: '유쾌하고 엉뚱한 로맨스', response: '페이블이 웃는다. “위험한 선택이야. 등장인물보다 드라마 자체를 더 즐길지도 모르거든.”' }
      ]
    },
    'zzz-lycaon': {
      subtitle: '정확한 태도와 본능만큼 강한 충성심을 지닌 신사',
      chapters: [
        { title: '완벽하게 다듬어진 첫인상', text: '본 라이카온은 빅토리아 하우스키핑의 신뢰받는 집사다. 이성적이고 지혜로우며 우아한 그는 얼룩과 무질서를 거의 참지 못한다. 어려운 일도 세부 사항을 소중히 여기는 태도로 해낸다.' },
        { title: '예의 그 이상', text: '정갈한 태도 아래에는 뛰어난 전사이자 본능이 날카로운 사람이 있다. 그는 충성을 쉽게 내주지 않지만, 누군가를 따르기로 정하면 그 결정을 진지하게 지킨다.' },
        { title: '제복 뒤의 약속', text: '페이블은 친절과 힘이 반드시 요란할 필요는 없다고 생각한다. 제시간에 오고, 상대에게 중요한 것을 기억하고, 일이 어려워져도 곁에 남는 것. 그런 작은 신뢰가 더 많은 것을 말해 준다.' }
      ],
      question: '라이카온에게 감사의 뜻으로 줄 가장 좋은 선물은?',
      choices: [
        { label: '깨끗하게 닦인 차 세트', response: '페이블이 말한다. “흠잡을 데 없네. 받기 전에 찻잔 하나하나를 확인할지도 몰라.”' },
        { label: '아무도 도움을 요청하지 않는 하루', response: '“그게 더 귀한 선물일지도 몰라. 믿음직한 사람도 쟁반을 내려놓고 쉴 시간이 필요하지.”' }
      ]
    },
    'wuwa-jinhsi': {
      subtitle: '희망을 책임으로 바꾸는 금주의 영윤',
      chapters: [
        { title: '금주의 영윤', text: '금희는 금주의 영윤이다. 공적인 역할은 그녀를 주민들의 희망과 걱정 가까이에 둔다. 직함은 거창해 보이지만, 일상의 의미는 살아가는 공동체를 위해 내리는 결정 안에 있다.' },
        { title: '도시를 비추는 빛', text: '공식 소개는 그녀를 하늘의 빛을 사람들의 희망의 불빛으로 엮는 인물로 묘사한다. 내일이 쉬울 거라고 약속하는 것이 아니라 내일도 노력할 가치가 있다고 믿게 하는 일일지 모른다.' },
        { title: '희망에는 손이 필요하다', text: '아름다운 말만으로 도시는 살아갈 수 없다. 누군가 듣고, 어려운 결정을 내리고, 앞으로 나아갈 길을 찾을 때 희망은 현실이 된다. 이야기꾼이 기억하고 싶은 것은 바로 그것이다.' }
      ],
      question: '미래가 불확실할 때 지도자는 무엇을 해야 할까?',
      choices: [
        { label: '사람들에게 희망의 이유를 주기', response: '페이블이 답한다. “희망은 행동을 대신하지 않지만 사람들이 첫발을 내딛도록 도울 수 있어.”' },
        { label: '약속하기 전에 먼저 듣기', response: '“현명한 답이야. 이해에서 시작한 약속은 더 큰 의미를 지니지.”' }
      ]
    }
  }
};

export function getLocalizedStory(story: CrossGameStory, language: AppLanguage): CrossGameStory {
  if (language === 'en') return story;
  const localized = STORY_TRANSLATIONS[language]?.[story.id];
  if (!localized) return story;
  return {
    ...story,
    subtitle: localized.subtitle,
    chapters: localized.chapters,
    question: localized.question,
    choices: localized.choices
  };
}

export function hasLocalizedStory(storyId: string, language: AppLanguage): boolean {
  return language === 'en' || Boolean(STORY_TRANSLATIONS[language]?.[storyId]);
}

export const STORYBOOK_TRANSLATION_LANGUAGES: readonly AppLanguage[] = [
  'en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'
];
