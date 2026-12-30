import { translate, type AppLanguage } from './language';
import { FRIEND_QUESTS, type FriendQuest, type QuestAction } from './friend-adventures';

interface QuestPrompt {
  title: string;
  request(goal: number): string;
  objective(goal: number): string;
}

interface AdventureCopy {
  quests: Record<QuestAction, QuestPrompt>;
  status: {
    noRequest: string;
    alreadyCompleted: string;
    activeElsewhere(friendName: string): string;
    readyToCollect(friendName: string): string;
    completed(friendName: string, title: string): string;
    shared(friendName: string, objective: string): string;
    progress(friendName: string, progress: number, goal: number, objective: string): string;
    notFinished(progress: number, goal: number): string;
    reward(friendName: string, seeds: number): string;
    bond(bond: number, seeds: number): string;
    accept: string;
    completedButton: string;
    inProgress: string;
    anotherActive: string;
    turnIn(seeds: number): string;
    chooseGift: string;
    chooseReply: string;
    chooseReplyAgain(friendName: string): string;
    giftAgain(friendName: string): string;
    calendarUnavailable: string;
    chooseValidGift: string;
    needSeeds(cost: number): string;
    giftLoved(friendName: string, gift: string, favorite: boolean, bond: number): string;
    giftDisliked(friendName: string, gift: string): string;
    reply(friendName: string, kind: 'listen' | 'cheer' | 'joke'): string;
  };
}

