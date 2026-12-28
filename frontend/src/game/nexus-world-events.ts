import {
  getWorldClockDate,
  getWorldClockTownDate,
  type WorldClockState,
  type WorldClockSeason
} from '../core/world-clock';
import { getWorldAtmosphere, type WorldWeather } from './world-atmosphere';
import { getNexusCityFestival, type NexusCityFestivalId, type NexusDistrictId } from './nexus-city-life';
import type { AppLanguage } from './language';
import type { NexusWorldActivityId } from './nexus-world-content';

export type NexusEventKind = 'festival' | 'market' | 'social' | 'creative' | 'nature' | 'community';
export type NexusEventRecurrence =
  | { kind: 'weekly'; weekdays: readonly number[] }
  | { kind: 'annual'; month: number; day: number };

export interface NexusWorldEventDefinition {
  id: string;
  kind: NexusEventKind;
  recurrence: NexusEventRecurrence;
  startMinute: number;
  endMinute: number;
  district: NexusDistrictId;
  activityIds: readonly NexusWorldActivityId[];
  weather?: readonly WorldWeather[];
  seasons?: readonly WorldClockSeason[];
  festivalId?: NexusCityFestivalId;
}

export interface NexusWorldEventOccurrence {
  id: string;
  eventId: string;
  kind: NexusEventKind;
  date: string;
  startMinute: number;
  endMinute: number;
  startLabel: string;
  endLabel: string;
  district: NexusDistrictId;
  activityIds: readonly NexusWorldActivityId[];
  weather: WorldWeather;
  title: string;
  description: string;
  status: 'upcoming' | 'active';
  festivalId?: NexusCityFestivalId;
}