const INTERNATIONAL_COPY: Record<Exclude<AppLanguage, 'en' | 'vi'>, AdventureCopy> = {
  ja: {
    quests: {
      tree: { title: '木々のささやき', request: (n) => '木を' + n + '本訪ねて、葉が風に何を伝えているか聞いてみてね。', objective: (n) => '木を' + n + '本調べる' },
      flower: { title: '花だより', request: (n) => '小道に咲く花を' + n + '輪見て、それぞれの色を覚えておいてね。', objective: (n) => '花を' + n + '輪調べる' },
      friend: { title: '新しい友達との出会い', request: (n) => 'ほかの友達' + n + '人に挨拶して、新しい話を聞かせてね。', objective: (n) => 'ほかの友達' + n + '人に会う' },
      walk: { title: '小さな散歩', request: (n) => 'この場所を' + n + '歩ほど散策して、まだ知らない景色を見つけてね。', objective: (n) => n + 'マス歩く' },
      house: { title: '村のお宅訪問', request: (n) => '家を' + n + '軒訪ねて、そこに誰が暮らしているか想像してみてね。', objective: (n) => '家を' + n + '軒訪ねる' },
      hangout: { title: '友達とのんびり過ごす', request: (n) => n + '人の違う友達と、散歩やお茶などの活動を一緒に楽しんでね。', objective: (n) => '違う友達' + n + '人と一緒に過ごす' }
    },
    status: {
      noRequest: 'この友達からのお願いはありません。',
      alreadyCompleted: 'この友達のお願いはもう達成しています。',
      activeElsewhere: (name) => name + 'のお願いを先に終わらせてね。',
      readyToCollect: (name) => name + 'のお願いは完了したよ。戻って報酬を受け取ろう！',
      completed: (name, title) => title + ' · 完了。' + name + 'は助けてもらったことを覚えているよ。',
      shared: (name, objective) => name + 'からのお願い：' + objective + '。',
      progress: (name, progress, goal, objective) => name + 'からのお願い：' + progress + ' / ' + goal + '（' + objective + '）。',
      notFinished: (progress, goal) => 'お願いはまだ終わっていないよ：' + progress + ' / ' + goal + '。',
      reward: (name, seeds) => name + 'はとても喜んでいるよ！星の種を' + seeds + '個、友情ポイントを2獲得したよ。',
      bond: (bond, seeds) => '絆 ' + bond + ' / 20 · 星の種 ' + seeds + '個',
      accept: '任意のお願いを受ける',
      completedButton: 'お願い達成済み',
      inProgress: 'お願い進行中',
      anotherActive: '別のお願いが進行中',
      turnIn: (seeds) => '報告する · +' + seeds + '個の種',
      chooseGift: '贈り物を選ぶ',
      chooseReply: '返事を選ぶ',
      chooseReplyAgain: (name) => name + 'には今日すでに同じ返事を伝えたよ。',
      giftAgain: (name) => '今日は' + name + 'にもう贈り物を渡したよ。',
      calendarUnavailable: '町のカレンダーを確認できません。もう一度試してね。',
      chooseValidGift: '友達と贈り物を選び直してね。',
      needSeeds: (cost) => '贈り物には星の種が' + cost + '個必要だよ。',
      giftLoved: (name, gift, favorite, bond) => name + 'は' + gift + 'を気に入ったよ' + (favorite ? '。特にお気に入り！' : '。') + '友情 +' + bond + '。',
      giftDisliked: (name, gift) => name + 'は' + gift + 'を気に入らなかったけれど、気持ちはうれしいよ。友情ポイントは増えないよ。',
      reply: (_name, kind) => ({
        listen: '最後まで話を聞いてくれてうれしそうだよ。',
        cheer: '励ましの言葉で、少し元気が出たみたい。',
        joke: '小さな冗談を一緒に笑い合ったよ。'
      })[kind]
    }
  },
  'zh-CN': {
    quests: {
      tree: { title: '树叶的悄悄话', request: (n) => '去拜访' + n + '棵树，听听风想通过树叶告诉我们什么吧。', objective: (n) => '与' + n + '棵树互动' },
      flower: { title: '花朵小调查', request: (n) => '沿着小路看看' + n + '朵花，记住它们各自的颜色吧。', objective: (n) => '与' + n + '朵花互动' },
      friend: { title: '认识新朋友', request: (n) => '向另外' + n + '位朋友打个招呼，回来和我分享新故事吧。', objective: (n) => '认识另外' + n + '位朋友' },
      walk: { title: '慢慢逛一逛', request: (n) => '在这里走上' + n + '步，看看能不能发现一处新的风景。', objective: (n) => '行走' + n + '格' },
      house: { title: '拜访温暖的小屋', request: (n) => '去看看' + n + '间小屋，想象里面住着怎样的人吧。', objective: (n) => '拜访' + n + '间小屋' },
      hangout: { title: '和朋友轻松相聚', request: (n) => '邀请' + n + '位不同的朋友一起散步、喝茶或看星星吧。', objective: (n) => '和' + n + '位不同的朋友一起活动' }
    },
    status: {
      noRequest: '这位朋友暂时没有请求。',
      alreadyCompleted: '你已经完成这位朋友的请求了。',
      activeElsewhere: (name) => '请先完成' + name + '的请求，再接受新的请求。',
      readyToCollect: (name) => name + '的请求已经完成！回去找他领取奖励吧。',
      completed: (name, title) => title + ' · 已完成。' + name + '会记得你的帮助。',
      shared: (name, objective) => name + '拜托你：' + objective + '。',
      progress: (name, progress, goal, objective) => name + '的请求：' + progress + ' / ' + goal + '（' + objective + '）。',
      notFinished: (progress, goal) => '请求还没有完成：' + progress + ' / ' + goal + '。',
      reward: (name, seeds) => name + '非常开心！你获得了' + seeds + '颗星种和2点友情。',
      bond: (bond, seeds) => '羁绊 ' + bond + ' / 20 · 星种 ' + seeds,
      accept: '接受可选请求',
      completedButton: '请求已完成',
      inProgress: '请求进行中',
      anotherActive: '已有其他请求正在进行',
      turnIn: (seeds) => '提交 · +' + seeds + '颗星种',
      chooseGift: '选择礼物',
      chooseReply: '选择回复',
      chooseReplyAgain: (name) => '你今天已经对' + name + '说过这种回应了。',
      giftAgain: (name) => '你今天已经送过礼物给' + name + '了。',
      calendarUnavailable: '无法读取城镇日历，请重试。',
      chooseValidGift: '请选择有效的朋友和礼物。',
      needSeeds: (cost) => '赠送这份礼物需要' + cost + '颗星种。',
      giftLoved: (name, gift, favorite, bond) => name + '很喜欢' + gift + (favorite ? '，这正是他最喜欢的礼物之一！' : '。') + '友情 +' + bond + '。',
      giftDisliked: (name, gift) => name + '很感谢你的心意，不过' + gift + '不是他喜欢的类型。这次不会增加友情。',
      reply: (_name, kind) => ({
        listen: '你耐心听完了故事，对方很高兴你愿意倾听。',
        cheer: '你送上了鼓励，对方看起来轻松了不少。',
        joke: '你们分享了一个小笑话，一起笑了起来。'
      })[kind]
    }
  },
  hi: {
    quests: {
      tree: { title: 'पेड़ों की सरगोशी', request: (n) => n + ' पेड़ों के पास जाओ और सुनो कि पत्तों से हवा क्या कहती है।', objective: (n) => n + ' पेड़ों से मिलें' },
      flower: { title: 'फूलों की छोटी सूची', request: (n) => 'रास्ते के ' + n + ' फूलों को देखो और उनके रंग याद रखो।', objective: (n) => n + ' फूलों को देखें' },
      friend: { title: 'नए दोस्तों से मुलाकात', request: (n) => n + ' दूसरे दोस्तों को नमस्ते कहो और उनकी कोई नई बात सुनो।', objective: (n) => n + ' दूसरे दोस्तों से मिलें' },
      walk: { title: 'एक छोटी सैर', request: (n) => 'इस जगह पर ' + n + ' कदम चलो और कोई नया कोना खोजो।', objective: (n) => n + ' टाइल चलें' },
      house: { title: 'गाँव के घरों की सैर', request: (n) => n + ' घरों के पास जाओ और सोचो कि वहाँ कौन रहता होगा।', objective: (n) => n + ' घरों पर जाएँ' },
      hangout: { title: 'दोस्तों के साथ सुकून भरा समय', request: (n) => n + ' अलग-अलग दोस्तों के साथ टहलने, चाय पीने या तारे देखने का समय बिताओ।', objective: (n) => n + ' अलग-अलग दोस्तों के साथ समय बिताएँ' }
    },
    status: {
      noRequest: 'इस दोस्त का कोई अनुरोध नहीं है।',
      alreadyCompleted: 'तुम इस दोस्त का अनुरोध पहले ही पूरा कर चुके हो।',
      activeElsewhere: (name) => 'पहले ' + name + ' का अनुरोध पूरा करो, फिर दूसरा स्वीकार करना।',
      readyToCollect: (name) => name + ' का अनुरोध पूरा हो गया है। इनाम लेने वापस जाओ!',
      completed: (name, title) => title + ' · पूरा हुआ। ' + name + ' तुम्हारी मदद याद रखेगा।',
      shared: (name, objective) => name + ' ने तुमसे कहा: ' + objective + '।',
      progress: (name, progress, goal, objective) => name + ' का अनुरोध: ' + progress + ' / ' + goal + ' (' + objective + ')।',
      notFinished: (progress, goal) => 'अनुरोध अभी पूरा नहीं हुआ: ' + progress + ' / ' + goal + '।',
      reward: (name, seeds) => name + ' बहुत खुश है! तुम्हें ' + seeds + ' स्टार सीड्स और 2 दोस्ती अंक मिले।',
      bond: (bond, seeds) => 'दोस्ती ' + bond + ' / 20 · ' + seeds + ' स्टार सीड्स',
      accept: 'वैकल्पिक अनुरोध स्वीकारें',
      completedButton: 'अनुरोध पूरा हुआ',
      inProgress: 'अनुरोध जारी है',
      anotherActive: 'एक और अनुरोध पहले से चल रहा है',
      turnIn: (seeds) => 'जमा करें · +' + seeds + ' स्टार सीड्स',
      chooseGift: 'उपहार चुनें',
      chooseReply: 'जवाब चुनें',
      chooseReplyAgain: (name) => 'तुम आज ' + name + ' को ऐसा जवाब पहले ही दे चुके हो।',
      giftAgain: (name) => 'तुम आज ' + name + ' को उपहार दे चुके हो।',
      calendarUnavailable: 'शहर का कैलेंडर उपलब्ध नहीं है। कृपया फिर कोशिश करें।',
      chooseValidGift: 'कृपया सही दोस्त और उपहार चुनें।',
      needSeeds: (cost) => 'यह उपहार देने के लिए ' + cost + ' स्टार सीड्स चाहिए।',
      giftLoved: (name, gift, favorite, bond) => name + ' को ' + gift + ' बहुत पसंद आया' + (favorite ? ' — यह उनके पसंदीदा उपहारों में से एक है!' : '।') + ' दोस्ती +' + bond + '।',
      giftDisliked: (name, gift) => name + ' तुम्हारे विचार की कद्र करता है, लेकिन ' + gift + ' उनकी पसंद का नहीं है। दोस्ती अंक नहीं बढ़े।',
      reply: (_name, kind) => ({
        listen: 'तुमने उनकी बात पूरी सुनी। उन्हें अच्छा लगा कि तुमने ध्यान दिया।',
        cheer: 'तुम्हारी हौसला-अफ़ज़ाई से वे थोड़ा हल्का महसूस कर रहे हैं।',
        joke: 'तुम दोनों ने एक छोटा मज़ाक साझा किया और साथ हँसे।'
      })[kind]
    }
  },
  ko: {
    quests: {
      tree: { title: '나뭇잎의 속삭임', request: (n) => '나무 ' + n + '그루를 찾아가 바람이 잎사귀로 들려주는 이야기를 들어봐.', objective: (n) => '나무 ' + n + '그루 살펴보기' },
      flower: { title: '작은 꽃 조사', request: (n) => '길가의 꽃 ' + n + '송이를 살펴보고 저마다의 색을 기억해 줘.', objective: (n) => '꽃 ' + n + '송이 살펴보기' },
      friend: { title: '새로운 친구 만나기', request: (n) => '다른 친구 ' + n + '명에게 인사하고 새로운 이야기를 들려줘.', objective: (n) => '다른 친구 ' + n + '명 만나기' },
      walk: { title: '느긋한 산책', request: (n) => '이곳을 ' + n + '칸 걸으며 새로운 풍경을 찾아봐.', objective: (n) => n + '칸 걷기' },
      house: { title: '마을의 작은 집들', request: (n) => '집 ' + n + '채를 둘러보고 누가 살고 있을지 상상해 봐.', objective: (n) => '집 ' + n + '채 방문하기' },
      hangout: { title: '친구들과 느긋한 시간', request: (n) => '서로 다른 친구 ' + n + '명과 산책하거나 차를 마시고 별을 바라보자.', objective: (n) => '서로 다른 친구 ' + n + '명과 함께 시간 보내기' }
    },
    status: {
      noRequest: '이 친구에게는 요청이 없습니다.',
      alreadyCompleted: '이 친구의 요청은 이미 완료했어요.',
      activeElsewhere: (name) => '먼저 ' + name + '의 요청을 완료한 뒤 다른 요청을 받아 주세요.',
      readyToCollect: (name) => name + '의 요청을 완료했어요. 돌아가서 보상을 받아요!',
      completed: (name, title) => title + ' · 완료. ' + name + '은(는) 당신의 도움을 기억할 거예요.',
      shared: (name, objective) => name + '의 부탁: ' + objective + '.',
      progress: (name, progress, goal, objective) => name + '의 부탁: ' + progress + ' / ' + goal + ' (' + objective + ').',
      notFinished: (progress, goal) => '아직 부탁을 완료하지 않았어요: ' + progress + ' / ' + goal + '.',
      reward: (name, seeds) => name + '이(가) 정말 기뻐해요! 별 씨앗 ' + seeds + '개와 우정 포인트 2점을 얻었어요.',
      bond: (bond, seeds) => '유대감 ' + bond + ' / 20 · 별 씨앗 ' + seeds + '개',
      accept: '선택 요청 수락',
      completedButton: '요청 완료',
      inProgress: '요청 진행 중',
      anotherActive: '다른 요청이 이미 진행 중이에요',
      turnIn: (seeds) => '완료 보고 · 별 씨앗 +' + seeds,
      chooseGift: '선물 선택',
      chooseReply: '대답 선택',
      chooseReplyAgain: (name) => '오늘 ' + name + '에게 같은 대답을 이미 전했어요.',
      giftAgain: (name) => '오늘은 ' + name + '에게 이미 선물을 줬어요.',
      calendarUnavailable: '마을 달력을 불러올 수 없어요. 다시 시도해 주세요.',
      chooseValidGift: '친구와 선물을 올바르게 선택해 주세요.',
      needSeeds: (cost) => '이 선물을 주려면 별 씨앗 ' + cost + '개가 필요해요.',
      giftLoved: (name, gift, favorite, bond) => name + '이(가) ' + gift + '을(를) 좋아해요' + (favorite ? ' — 특히 가장 좋아하는 선물 중 하나예요!' : '.') + ' 우정 +' + bond + '.',
      giftDisliked: (name, gift) => name + '은(는) 마음은 고맙지만 ' + gift + '을(를) 좋아하지 않아요. 우정 포인트는 오르지 않았어요.',
      reply: (_name, kind) => ({
        listen: '이야기를 끝까지 들어 줘서 고마워하는 것 같아요.',
        cheer: '응원 덕분에 한결 마음이 가벼워진 것 같아요.',
        joke: '작은 농담을 나누며 둘이 함께 웃었어요.'
      })[kind]
    }
  }
};

const VIETNAMESE_COPY: AdventureCopy = {
  quests: {
    tree: { title: 'Lời thì thầm của cây', request: (n) => 'Bạn ghé thăm ' + n + ' cái cây và lắng nghe tiếng lá kể chuyện nhé.', objective: (n) => 'tương tác với ' + n + ' cây' },
    flower: { title: 'Khảo sát những bông hoa', request: (n) => 'Bạn ngắm ' + n + ' bông hoa ven đường và nhớ màu sắc của chúng nhé.', objective: (n) => 'tương tác với ' + n + ' bông hoa' },
    friend: { title: 'Làm quen bạn mới', request: (n) => 'Bạn hãy chào hỏi ' + n + ' người bạn khác và kể mình nghe chuyện mới nhé.', objective: (n) => 'chào hỏi ' + n + ' người bạn khác' },
    walk: { title: 'Một chuyến dạo chơi', request: (n) => 'Bạn đi dạo ' + n + ' bước quanh đây và khám phá một góc mới nhé.', objective: (n) => 'đi bộ ' + n + ' ô' },
    house: { title: 'Ghé thăm những mái nhà', request: (n) => 'Bạn ghé thăm ' + n + ' ngôi nhà và tưởng tượng ai đang sống ở đó nhé.', objective: (n) => 'ghé thăm ' + n + ' ngôi nhà' },
    hangout: { title: 'Dành thời gian bên bạn bè', request: (n) => 'Bạn hãy cùng ' + n + ' người bạn khác nhau đi dạo, uống trà hoặc ngắm sao nhé.', objective: (n) => 'cùng hoạt động với ' + n + ' người bạn khác nhau' }
  },
  status: {
    noRequest: 'Người bạn này chưa có lời nhờ nào.',
    alreadyCompleted: 'Bạn đã hoàn thành lời nhờ của người bạn này rồi.',
    activeElsewhere: (name) => 'Hãy hoàn thành lời nhờ của ' + name + ' trước khi nhận lời nhờ khác.',
    readyToCollect: (name) => 'Bạn đã hoàn thành lời nhờ của ' + name + '. Quay lại trò chuyện để nhận thưởng nhé!',
    completed: (name, title) => title + ' · Đã hoàn thành. ' + name + ' sẽ nhớ sự giúp đỡ của bạn.',
    shared: (name, objective) => name + ' gửi lời nhờ: ' + objective + '.',
    progress: (name, progress, goal, objective) => 'Lời nhờ của ' + name + ': ' + progress + ' / ' + goal + ' (' + objective + ').',
    notFinished: (progress, goal) => 'Bạn chưa hoàn thành lời nhờ: ' + progress + ' / ' + goal + '.',
    reward: (name, seeds) => name + ' vui lắm! Bạn nhận được ' + seeds + ' Hạt Sao và 2 điểm tình bạn.',
    bond: (bond, seeds) => 'Tình bạn ' + bond + ' / 20 · ' + seeds + ' Hạt Sao',
    accept: 'Nhận lời nhờ (tùy chọn)',
    completedButton: 'Đã hoàn thành lời nhờ',
    inProgress: 'Đang thực hiện lời nhờ',
    anotherActive: 'Bạn đang có một lời nhờ khác',
    turnIn: (seeds) => 'Báo hoàn thành · +' + seeds + ' Hạt Sao',
    chooseGift: 'Chọn quà tặng',
    chooseReply: 'Chọn cách trả lời',
    chooseReplyAgain: (name) => 'Hôm nay bạn đã chia sẻ kiểu phản hồi này với ' + name + ' rồi.',
    giftAgain: (name) => 'Hôm nay bạn đã tặng quà cho ' + name + ' rồi.',
    calendarUnavailable: 'Không thể đọc lịch trong thị trấn. Hãy thử lại nhé.',
    chooseValidGift: 'Hãy chọn một người bạn và món quà hợp lệ.',
    needSeeds: (cost) => 'Bạn cần ' + cost + ' Hạt Sao để tặng món quà này.',
    giftLoved: (name, gift, favorite, bond) => name + ' rất thích ' + gift + (favorite ? ' — đây là một trong những món quà yêu thích của bạn ấy!' : '.') + ' Tình bạn +' + bond + '.',
    giftDisliked: (name, gift) => name + ' cảm ơn tấm lòng của bạn, nhưng ' + gift + ' không hợp sở thích. Tình bạn không tăng lần này.',
    reply: (_name, kind) => ({
      listen: 'Bạn đã kiên nhẫn lắng nghe hết câu chuyện. Người bạn ấy rất vui vì được lắng nghe.',
      cheer: 'Bạn đã gửi một lời động viên. Trông người bạn ấy nhẹ nhõm hơn rồi.',
      joke: 'Hai bạn chia sẻ một câu đùa nhỏ rồi cùng bật cười.'
    })[kind]
  }
};