interface EventCopy {
  title: string;
  description: string;
}
type EventCopyMap = Readonly<Record<string, EventCopy>>;
const EVENT_COPY: Readonly<Record<AppLanguage, EventCopyMap>> = Object.freeze({
  en: {
    'midweek-market': { title: 'Market Stroll', description: 'Browse rotating stalls, taste something new and help a maker with a small errand.' },
    'gardeners-circle': { title: 'Gardeners’ Circle', description: 'Share seeds, compare blooms and learn a small gardening trick together.' },
    'riverside-open-mic': { title: 'Riverside Open Mic', description: 'Bring a song, a dance or a little story to the riverside stage.' },
    'stargazing-circle': { title: 'Stargazing Circle', description: 'Look for constellations, make a wish and capture the quiet sky.' },
    'city-photo-walk': { title: 'Neighbourhood Photo Walk', description: 'Follow a friendly photo prompt and collect a postcard-worthy memory.' },
    'arcade-social-night': { title: 'Arcade Social Night', description: 'Try a rotating set of relaxed arcade and rhythm challenges.' },
    'community-cleanup': { title: 'Little Acts, Lovely Town', description: 'Give a hand around the district and leave a shared place brighter.' },
    'companion-book-club': { title: 'Companion Book Club', description: 'Read a short passage, trade thoughts and discover a resident’s favourite tale.' },
    bloomlight: { title: 'Bloomlight Gathering', description: 'A spring celebration of flowers, seed swaps and fresh beginnings.' },
    starfall: { title: 'Starfall Observatory Night', description: 'A shared evening for constellations, wishes and starlit photographs.' },
    harvest: { title: 'Harvest Market', description: 'A seasonal market for recipes, handmade keepsakes and local makers.' },
    snowglow: { title: 'Snowglow Evening', description: 'Make lanterns, share warm drinks and enjoy a gentle winter celebration.' }
  },
  vi: {
    'midweek-market': { title: 'Dạo Chợ Phố', description: 'Tham quan các quầy hàng luân phiên, nếm món mới và giúp người bán một việc nhỏ.' },
    'gardeners-circle': { title: 'Câu Lạc Bộ Làm Vườn', description: 'Trao đổi hạt giống, ngắm hoa và học một mẹo chăm cây.' },
    'riverside-open-mic': { title: 'Sân Khấu Ven Sông', description: 'Mang đến một bài hát, điệu nhảy hoặc câu chuyện nhỏ bên bờ sông.' },
    'stargazing-circle': { title: 'Hẹn Ngắm Sao', description: 'Tìm chòm sao, gửi điều ước và chụp lại bầu trời yên tĩnh.' },
    'city-photo-walk': { title: 'Dạo Phố Chụp Ảnh', description: 'Làm thử chủ đề chụp ảnh thân thiện và lưu lại một tấm bưu thiếp.' },
    'arcade-social-night': { title: 'Đêm Arcade Cùng Bạn', description: 'Thử các trò arcade và thử thách nhịp điệu nhẹ nhàng luân phiên.' },
    'community-cleanup': { title: 'Cùng Làm Đẹp Thị Trấn', description: 'Giúp một tay quanh khu phố và làm sáng bừng không gian chung.' },
    'companion-book-club': { title: 'Câu Lạc Bộ Đọc Sách', description: 'Đọc một đoạn ngắn, chia sẻ suy nghĩ và khám phá câu chuyện yêu thích của cư dân.' },
    bloomlight: { title: 'Lễ Hội Ánh Hoa', description: 'Lễ hội mùa xuân của hoa, trao đổi hạt giống và những khởi đầu mới.' },
    starfall: { title: 'Đêm Đài Quan Sát Sao Rơi', description: 'Cùng ngắm chòm sao, gửi điều ước và chụp ảnh dưới trời sao.' },
    harvest: { title: 'Phiên Chợ Mùa Gặt', description: 'Phiên chợ theo mùa với công thức nấu ăn, đồ lưu niệm thủ công và nghệ nhân.' },
    snowglow: { title: 'Đêm Hội Tuyết Sáng', description: 'Làm đèn lồng, chia sẻ đồ uống ấm và tận hưởng lễ hội mùa đông.' }
  },
  ja: {
    'midweek-market': { title: 'マーケット散策', description: '入れ替わる屋台を巡り、新しい味を楽しみ、小さなお手伝いをしましょう。' },
    'gardeners-circle': { title: 'ガーデナーズサークル', description: '種を交換し、花を見比べながら育て方のコツを共有します。' },
    'riverside-open-mic': { title: 'リバーサイドステージ', description: '歌やダンス、小さなお話を川辺のステージで披露しましょう。' },
    'stargazing-circle': { title: '星空観測会', description: '星座を探し、願いをかけ、静かな夜空を撮影します。' },
    'city-photo-walk': { title: '街角フォトウォーク', description: '写真のお題を楽しみ、絵はがきのような思い出を集めます。' },
    'arcade-social-night': { title: 'アーケード交流ナイト', description: '気軽なアーケードゲームやリズムチャレンジを楽しみます。' },
    'community-cleanup': { title: '街をちょっと素敵に', description: '街のお手伝いをして、みんなの場所をきれいにしましょう。' },
    'companion-book-club': { title: '読書クラブ', description: '短い文章を読み、感想を交換し、住民のお気に入りの物語を知ります。' },
    bloomlight: { title: 'ブルームライトの集い', description: '花や種の交換、新しい始まりを祝う春のお祭り。' },
    starfall: { title: '星降る天文台の夜', description: '星座と願い、星空の写真を楽しむ夜の集まり。' },
    harvest: { title: '収穫祭マーケット', description: 'レシピや手作りの品、地元の作り手が集まる季節の市場。' },
    snowglow: { title: 'スノーグロウの夕べ', description: 'ランタンを作り、温かい飲み物を囲む穏やかな冬のお祝い。' }
  },
  'zh-CN': {
    'midweek-market': { title: '集市漫步', description: '逛逛轮换摊位，尝尝新口味，并帮摊主完成一件小差事。' },
    'gardeners-circle': { title: '园艺交流会', description: '交换种子、欣赏花朵，一起学习园艺小技巧。' },
    'riverside-open-mic': { title: '河畔开放舞台', description: '在河边舞台献上一首歌、一段舞蹈或一个小故事。' },
    'stargazing-circle': { title: '观星小聚', description: '寻找星座、许下心愿，并拍下宁静的夜空。' },
    'city-photo-walk': { title: '街区摄影漫步', description: '跟随轻松的摄影主题，收集明信片般的回忆。' },
    'arcade-social-night': { title: '街机好友之夜', description: '体验轮换的轻松街机与节奏挑战。' },
    'community-cleanup': { title: '让街区更美好', description: '帮忙整理街区，让大家共享的地方更加明亮。' },
    'companion-book-club': { title: '好友读书会', description: '阅读一小段文字、交流想法，了解居民最喜欢的故事。' },
    bloomlight: { title: '花光集会', description: '以鲜花、种子交换和崭新开始为主题的春日庆典。' },
    starfall: { title: '流星观测之夜', description: '一起观星、许愿，并拍摄星空照片。' },
    harvest: { title: '丰收集市', description: '分享食谱、手作纪念品和本地匠人的季节市集。' },
    snowglow: { title: '雪辉之夜', description: '制作灯笼、分享热饮，享受温馨的冬日庆典。' }
  },
  hi: {
    'midweek-market': { title: 'बाज़ार की सैर', description: 'बदलते स्टॉल देखें, नया स्वाद चखें और किसी दुकानदार की छोटी मदद करें।' },
    'gardeners-circle': { title: 'माली मंडली', description: 'बीज बाँटें, फूलों की तुलना करें और बागवानी की छोटी तरकीब सीखें।' },
    'riverside-open-mic': { title: 'नदी किनारे खुला मंच', description: 'नदी किनारे मंच पर गीत, नृत्य या छोटी कहानी पेश करें।' },
    'stargazing-circle': { title: 'तारों को निहारने की शाम', description: 'तारामंडल खोजें, इच्छा माँगें और शांत आकाश की तस्वीर लें।' },
    'city-photo-walk': { title: 'शहर की फोटो सैर', description: 'एक मज़ेदार फोटो संकेत पूरा करें और पोस्टकार्ड जैसी याद सहेजें।' },
    'arcade-social-night': { title: 'आर्केड दोस्तों की रात', description: 'बदलते हल्के आर्केड और रिदम खेल आज़माएँ।' },
    'community-cleanup': { title: 'मिलकर शहर सँवारें', description: 'इलाके में मदद करें और साझा जगह को और सुंदर बनाएँ।' },
    'companion-book-club': { title: 'दोस्तों का पुस्तक क्लब', description: 'एक छोटा अंश पढ़ें, विचार बाँटें और निवासी की पसंदीदा कहानी जानें।' },
    bloomlight: { title: 'ब्लूमलाइट उत्सव', description: 'फूलों, बीजों के आदान-प्रदान और नई शुरुआत का वसंत उत्सव।' },
    starfall: { title: 'स्टारफॉल वेधशाला की रात', description: 'तारों को देखें, इच्छाएँ माँगें और आकाश की तस्वीरें लें।' },
    harvest: { title: 'फसल बाज़ार', description: 'व्यंजनों, हस्तनिर्मित यादगारों और स्थानीय कारीगरों का मौसमी बाज़ार।' },
    snowglow: { title: 'स्नोग्लो संध्या', description: 'लालटेन बनाएँ, गर्म पेय बाँटें और सर्दियों का उत्सव मनाएँ।' }
  },
  ko: {
    'midweek-market': { title: '시장 산책', description: '새롭게 바뀐 노점을 둘러보고, 새로운 음식을 맛보고, 작은 심부름을 도와주세요.' },
    'gardeners-circle': { title: '정원사 모임', description: '씨앗을 나누고 꽃을 비교하며 소소한 재배 요령을 배워요.' },
    'riverside-open-mic': { title: '강변 오픈 스테이지', description: '강가 무대에서 노래나 춤, 짧은 이야기를 들려주세요.' },
    'stargazing-circle': { title: '별 구경 모임', description: '별자리를 찾고 소원을 빌며 고요한 밤하늘을 담아보세요.' },
    'city-photo-walk': { title: '동네 사진 산책', description: '가벼운 사진 주제를 따라 엽서 같은 추억을 모아요.' },
    'arcade-social-night': { title: '아케이드 친구의 밤', description: '편안한 아케이드와 리듬 도전을 즐겨보세요.' },
    'community-cleanup': { title: '함께 가꾸는 마을', description: '동네를 도와 모두의 공간을 더 아름답게 만들어요.' },
    'companion-book-club': { title: '친구 독서 모임', description: '짧은 글을 읽고 생각을 나누며 주민이 좋아하는 이야기를 알아가요.' },
    bloomlight: { title: '블룸라이트 모임', description: '꽃과 씨앗 나눔, 새로운 시작을 기념하는 봄 축제예요.' },
    starfall: { title: '별똥별 천문대의 밤', description: '별을 보고 소원을 빌며 별빛 사진을 남기는 밤이에요.' },
    harvest: { title: '수확 시장', description: '요리법과 수공예 기념품, 지역 장인이 함께하는 계절 장터예요.' },
    snowglow: { title: '스노글로 저녁 축제', description: '등불을 만들고 따뜻한 음료를 나누는 포근한 겨울 축제예요.' }
  }
});