export function getLocalizedFriendQuest(quest: FriendQuest, language: AppLanguage): {
  title: string;
  request: string;
  objectiveLabel: string;
} {
  if (language === 'en') {
    return { title: quest.title, request: quest.request, objectiveLabel: quest.objectiveLabel };
  }
  const copy = language === 'vi' ? VIETNAMESE_COPY : INTERNATIONAL_COPY[language];
  const prompt = copy.quests[quest.target];
  return {
    title: quest.friendName + ' · ' + prompt.title,
    request: prompt.request(quest.goal),
    objectiveLabel: prompt.objective(quest.goal)
  };
}

export function localizeFriendAdventureMessage(message: string, language: AppLanguage): string {
  if (language === 'en' || !message) return message;
  const copy = language === 'vi' ? VIETNAMESE_COPY.status : INTERNATIONAL_COPY[language].status;

  const shared = message.match(/^(.+) shared a request: (.+)\.$/);
  if (shared?.[1] && shared[2]) {
    const quest = FRIEND_QUESTS.find((item) => item.friendName === shared[1]);
    const objective = quest ? getLocalizedFriendQuest(quest, language).objectiveLabel : shared[2];
    return copy.shared(shared[1], objective);
  }

  const activeElsewhere = message.match(/^Finish (.+)’s request before accepting another\.$/);
  if (activeElsewhere?.[1]) return copy.activeElsewhere(activeElsewhere[1]);

  const ready = message.match(/^(.+)’s request is ready\. Go back and talk to them to collect your reward!$/);
  if (ready?.[1]) return copy.readyToCollect(ready[1]);

  const progress = message.match(/^(.+)’s request: (\d+) \/ (\d+) \((.+)\)\.$/);
  if (progress?.[1] && progress[2] && progress[3] && progress[4]) {
    const quest = FRIEND_QUESTS.find((item) => item.friendName === progress[1]);
    const objective = quest ? getLocalizedFriendQuest(quest, language).objectiveLabel : progress[4];
    return copy.progress(progress[1], Number(progress[2]), Number(progress[3]), objective);
  }

  const notFinished = message.match(/^The request is not finished yet: (\d+) \/ (\d+)\.$/);
  if (notFinished?.[1] && notFinished[2]) return copy.notFinished(Number(notFinished[1]), Number(notFinished[2]));

  const reward = message.match(/^(.+) is delighted! You earned (\d+) Star Seeds and 2 friendship points\.$/);
  if (reward?.[1] && reward[2]) return copy.reward(reward[1], Number(reward[2]));

  const needSeeds = message.match(/^You need (\d+) Star Seeds to give this gift\.$/);
  if (needSeeds?.[1]) return copy.needSeeds(Number(needSeeds[1]));

  const dislikedGift = message.match(/^(.+) appreciates the thought, but (.+) is not really their thing\. \+0 friendship\.$/);
  if (dislikedGift?.[1] && dislikedGift[2]) {
    return copy.giftDisliked(dislikedGift[1], translate(dislikedGift[2], language));
  }

  const loved = message.match(/^(.+) loved the (.+?)( — it is one of their favorites! \+|\. \+)(\d+) friendship\.$/);
  if (loved?.[1] && loved[2] && loved[4]) {
    return copy.giftLoved(loved[1], translate(loved[2], language), loved[3]?.includes('favorites') ?? false, Number(loved[4]));
  }

  const reply = message.match(/^(.+): (You gave them time to finish their story\. They seem glad you listened\.|You shared a little encouragement\. Their shoulders look lighter already\.|You shared a small joke\. The two of you end up laughing together\.)$/);
  if (reply?.[1] && reply[2]) {
    const kind = reply[2].startsWith('You gave') ? 'listen' : reply[2].startsWith('You shared a little') ? 'cheer' : 'joke';
    return reply[1] + ': ' + copy.reply(reply[1], kind);
  }

  const repeatedReply = message.match(/^You have already shared that kind of reply with (.+)\.$/);
  if (repeatedReply?.[1]) return copy.chooseReplyAgain(repeatedReply[1]);

  const repeatedGift = message.match(/^You have already given a gift to (.+) today\.$/);
  if (repeatedGift?.[1]) return copy.giftAgain(repeatedGift[1]);

  const fixed: Record<string, string> = {
    'This friend has no available request.': copy.noRequest,
    'You have already completed this friend’s request.': copy.alreadyCompleted,
    'Choose a valid friend and gift.': copy.chooseValidGift,
    'Choose a valid reply.': copy.chooseReply,
    'The town calendar is unavailable. Please try again.': copy.calendarUnavailable
  };
  const onlineMessages: Readonly<Record<AppLanguage, Readonly<Record<string, string>>>> = {
    en: {
      'Create or upload your Player Save before interacting with residents online.': 'Create or upload your Player Save before interacting with residents online.',
      'Your gift could not be saved online. Please synchronize your Player Save and try again.': 'Your gift could not be saved online. Please synchronize your Player Save and try again.',
      'Your reply could not be saved online. Please synchronize your Player Save and try again.': 'Your reply could not be saved online. Please synchronize your Player Save and try again.',
      'A newer Player Save already exists. Sync it before interacting with residents.': 'A newer Player Save already exists. Sync it before interacting with residents.',
      'Daily social reward claimed: +2 Star Seeds.': 'Daily social reward claimed: +2 Star Seeds.',
      'Interact with three different residents before claiming this reward.': 'Interact with three different residents before claiming this reward.',
      "You have already claimed today's social reward.": "You have already claimed today's social reward.",
      'Make room in your Star Seed pouch before claiming this reward.': 'Make room in your Star Seed pouch before claiming this reward.',
      'Sign in and synchronize your Player Save to claim the online daily social reward.': 'Sign in and synchronize your Player Save to claim the online daily social reward.',
      'Create or upload your Player Save before claiming online rewards.': 'Create or upload your Player Save before claiming online rewards.',
      'Sign in and synchronize your Player Save to claim the online daily skill reward.': 'Sign in and synchronize your Player Save to claim the online daily skill reward.',
      'The daily skill reward could not be claimed. Synchronize your Player Save and try again.': 'The daily skill reward could not be claimed. Synchronize your Player Save and try again.',
      'Daily foraging reward claimed: +2 Star Seeds.': 'Daily foraging reward claimed: +2 Star Seeds.',
      'Daily crafting reward claimed: +2 Star Seeds.': 'Daily crafting reward claimed: +2 Star Seeds.',
      'Daily community reward claimed: +2 Star Seeds.': 'Daily community reward claimed: +2 Star Seeds.',
      "Complete today's foraging activity before claiming this reward.": "Complete today's foraging activity before claiming this reward.",
      "Complete today's crafting activity before claiming this reward.": "Complete today's crafting activity before claiming this reward.",
      "Complete today's community activity before claiming this reward.": "Complete today's community activity before claiming this reward.",
      "You have already claimed today's foraging reward.": "You have already claimed today's foraging reward.",
      "You have already claimed today's crafting reward.": "You have already claimed today's crafting reward.",
      "You have already claimed today's community reward.": "You have already claimed today's community reward.",
      'Daily shops reward claimed: +2 Star Seeds.': 'Daily shop reward claimed: +2 Star Seeds.',
      "Complete today's shops activity before claiming this reward.": "Complete today's shop trades before claiming this reward.",
      "You have already claimed today's shops reward.": "You have already claimed today's shop reward."
    },
    vi: {
      'Create or upload your Player Save before interacting with residents online.': 'Hãy tạo hoặc tải lên Player Save trước khi tương tác với cư dân khi online.',
      'Your gift could not be saved online. Please synchronize your Player Save and try again.': 'Không thể lưu quà tặng online. Hãy đồng bộ Player Save rồi thử lại.',
      'Your reply could not be saved online. Please synchronize your Player Save and try again.': 'Không thể lưu phản hồi online. Hãy đồng bộ Player Save rồi thử lại.',
      'A newer Player Save already exists. Sync it before interacting with residents.': 'Đã có Player Save mới hơn. Hãy đồng bộ trước khi tương tác với cư dân.',
      'Daily social reward claimed: +2 Star Seeds.': 'Đã nhận thưởng xã hội hôm nay: +2 Star Seeds.',
      'Interact with three different residents before claiming this reward.': 'Hãy tương tác với 3 cư dân khác nhau trước khi nhận thưởng.',
      "You have already claimed today's social reward.": 'Bạn đã nhận thưởng xã hội hôm nay rồi.',
      'Make room in your Star Seed pouch before claiming this reward.': 'Hãy dùng bớt Star Seeds để còn chỗ nhận thưởng.',
      'Sign in and synchronize your Player Save to claim the online daily social reward.': 'Hãy đăng nhập và đồng bộ Player Save để nhận thưởng xã hội online.',
      'Create or upload your Player Save before claiming online rewards.': 'Hãy tạo hoặc tải Player Save lên trước khi nhận thưởng online.',
      'Sign in and synchronize your Player Save to claim the online daily skill reward.': 'Hãy đăng nhập và đồng bộ Player Save để nhận thưởng nghề nghiệp online.',
      'The daily skill reward could not be claimed. Synchronize your Player Save and try again.': 'Không thể nhận thưởng nghề nghiệp. Hãy đồng bộ Player Save rồi thử lại.',
      'Daily foraging reward claimed: +2 Star Seeds.': 'Đã nhận thưởng thu thập: +2 Star Seeds.',
      'Daily crafting reward claimed: +2 Star Seeds.': 'Đã nhận thưởng chế tác: +2 Star Seeds.',
      'Daily community reward claimed: +2 Star Seeds.': 'Đã nhận thưởng cộng đồng: +2 Star Seeds.',
      "Complete today's foraging activity before claiming this reward.": 'Hãy thu thập đủ 3 điểm nguyên liệu trước khi nhận thưởng.',
      "Complete today's crafting activity before claiming this reward.": 'Hãy chế tác một món đồ hôm nay trước khi nhận thưởng.',
      "Complete today's community activity before claiming this reward.": 'Hãy tham gia lễ hội hôm nay trước khi nhận thưởng.',
      "You have already claimed today's foraging reward.": 'Bạn đã nhận thưởng thu thập hôm nay rồi.',
      "You have already claimed today's crafting reward.": 'Bạn đã nhận thưởng chế tác hôm nay rồi.',
      "You have already claimed today's community reward.": 'Bạn đã nhận thưởng cộng đồng hôm nay rồi.',
      'Daily shops reward claimed: +2 Star Seeds.': 'Đã nhận thưởng giao dịch cửa hàng: +2 Star Seeds.',
      "Complete today's shops activity before claiming this reward.": 'Hãy giao dịch tại 2 cửa hàng khác nhau hôm nay trước khi nhận thưởng.',
      "You have already claimed today's shops reward.": 'Bạn đã nhận thưởng cửa hàng hôm nay rồi.'
    },
    ja: {
      'Create or upload your Player Save before interacting with residents online.': 'オンラインで住民と交流する前に、Player Saveを作成またはアップロードしてください。',
      'Your gift could not be saved online. Please synchronize your Player Save and try again.': 'オンラインで贈り物を保存できませんでした。Player Saveを同期して再試行してください。',
      'Your reply could not be saved online. Please synchronize your Player Save and try again.': 'オンラインで返事を保存できませんでした。Player Saveを同期して再試行してください。',
      'A newer Player Save already exists. Sync it before interacting with residents.': '新しいPlayer Saveがあります。住民と交流する前に同期してください。',
      'Daily social reward claimed: +2 Star Seeds.': '今日の交流報酬を受け取りました：Star Seeds +2。',
      'Interact with three different residents before claiming this reward.': '報酬を受け取るには、異なる住民3人と交流してください。',
      "You have already claimed today's social reward.": '今日の交流報酬は受け取り済みです。',
      'Make room in your Star Seed pouch before claiming this reward.': '報酬を受け取る前にStar Seedsの所持数を減らしてください。',
      'Sign in and synchronize your Player Save to claim the online daily social reward.': 'オンライン交流報酬を受け取るにはログインしてPlayer Saveを同期してください。',
      'Create or upload your Player Save before claiming online rewards.': 'オンライン報酬を受け取る前にPlayer Saveを作成またはアップロードしてください。',
      'Sign in and synchronize your Player Save to claim the online daily skill reward.': 'オンライン職業報酬を受け取るにはログインしてPlayer Saveを同期してください。',
      'The daily skill reward could not be claimed. Synchronize your Player Save and try again.': '職業報酬を受け取れませんでした。Player Saveを同期して再試行してください。',
      'Daily foraging reward claimed: +2 Star Seeds.': '採集報酬を受け取りました：Star Seeds +2。',
      'Daily crafting reward claimed: +2 Star Seeds.': 'クラフト報酬を受け取りました：Star Seeds +2。',
      'Daily community reward claimed: +2 Star Seeds.': 'コミュニティ報酬を受け取りました：Star Seeds +2。',
      "Complete today's foraging activity before claiming this reward.": '報酬を受け取るには今日の採集を完了してください。',
      "Complete today's crafting activity before claiming this reward.": '報酬を受け取るには今日のクラフトを完了してください。',
      "Complete today's community activity before claiming this reward.": '報酬を受け取るには今日の祭りに参加してください。',
      "You have already claimed today's foraging reward.": '今日の採集報酬は受け取り済みです。',
      "You have already claimed today's crafting reward.": '今日のクラフト報酬は受け取り済みです。',
      "You have already claimed today's community reward.": '今日のコミュニティ報酬は受け取り済みです。',
      'Daily shops reward claimed: +2 Star Seeds.': '店舗取引報酬を受け取りました：Star Seeds +2。',
      "Complete today's shops activity before claiming this reward.": '報酬を受け取るには今日、別々のお店2軒で取引してください。',
      "You have already claimed today's shops reward.": '今日の店舗取引報酬は受け取り済みです。'
    },
    'zh-CN': {
      'Create or upload your Player Save before interacting with residents online.': '在线与居民互动前，请先创建或上传 Player Save。',
      'Your gift could not be saved online. Please synchronize your Player Save and try again.': '在线礼物保存失败，请同步 Player Save 后重试。',
      'Your reply could not be saved online. Please synchronize your Player Save and try again.': '在线回复保存失败，请同步 Player Save 后重试。',
      'A newer Player Save already exists. Sync it before interacting with residents.': '已有更新的 Player Save。请先同步，再与居民互动。',
      'Daily social reward claimed: +2 Star Seeds.': '已领取今日社交奖励：+2 Star Seeds。',
      'Interact with three different residents before claiming this reward.': '与三位不同居民互动后即可领取奖励。',
      "You have already claimed today's social reward.": '今日社交奖励已领取。',
      'Make room in your Star Seed pouch before claiming this reward.': '请先腾出 Star Seeds 空间再领取奖励。',
      'Sign in and synchronize your Player Save to claim the online daily social reward.': '登录并同步 Player Save 后即可领取在线每日社交奖励。',
      'Create or upload your Player Save before claiming online rewards.': '领取在线奖励前，请先创建或上传 Player Save。',
      'Sign in and synchronize your Player Save to claim the online daily skill reward.': '登录并同步 Player Save 后即可领取在线每日职业奖励。',
      'The daily skill reward could not be claimed. Synchronize your Player Save and try again.': '职业奖励领取失败，请同步 Player Save 后重试。',
      'Daily foraging reward claimed: +2 Star Seeds.': '已领取采集奖励：+2 Star Seeds。',
      'Daily crafting reward claimed: +2 Star Seeds.': '已领取制作奖励：+2 Star Seeds。',
      'Daily community reward claimed: +2 Star Seeds.': '已领取社区奖励：+2 Star Seeds。',
      "Complete today's foraging activity before claiming this reward.": '完成今日采集活动后即可领取奖励。',
      "Complete today's crafting activity before claiming this reward.": '完成今日制作活动后即可领取奖励。',
      "Complete today's community activity before claiming this reward.": '参加今日节日活动后即可领取奖励。',
      "You have already claimed today's foraging reward.": '今日采集奖励已领取。',
      "You have already claimed today's crafting reward.": '今日制作奖励已领取。',
      "You have already claimed today's community reward.": '今日社区奖励已领取。',
      'Daily shops reward claimed: +2 Star Seeds.': '已领取商店交易奖励：+2 Star Seeds。',
      "Complete today's shops activity before claiming this reward.": '今天在两家不同商店完成交易后即可领取奖励。',
      "You have already claimed today's shops reward.": '今日商店交易奖励已领取。'
    },
    hi: {
      'Create or upload your Player Save before interacting with residents online.': 'ऑनलाइन निवासियों से बातचीत करने से पहले Player Save बनाएँ या अपलोड करें।',
      'Your gift could not be saved online. Please synchronize your Player Save and try again.': 'ऑनलाइन उपहार सहेजा नहीं जा सका। Player Save सिंक करके फिर कोशिश करें।',
      'Your reply could not be saved online. Please synchronize your Player Save and try again.': 'ऑनलाइन जवाब सहेजा नहीं जा सका। Player Save सिंक करके फिर कोशिश करें।',
      'A newer Player Save already exists. Sync it before interacting with residents.': 'एक नया Player Save मौजूद है। निवासियों से बातचीत करने से पहले उसे सिंक करें।',
      'Daily social reward claimed: +2 Star Seeds.': 'आज का सामाजिक इनाम मिला: +2 Star Seeds।',
      'Interact with three different residents before claiming this reward.': 'इनाम लेने से पहले 3 अलग-अलग निवासियों से बातचीत करें।',
      "You have already claimed today's social reward.": 'आज का सामाजिक इनाम पहले ही लिया जा चुका है।',
      'Make room in your Star Seed pouch before claiming this reward.': 'इनाम लेने से पहले Star Seeds के लिए जगह बनाएँ।',
      'Sign in and synchronize your Player Save to claim the online daily social reward.': 'ऑनलाइन दैनिक सामाजिक इनाम लेने के लिए साइन इन करें और Player Save सिंक करें।',
      'Create or upload your Player Save before claiming online rewards.': 'ऑनलाइन इनाम लेने से पहले Player Save बनाएँ या अपलोड करें।',
      'Sign in and synchronize your Player Save to claim the online daily skill reward.': 'दैनिक पेशेवर इनाम लेने के लिए साइन इन करें और Player Save सिंक करें।',
      'The daily skill reward could not be claimed. Synchronize your Player Save and try again.': 'पेशेवर इनाम नहीं मिला। Player Save सिंक करके फिर कोशिश करें।',
      'Daily foraging reward claimed: +2 Star Seeds.': 'संग्रह इनाम मिला: +2 Star Seeds।',
      'Daily crafting reward claimed: +2 Star Seeds.': 'कारीगरी इनाम मिला: +2 Star Seeds।',
      'Daily community reward claimed: +2 Star Seeds.': 'समुदाय इनाम मिला: +2 Star Seeds।',
      "Complete today's foraging activity before claiming this reward.": 'इनाम लेने से पहले आज 3 संग्रह स्थान पूरे करें।',
      "Complete today's crafting activity before claiming this reward.": 'इनाम लेने से पहले आज एक वस्तु बनाएँ।',
      "Complete today's community activity before claiming this reward.": 'इनाम लेने से पहले आज के उत्सव में जाएँ।',
      "You have already claimed today's foraging reward.": 'आज का संग्रह इनाम पहले ही लिया जा चुका है।',
      "You have already claimed today's crafting reward.": 'आज का कारीगरी इनाम पहले ही लिया जा चुका है।',
      "You have already claimed today's community reward.": 'आज का समुदाय इनाम पहले ही लिया जा चुका है।',
      'Daily shops reward claimed: +2 Star Seeds.': 'दुकान व्यापार इनाम मिला: +2 Star Seeds।',
      "Complete today's shops activity before claiming this reward.": 'इनाम लेने से पहले आज 2 अलग-अलग दुकानों पर व्यापार करें।',
      "You have already claimed today's shops reward.": 'आज का दुकान व्यापार इनाम पहले ही लिया जा चुका है।'
    },
    ko: {
      'Create or upload your Player Save before interacting with residents online.': '온라인에서 주민과 교류하기 전에 Player Save를 만들거나 업로드하세요.',
      'Your gift could not be saved online. Please synchronize your Player Save and try again.': '온라인 선물을 저장하지 못했어요. Player Save를 동기화한 뒤 다시 시도하세요.',
      'Your reply could not be saved online. Please synchronize your Player Save and try again.': '온라인 답장을 저장하지 못했어요. Player Save를 동기화한 뒤 다시 시도하세요.',
      'A newer Player Save already exists. Sync it before interacting with residents.': '더 최신 Player Save가 있어요. 주민과 교류하기 전에 동기화하세요.',
      'Daily social reward claimed: +2 Star Seeds.': '오늘의 소셜 보상을 받았어요: Star Seeds +2.',
      'Interact with three different residents before claiming this reward.': '보상을 받으려면 서로 다른 주민 3명과 교류하세요.',
      "You have already claimed today's social reward.": '오늘의 소셜 보상은 이미 받았어요.',
      'Make room in your Star Seed pouch before claiming this reward.': '보상을 받기 전에 Star Seeds 보관 공간을 비워 주세요.',
      'Sign in and synchronize your Player Save to claim the online daily social reward.': '온라인 일일 소셜 보상을 받으려면 로그인하고 Player Save를 동기화하세요.',
      'Create or upload your Player Save before claiming online rewards.': '온라인 보상을 받기 전에 Player Save를 만들거나 업로드하세요.',
      'Sign in and synchronize your Player Save to claim the online daily skill reward.': '온라인 일일 직업 보상을 받으려면 로그인하고 Player Save를 동기화하세요.',
      'The daily skill reward could not be claimed. Synchronize your Player Save and try again.': '직업 보상을 받지 못했어요. Player Save를 동기화한 뒤 다시 시도하세요.',
      'Daily foraging reward claimed: +2 Star Seeds.': '채집 보상을 받았어요: Star Seeds +2.',
      'Daily crafting reward claimed: +2 Star Seeds.': '제작 보상을 받았어요: Star Seeds +2.',
      'Daily community reward claimed: +2 Star Seeds.': '커뮤니티 보상을 받았어요: Star Seeds +2.',
      "Complete today's foraging activity before claiming this reward.": '오늘 채집 활동을 완료한 뒤 보상을 받으세요.',
      "Complete today's crafting activity before claiming this reward.": '오늘 아이템을 제작한 뒤 보상을 받으세요.',
      "Complete today's community activity before claiming this reward.": '오늘 축제에 참석한 뒤 보상을 받으세요.',
      "You have already claimed today's foraging reward.": '오늘 채집 보상은 이미 받았어요.',
      "You have already claimed today's crafting reward.": '오늘 제작 보상은 이미 받았어요.',
      "You have already claimed today's community reward.": '오늘 커뮤니티 보상은 이미 받았어요.',
      'Daily shops reward claimed: +2 Star Seeds.': '상점 거래 보상을 받았어요: Star Seeds +2.',
      "Complete today's shops activity before claiming this reward.": '보상을 받으려면 오늘 서로 다른 상점 2곳에서 거래하세요.',
      "You have already claimed today's shops reward.": '오늘 상점 거래 보상은 이미 받았어요.'
    }
  };
  return fixed[message] ?? onlineMessages[language][message] ?? message;
}

export function getFriendAdventureButtonCopy(language: AppLanguage): {
  accept: string;
  completed: string;
  inProgress: string;
  anotherActive: string;
  turnIn(reward: number): string;
  bond(bond: number, seeds: number): string;
  activeElsewhere(friendName: string): string;
  completedStatus(friendName: string, title: string): string;
} {
  type ButtonStatus = Pick<AdventureCopy['status'],
    'accept' | 'completedButton' | 'inProgress' | 'anotherActive' | 'turnIn' | 'bond' | 'activeElsewhere' | 'completed'>;

  const englishStatus: ButtonStatus = {
    accept: 'Accept optional request',
    completedButton: 'Request completed',
    inProgress: 'Request in progress',
    anotherActive: 'Another request is active',
    turnIn: (reward: number) => 'Turn in · +' + reward + ' seeds',
    bond: (bond: number, seeds: number) => 'Bond ' + bond + ' / 20 · ' + seeds + ' Star Seeds',
    activeElsewhere: (name: string) => 'Finish ' + name + '’s request before accepting another.',
    completed: (name: string, title: string) => title + ' · complete. ' + name + ' remembers your help.'
  };
  const status: ButtonStatus = language === 'en'
    ? englishStatus
    : language === 'vi'
      ? VIETNAMESE_COPY.status
      : INTERNATIONAL_COPY[language].status;
  return {
    accept: status.accept,
    completed: status.completedButton,
    inProgress: status.inProgress,
    anotherActive: status.anotherActive,
    turnIn: status.turnIn,
    bond: status.bond,
    activeElsewhere: status.activeElsewhere,
    completedStatus: status.completed
  };
}