export const NEXUS_WORLD_EVENT_DEFINITIONS: readonly NexusWorldEventDefinition[] = Object.freeze([
  { id: 'midweek-market', kind: 'market', recurrence: { kind: 'weekly', weekdays: [3, 6] }, startMinute: 540, endMinute: 1080, district: 'market-street', activityIds: ['browse-shops', 'taste-street-food', 'deliver-parcel', 'visit-hidden-shop'] },
  { id: 'gardeners-circle', kind: 'nature', recurrence: { kind: 'weekly', weekdays: [6] }, startMinute: 480, endMinute: 660, district: 'meadow-homes', activityIds: ['tend-worldseed', 'crossbreed-worldseed', 'flower-arrangement', 'butterfly-watch'], seasons: ['spring', 'summer', 'autumn'] },
  { id: 'riverside-open-mic', kind: 'social', recurrence: { kind: 'weekly', weekdays: [5] }, startMinute: 1080, endMinute: 1260, district: 'riverside-district', activityIds: ['karaoke', 'dance-together', 'duet-performance', 'photo-walk'], weather: ['sunny', 'breezy', 'cloudy'] },
  { id: 'stargazing-circle', kind: 'nature', recurrence: { kind: 'weekly', weekdays: [2, 6] }, startMinute: 1200, endMinute: 1380, district: 'observatory-hill', activityIds: ['stargazing', 'collect-postcards', 'write-a-letter'], weather: ['sunny', 'breezy', 'cloudy'] },
  { id: 'city-photo-walk', kind: 'creative', recurrence: { kind: 'weekly', weekdays: [0] }, startMinute: 960, endMinute: 1080, district: 'central-atrium', activityIds: ['photo-walk', 'fashion-lookbook', 'reaction-photo'], weather: ['sunny', 'breezy', 'cloudy', 'misty'] },
  { id: 'arcade-social-night', kind: 'social', recurrence: { kind: 'weekly', weekdays: [5] }, startMinute: 1080, endMinute: 1320, district: 'market-street', activityIds: ['arcade-round', 'board-game', 'dance-together', 'short-clip-remix'] },
  { id: 'community-cleanup', kind: 'community', recurrence: { kind: 'weekly', weekdays: [0] }, startMinute: 540, endMinute: 660, district: 'whispering-woods', activityIds: ['community-cleanup', 'tend-worldseed', 'echo-creature-care'], seasons: ['spring', 'summer', 'autumn'] },
  { id: 'companion-book-club', kind: 'social', recurrence: { kind: 'weekly', weekdays: [2] }, startMinute: 1020, endMinute: 1140, district: 'observatory-hill', activityIds: ['read-together', 'write-a-letter', 'board-game'] },

  { id: 'bloomlight', kind: 'festival', recurrence: { kind: 'annual', month: 3, day: 20 }, startMinute: 600, endMinute: 1080, district: 'meadow-homes', activityIds: ['flower-arrangement', 'tend-worldseed', 'crossbreed-worldseed', 'photo-walk'], festivalId: 'bloomlight', seasons: ['spring'] },
  { id: 'starfall', kind: 'festival', recurrence: { kind: 'annual', month: 6, day: 21 }, startMinute: 1080, endMinute: 1380, district: 'observatory-hill', activityIds: ['stargazing', 'collect-postcards', 'duet-performance', 'photo-walk'], festivalId: 'starfall', seasons: ['summer'] },
  { id: 'harvest', kind: 'festival', recurrence: { kind: 'annual', month: 9, day: 22 }, startMinute: 600, endMinute: 1080, district: 'market-street', activityIds: ['taste-street-food', 'baking-contest', 'craft-furniture', 'deliver-parcel'], festivalId: 'harvest', seasons: ['autumn'] },
  { id: 'snowglow', kind: 'festival', recurrence: { kind: 'annual', month: 12, day: 20 }, startMinute: 1020, endMinute: 1320, district: 'central-atrium', activityIds: ['flower-arrangement', 'dance-together', 'photo-walk', 'tea-at-home'], festivalId: 'snowglow', seasons: ['winter'] }
]);

export interface NexusFestivalProgrammeStep {
  id: string;
  activityId: NexusWorldActivityId;
  titleKey: string;
  optional: boolean;
}

const FESTIVAL_PROGRAMMES: Readonly<Record<NexusCityFestivalId, readonly NexusFestivalProgrammeStep[]>> = Object.freeze({
  bloomlight: [
    { id: 'seed-exchange', activityId: 'crossbreed-worldseed', titleKey: 'festival.bloomlight.seedExchange', optional: false },
    { id: 'flower-workshop', activityId: 'flower-arrangement', titleKey: 'festival.bloomlight.flowerWorkshop', optional: false },
    { id: 'garden-photo', activityId: 'photo-walk', titleKey: 'festival.bloomlight.photoMemory', optional: true },
    { id: 'garden-walk', activityId: 'stroll-together', titleKey: 'festival.bloomlight.gardenWalk', optional: true }
  ],
  starfall: [
    { id: 'constellation-search', activityId: 'hidden-object-hunt', titleKey: 'festival.starfall.constellations', optional: false },
    { id: 'wish-letter', activityId: 'write-a-letter', titleKey: 'festival.starfall.wishLetter', optional: false },
    { id: 'night-photo', activityId: 'photo-walk', titleKey: 'festival.starfall.nightPhoto', optional: true },
    { id: 'duet-under-stars', activityId: 'duet-performance', titleKey: 'festival.starfall.duet', optional: true }
  ],
  harvest: [
    { id: 'seasonal-tasting', activityId: 'taste-street-food', titleKey: 'festival.harvest.tasting', optional: false },
    { id: 'baking-table', activityId: 'baking-contest', titleKey: 'festival.harvest.baking', optional: false },
    { id: 'handmade-gift', activityId: 'craft-furniture', titleKey: 'festival.harvest.handmade', optional: true },
    { id: 'market-postcard', activityId: 'collect-postcards', titleKey: 'festival.harvest.postcard', optional: true }
  ],
  snowglow: [
    { id: 'lantern-craft', activityId: 'flower-arrangement', titleKey: 'festival.snowglow.lantern', optional: false },
    { id: 'warm-tea', activityId: 'tea-at-home', titleKey: 'festival.snowglow.tea', optional: false },
    { id: 'winter-dance', activityId: 'dance-together', titleKey: 'festival.snowglow.dance', optional: true },
    { id: 'lantern-photo', activityId: 'photo-walk', titleKey: 'festival.snowglow.photo', optional: true }
  ]
});

export function getNexusFestivalProgramme(festivalId: NexusCityFestivalId): readonly NexusFestivalProgrammeStep[] {
  return FESTIVAL_PROGRAMMES[festivalId].map((step) => ({ ...step }));
}

function dateAtUtcNoon(townDate: string): Date {
  return new Date(townDate + 'T12:00:00.000Z');
}

function addTownDays(townDate: string, days: number): string {
  const date = dateAtUtcNoon(townDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatTime(minute: number): string {
  return String(Math.floor(minute / 60)).padStart(2, '0') + ':' +
    String(minute % 60).padStart(2, '0');
}

function isRecurringOnDate(definition: NexusWorldEventDefinition, townDate: string): boolean {
  const date = dateAtUtcNoon(townDate);
  if (definition.recurrence.kind === 'weekly') {
    return definition.recurrence.weekdays.includes(date.getUTCDay());
  }
  return date.getUTCMonth() + 1 === definition.recurrence.month &&
    date.getUTCDate() === definition.recurrence.day;
}

function getTownDateWeather(townDate: string): WorldWeather {
  const noon = dateAtUtcNoon(townDate);
  return getWorldAtmosphere(noon, 'nexus-city', 'utc').weather;
}

/** Read-only, deterministic agenda. It never creates rewards or changes player saves. */
export function getNexusWorldEvents(
  clock: WorldClockState,
  days = 14,
  language: AppLanguage = 'en'
): readonly NexusWorldEventOccurrence[] {
  if (!Number.isInteger(days) || days < 1 || days > 30) {
    throw new RangeError('Nexus event outlook must be between one and thirty days.');
  }

  const townDate = getWorldClockTownDate(clock);
  const localNow = new Date(getWorldClockDate(clock).getTime() + 7 * 60 * 60_000);
  const currentMinute = localNow.getUTCHours() * 60 + localNow.getUTCMinutes();
  const results: NexusWorldEventOccurrence[] = [];

  for (let offset = 0; offset < days; offset += 1) {
    const date = addTownDays(townDate, offset);
    const dateInstant = dateAtUtcNoon(date);
    const weather = getTownDateWeather(date);
    const season = getWorldAtmosphere(dateInstant, 'nexus-city', 'utc').season;
    const dayEvents = NEXUS_WORLD_EVENT_DEFINITIONS.filter((definition) =>
      isRecurringOnDate(definition, date) &&
      (!definition.seasons || definition.seasons.includes(season)) &&
      (!definition.weather || definition.weather.includes(weather)) &&
      (!definition.festivalId || getNexusCityFestival(dateInstant)?.id === definition.festivalId)
    );

    for (const definition of dayEvents) {
      if (offset === 0 && definition.endMinute <= currentMinute) continue;
      const copy = EVENT_COPY[language][definition.id] ?? EVENT_COPY.en[definition.id]!;
      results.push({
        id: definition.id + ':' + date,
        eventId: definition.id,
        kind: definition.kind,
        date,
        startMinute: definition.startMinute,
        endMinute: definition.endMinute,
        startLabel: formatTime(definition.startMinute),
        endLabel: formatTime(definition.endMinute),
        district: definition.district,
        activityIds: [...definition.activityIds],
        weather,
        title: copy.title,
        description: copy.description,
        status: offset > 0 || currentMinute < definition.startMinute ? 'upcoming' : 'active',
        ...(definition.festivalId ? { festivalId: definition.festivalId } : {})
      });
    }
  }

  return results.sort((left, right) =>
    left.date.localeCompare(right.date) ||
    left.startMinute - right.startMinute ||
    left.id.localeCompare(right.id)
  );
}
