import type { AppLanguage } from './language';
import {
  getWorldClockDate,
  getWorldClockTownDate,
  type WorldClockState
} from '../core/world-clock';
import {
  getNexusCityBirthdaysOnDate,
  getNexusCityFestival,
  getNexusCityResidentPositions,
  NEXUS_CITY_DISTRICTS,
  type NexusDistrictId
} from './nexus-city-life';
import { getWorldCharacter } from './world-characters';
import { NEXUS_CITY_RESIDENT_IDS } from './nexus-city-life';

export type NexusDailyActivityCategory = 'social' | 'explore' | 'cozy';
export type NexusDailyActivityId =
  | 'greet-resident'
  | 'share-hangout'
  | 'kind-reply'
  | 'visit-districts'
  | 'stroll'
  | 'visit-homes'
  | 'gather-materials'
  | 'picnic'
  | 'tea-date'
  | 'stargazing'
  | 'photo'
  | 'browse-shops'
  | 'dance'
  | 'tend-garden'
  | 'workshop-production'
  | 'celebrate-birthday'
  | 'attend-festival';

export interface NexusDailyActivityWaypoint {
  x: number;
  y: number;
  districtId: NexusDistrictId;
}

export interface NexusDailyActivity {
  id: string;
  activityId: NexusDailyActivityId;
  category: NexusDailyActivityCategory | 'event';
  title: string;
  description: string;
  goal: number;
  targetNpcId?: string;
  targetNpcName?: string;
  eventId?: string;
}

type CoreActivityId = Exclude<NexusDailyActivityId, 'celebrate-birthday' | 'attend-festival' | 'photo'>;

export interface NexusDailyActivityBoard {
  schemaVersion: 1;
  townDate: string;
  title: string;
  subtitle: string;
  activities: NexusDailyActivity[];
  /** Suggestions are not reward claims. Rewards require a server-authoritative clock and claim endpoint. */
  rewardClaimsEnabled: false;
}

interface ActivityTemplate {
  id: CoreActivityId;
  category: NexusDailyActivityCategory;
  goal: number;
  targetResident?: boolean;
}

const SOCIAL_ACTIVITIES: readonly ActivityTemplate[] = [
  { id: 'greet-resident', category: 'social', goal: 1, targetResident: true },
  { id: 'share-hangout', category: 'social', goal: 1 },
  { id: 'kind-reply', category: 'social', goal: 1 }
];

const EXPLORATION_ACTIVITIES: readonly ActivityTemplate[] = [
  { id: 'visit-districts', category: 'explore', goal: 2 },
  { id: 'stroll', category: 'explore', goal: 8 },
  { id: 'visit-homes', category: 'explore', goal: 2 },
  { id: 'gather-materials', category: 'explore', goal: 3 }
];

const COZY_ACTIVITIES: readonly ActivityTemplate[] = [
  { id: 'picnic', category: 'cozy', goal: 1 },
  { id: 'tea-date', category: 'cozy', goal: 1 },
  { id: 'stargazing', category: 'cozy', goal: 1 },
  { id: 'browse-shops', category: 'cozy', goal: 2 },
  { id: 'dance', category: 'cozy', goal: 1 },
  { id: 'tend-garden', category: 'cozy', goal: 1 },
  { id: 'workshop-production', category: 'cozy', goal: 1 }
];

type ActivityCopy = { title: (name: string) => string; description: (name: string) => string };
type EventCopy = { title: (name: string) => string; description: (name: string) => string };
interface DailyBoardCopy {
  title: string;
  subtitle: string;
  activities: Record<CoreActivityId, ActivityCopy>;
  birthday: EventCopy;
  festival: EventCopy;
}

const COPY: Readonly<Record<AppLanguage, DailyBoardCopy>> = {
  en: {
    title: 'Today in Nexus City',
    subtitle: 'A few gentle ideas for making the most of town life.',
    activities: {
      'greet-resident': { title: (name) => 'Say hello to ' + name, description: (name) => 'Find ' + name + ' around town and share a friendly greeting.' },
      'share-hangout': { title: () => 'Spend time with a friend', description: () => 'Choose a relaxed activity and enjoy a little company.' },
      'kind-reply': { title: () => 'Share a thoughtful reply', description: () => 'Listen, encourage someone or share a small joke.' },
      'visit-districts': { title: () => 'Explore two districts', description: () => 'Wander through two different parts of Nexus City.' },
      stroll: { title: () => 'Take a relaxed stroll', description: () => 'Walk eight tiles at your own pace. There is no need to rush.' },
      'visit-homes': { title: () => 'Visit two homes', description: () => 'Look around two homes and notice the small details.' },
      'gather-materials': { title: () => 'Gather a few materials', description: () => 'Collect any three useful materials while exploring.' },
      picnic: { title: () => 'Enjoy a little picnic', description: () => 'Share a picnic and take a quiet break outdoors.' },
      'tea-date': { title: () => 'Share a tea date', description: () => 'Invite a friend for a warm cup of tea and a chat.' },
      stargazing: { title: () => 'Watch the stars', description: () => 'Find a peaceful spot and enjoy the night sky.' },
      'browse-shops': { title: () => 'Visit a couple of shops', description: () => 'Browse two different town shops and see what is in stock.' },
      dance: { title: () => 'Dance to a favorite tune', description: () => 'Share a dance and let the town feel a little livelier.' },
      'tend-garden': { title: () => 'Care for something growing', description: () => 'Spend a moment tending a garden or checking on a planter.' },
      'workshop-production': { title: () => 'Make something at a workshop', description: () => 'Make one item at a town workshop.' }
    },
    birthday: { title: (name) => 'Celebrate ' + name + "'s birthday", description: (name) => 'Find ' + name + ' and share a birthday wish.' },
    festival: { title: () => 'Join today’s town festival', description: () => 'Visit the festival district and enjoy the seasonal gathering.' }
  },
  vi: {
    title: 'Hôm nay ở Nexus City',
    subtitle: 'Một vài gợi ý nhẹ nhàng để tận hưởng cuộc sống trong thị trấn.',
    activities: {
      'greet-resident': { title: (name) => 'Chào hỏi ' + name, description: (name) => 'Tìm ' + name + ' trong thị trấn và gửi một lời chào thân thiện nhé.' },
      'share-hangout': { title: () => 'Dành thời gian bên một người bạn', description: () => 'Chọn một hoạt động thư giãn và tận hưởng chút thời gian bên nhau.' },
      'kind-reply': { title: () => 'Gửi một lời hồi đáp chân thành', description: () => 'Lắng nghe, động viên hoặc chia sẻ một câu đùa nho nhỏ.' },
      'visit-districts': { title: () => 'Khám phá hai khu vực', description: () => 'Dạo quanh hai khu vực khác nhau của Nexus City.' },
      stroll: { title: () => 'Đi dạo thong thả', description: () => 'Đi bộ tám ô theo nhịp độ của bạn. Không cần phải vội.' },
      'visit-homes': { title: () => 'Ghé thăm hai ngôi nhà', description: () => 'Tham quan hai ngôi nhà và để ý những chi tiết nhỏ.' },
      'gather-materials': { title: () => 'Thu thập một ít vật liệu', description: () => 'Thu thập ba vật liệu hữu ích trong lúc khám phá.' },
      picnic: { title: () => 'Cùng đi picnic', description: () => 'Chia sẻ một buổi picnic và nghỉ ngơi ngoài trời.' },
      'tea-date': { title: () => 'Cùng hẹn hò uống trà', description: () => 'Mời một người bạn uống trà ấm và trò chuyện nhé.' },
      stargazing: { title: () => 'Cùng ngắm sao', description: () => 'Tìm một nơi yên bình và tận hưởng bầu trời đêm.' },
      'browse-shops': { title: () => 'Ghé thăm hai cửa hàng', description: () => 'Ghé hai cửa hàng khác nhau và xem các mặt hàng trong ngày.' },
      dance: { title: () => 'Cùng nhảy theo điệu nhạc', description: () => 'Chia sẻ một điệu nhảy để thị trấn thêm rộn ràng.' },
      'tend-garden': { title: () => 'Chăm sóc mầm cây', description: () => 'Dành chút thời gian chăm vườn hoặc kiểm tra chậu cây.' },
      'workshop-production': { title: () => 'Chế tạo tại xưởng', description: () => 'Chế tạo một món đồ tại xưởng của thị trấn nhé.' }
    },
    birthday: { title: (name) => 'Mừng sinh nhật ' + name, description: (name) => 'Tìm ' + name + ' và gửi một lời chúc sinh nhật nhé.' },
    festival: { title: () => 'Tham gia lễ hội hôm nay', description: () => 'Ghé khu vực lễ hội và tận hưởng buổi gặp gỡ theo mùa.' }
  },
  ja: {
    title: '今日のNexus City',
    subtitle: '街での暮らしを楽しむための小さなアイデア。',
    activities: {
      'greet-resident': { title: (name) => name + 'に挨拶する', description: (name) => '街で' + name + 'を見つけて、気軽に挨拶しよう。' },
      'share-hangout': { title: () => '友だちと過ごす', description: () => '好きなリラックスできる活動を選んで、一緒の時間を楽しもう。' },
      'kind-reply': { title: () => '心のこもった返事をする', description: () => '話を聞いたり、励ましたり、小さな冗談を交わそう。' },
      'visit-districts': { title: () => '二つの地区を探索する', description: () => 'Nexus Cityの異なる二つの地区を歩いてみよう。' },
      stroll: { title: () => 'のんびり散歩する', description: () => '自分のペースで8マス歩こう。急ぐ必要はないよ。' },
      'visit-homes': { title: () => '二軒の家を訪ねる', description: () => '二軒の家を見て、小さなこだわりを見つけよう。' },
      'gather-materials': { title: () => '素材を少し集める', description: () => '探索しながら役立つ素材を3つ集めよう。' },
      picnic: { title: () => '小さなピクニック', description: () => 'ピクニックを楽しみ、外でゆっくり休もう。' },
      'tea-date': { title: () => 'お茶デートをする', description: () => '友だちを誘って温かいお茶を飲みながら話そう。' },
      stargazing: { title: () => '星空を眺める', description: () => '静かな場所を見つけて夜空を楽しもう。' },
      'browse-shops': { title: () => 'お店を二軒見て回る', description: () => '街の異なる二軒のお店を訪れて、品ぞろえを見てみよう。' },
      dance: { title: () => '好きな曲に合わせて踊る', description: () => '一緒に踊って、街を少し賑やかにしよう。' },
      'tend-garden': { title: () => '植物の世話をする', description: () => '庭の手入れをしたり、プランターを確認したりしよう。' },
      'workshop-production': { title: () => '工房でものづくり', description: () => '街の工房でアイテムを一つ作ろう。' }
    },
    birthday: { title: (name) => name + 'の誕生日を祝う', description: (name) => name + 'を探して誕生日のお祝いを伝えよう。' },
    festival: { title: () => '今日の街のお祭りに参加する', description: () => 'お祭りの地区を訪れて、季節の集まりを楽しもう。' }
  },
  'zh-CN': {
    title: '今天的 Nexus City',
    subtitle: '几件轻松的小事，让今天的城镇生活更有趣。',
    activities: {
      'greet-resident': { title: (name) => '向' + name + '打招呼', description: (name) => '在城镇里找到' + name + '，友好地问声好。' },
      'share-hangout': { title: () => '和朋友共度时光', description: () => '挑选一项轻松的活动，享受彼此陪伴。' },
      'kind-reply': { title: () => '给出暖心的回应', description: () => '认真倾听、鼓励朋友，或分享一个小笑话。' },
      'visit-districts': { title: () => '探索两个街区', description: () => '漫步探索 Nexus City 的两个不同区域。' },
      stroll: { title: () => '悠闲地散散步', description: () => '按照自己的节奏走八格，不必着急。' },
      'visit-homes': { title: () => '拜访两间小屋', description: () => '参观两间小屋，留意其中的小细节。' },
      'gather-materials': { title: () => '收集一些材料', description: () => '探索途中收集三份实用材料。' },
      picnic: { title: () => '来一场小野餐', description: () => '一起分享野餐，在户外放松片刻。' },
      'tea-date': { title: () => '约朋友喝茶', description: () => '邀请一位朋友喝杯热茶，聊聊天吧。' },
      stargazing: { title: () => '一起看星星', description: () => '找个安静的地方，好好欣赏夜空。' },
      'browse-shops': { title: () => '逛逛两家商店', description: () => '去镇上两家不同的商店看看今日的商品。' },
      dance: { title: () => '随着喜欢的旋律起舞', description: () => '一起跳支舞，让城镇变得更热闹。' },
      'tend-garden': { title: () => '照料正在生长的植物', description: () => '花点时间打理花园或看看种植箱。' },
      'workshop-production': { title: () => '在工坊制作物品', description: () => '在城镇工坊制作一件物品。' }
    },
    birthday: { title: (name) => '庆祝' + name + '的生日', description: (name) => '找到' + name + '，送上一句生日祝福。' },
    festival: { title: () => '参加今天的城镇庆典', description: () => '前往庆典所在的区域，享受季节聚会。' }
  },
  hi: {
    title: 'आज Nexus City में',
    subtitle: 'शहर के जीवन का आनंद लेने के लिए कुछ आसान सुझाव।',
    activities: {
      'greet-resident': { title: (name) => name + ' को नमस्ते कहें', description: (name) => 'शहर में ' + name + ' को ढूँढ़ें और दोस्ताना अभिवादन करें।' },
      'share-hangout': { title: () => 'किसी दोस्त के साथ समय बिताएँ', description: () => 'कोई आरामदायक गतिविधि चुनें और साथ का आनंद लें।' },
      'kind-reply': { title: () => 'दिल से जवाब दें', description: () => 'ध्यान से सुनें, हौसला बढ़ाएँ या एक छोटा मज़ाक साझा करें।' },
      'visit-districts': { title: () => 'दो इलाकों की सैर करें', description: () => 'Nexus City के दो अलग-अलग हिस्सों में घूमें।' },
      stroll: { title: () => 'आराम से टहलें', description: () => 'अपनी गति से आठ टाइल चलें। जल्दी करने की ज़रूरत नहीं।' },
      'visit-homes': { title: () => 'दो घरों में जाएँ', description: () => 'दो घर देखें और उनकी छोटी-छोटी बातों पर ध्यान दें।' },
      'gather-materials': { title: () => 'कुछ सामग्री इकट्ठा करें', description: () => 'घूमते हुए तीन उपयोगी सामग्री इकट्ठा करें।' },
      picnic: { title: () => 'छोटी-सी पिकनिक करें', description: () => 'मिलकर पिकनिक मनाएँ और बाहर थोड़ा आराम करें।' },
      'tea-date': { title: () => 'चाय पर मिलें', description: () => 'किसी दोस्त को गर्म चाय और बातचीत के लिए बुलाएँ।' },
      stargazing: { title: () => 'तारे देखें', description: () => 'कोई शांत जगह ढूँढ़ें और रात के आकाश का आनंद लें।' },
      'browse-shops': { title: () => 'दो दुकानों पर जाएँ', description: () => 'शहर की दो अलग-अलग दुकानों पर जाकर उपलब्ध सामान देखें।' },
      dance: { title: () => 'पसंदीदा धुन पर नाचें', description: () => 'साथ में नाचें और शहर को थोड़ा और जीवंत बनाएँ।' },
      'tend-garden': { title: () => 'पौधों की देखभाल करें', description: () => 'बगीचे को सँवारें या पौधों के गमले देखें।' },
      'workshop-production': { title: () => 'कार्यशाला में कुछ बनाएँ', description: () => 'शहर की कार्यशाला में एक वस्तु बनाएँ।' }
    },
    birthday: { title: (name) => name + ' का जन्मदिन मनाएँ', description: (name) => name + ' को ढूँढ़ें और जन्मदिन की शुभकामनाएँ दें।' },
    festival: { title: () => 'आज के नगर उत्सव में शामिल हों', description: () => 'उत्सव वाले इलाके में जाएँ और मौसम का जश्न मनाएँ।' }
  },
  ko: {
    title: '오늘의 Nexus City',
    subtitle: '마을 생활을 더 즐겁게 만들어 줄 소소한 아이디어.',
    activities: {
      'greet-resident': { title: (name) => name + '에게 인사하기', description: (name) => '마을에서 ' + name + '을(를) 찾아 반갑게 인사해 보세요.' },
      'share-hangout': { title: () => '친구와 함께 시간 보내기', description: () => '편안한 활동을 골라 서로의 시간을 즐겨 보세요.' },
      'kind-reply': { title: () => '따뜻한 답장 건네기', description: () => '이야기를 듣고 응원하거나 작은 농담을 나눠 보세요.' },
      'visit-districts': { title: () => '두 구역 탐험하기', description: () => 'Nexus City의 서로 다른 두 구역을 천천히 둘러보세요.' },
      stroll: { title: () => '느긋하게 산책하기', description: () => '서두르지 말고 자신의 속도로 여덟 칸 걸어 보세요.' },
      'visit-homes': { title: () => '집 두 곳 방문하기', description: () => '집 두 곳을 둘러보며 작은 디테일을 발견해 보세요.' },
      'gather-materials': { title: () => '재료 조금 모으기', description: () => '탐험하면서 유용한 재료 세 가지를 모아 보세요.' },
      picnic: { title: () => '작은 소풍 즐기기', description: () => '함께 피크닉을 즐기며 야외에서 잠시 쉬어 보세요.' },
      'tea-date': { title: () => '차 데이트 즐기기', description: () => '친구를 초대해 따뜻한 차를 마시며 이야기해 보세요.' },
      stargazing: { title: () => '별 바라보기', description: () => '조용한 장소를 찾아 밤하늘을 즐겨 보세요.' },
      'browse-shops': { title: () => '상점 두 곳 둘러보기', description: () => '마을의 서로 다른 상점 두 곳을 방문해 오늘의 상품을 살펴보세요.' },
      dance: { title: () => '좋아하는 음악에 맞춰 춤추기', description: () => '함께 춤추며 마을에 활기를 더해 보세요.' },
      'tend-garden': { title: () => '자라는 식물 돌보기', description: () => '정원을 가꾸거나 화분을 살펴보는 시간을 가져 보세요.' },
      'workshop-production': { title: () => '공방에서 제작하기', description: () => '마을 작업장에서 아이템 하나를 제작해 보세요.' }
    },
    birthday: { title: (name) => name + '의 생일 축하하기', description: (name) => name + '을(를) 찾아 생일 인사를 전해 보세요.' },
    festival: { title: () => '오늘의 마을 축제에 참여하기', description: () => '축제 구역을 찾아 계절 모임을 즐겨 보세요.' }
  }
};

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getTownDayOrdinal(townDate: string): number {
  const timestamp = Date.parse(townDate + 'T00:00:00.000Z');
  if (!Number.isFinite(timestamp)) throw new Error('Town date is invalid.');
  return Math.floor(timestamp / 86_400_000);
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function selectDailyTemplate(
  templates: readonly ActivityTemplate[],
  townDate: string,
  category: NexusDailyActivityCategory
): ActivityTemplate {
  const ordinal = getTownDayOrdinal(townDate);
  const offset = stableHash('nexus-daily-' + category) % templates.length;
  return templates[positiveModulo(ordinal + offset, templates.length)]!;
}

function buildActivity(
  template: ActivityTemplate,
  townDate: string,
  language: AppLanguage
): NexusDailyActivity {
  const copy = COPY[language].activities[template.id];
  const targetNpcId = template.targetResident
    ? NEXUS_CITY_RESIDENT_IDS[positiveModulo(
        getTownDayOrdinal(townDate) + stableHash(template.id),
        NEXUS_CITY_RESIDENT_IDS.length
      )]
    : undefined;
  const targetNpcName = targetNpcId ? getWorldCharacter(targetNpcId).name : undefined;
  return {
    id: 'daily-' + townDate + '-' + template.id,
    activityId: template.id,
    category: template.category,
    title: copy.title(targetNpcName ?? ''),
    description: copy.description(targetNpcName ?? ''),
    goal: template.goal,
    ...(targetNpcId ? { targetNpcId, targetNpcName } : {})
  };
}

function buildBirthdayActivity(
  birthday: ReturnType<typeof getNexusCityBirthdaysOnDate>[number],
  townDate: string,
  language: AppLanguage
): NexusDailyActivity {
  const copy = COPY[language].birthday;
  return {
    id: 'daily-' + townDate + '-birthday-' + birthday.residentId,
    activityId: 'celebrate-birthday',
    category: 'event',
    title: copy.title(birthday.name),
    description: copy.description(birthday.name),
    goal: 1,
    targetNpcId: birthday.residentId,
    targetNpcName: birthday.name,
    eventId: 'birthday'
  };
}

function buildFestivalActivity(townDate: string, language: AppLanguage, festivalId: string): NexusDailyActivity {
  const copy = COPY[language].festival;
  return {
    id: 'daily-' + townDate + '-festival-' + festivalId,
    activityId: 'attend-festival',
    category: 'event',
    title: copy.title(''),
    description: copy.description(''),
    goal: 1,
    eventId: festivalId
  };
}

/**
 * Build three optional suggestions from the simulated UTC+7 town date.
 * The output deliberately contains no rewards or completion state; online
 * claims must wait for a server-authoritative WorldClock transaction.
 */
export function getNexusCityDailyActivityBoard(
  clock: WorldClockState,
  language: AppLanguage
): NexusDailyActivityBoard {
  const townDate = getWorldClockTownDate(clock);
  const instant = getWorldClockDate(clock);
  const activities = [
    buildActivity(selectDailyTemplate(SOCIAL_ACTIVITIES, townDate, 'social'), townDate, language),
    buildActivity(selectDailyTemplate(EXPLORATION_ACTIVITIES, townDate, 'explore'), townDate, language),
    buildActivity(selectDailyTemplate(COZY_ACTIVITIES, townDate, 'cozy'), townDate, language)
  ];

  const birthdays = getNexusCityBirthdaysOnDate(instant);
  for (const birthday of birthdays) activities.push(buildBirthdayActivity(birthday, townDate, language));

  const festival = getNexusCityFestival(instant);
  if (festival) activities.push(buildFestivalActivity(townDate, language, festival.id));

  const copy = COPY[language];
  return {
    schemaVersion: 1,
    townDate,
    title: copy.title,
    subtitle: copy.subtitle,
    activities,
    rewardClaimsEnabled: false
  };
}

/** Resolve a daily suggestion to a real, district-owned city waypoint. */
export function getNexusDailyActivityWaypoint(
  activity: NexusDailyActivity,
  clock: WorldClockState
): NexusDailyActivityWaypoint | null {
  if (activity.targetNpcId) {
    const resident = getNexusCityResidentPositions().find((item) => item.id === activity.targetNpcId);
    if (resident) return { x: resident.x, y: resident.y, districtId: resident.district };
  }

  if (activity.activityId === 'attend-festival') {
    const festival = getNexusCityFestival(getWorldClockDate(clock));
    if (festival) {
      const district = NEXUS_CITY_DISTRICTS.find((item) => item.id === festival.district);
      if (district) return { ...district.socialPoint, districtId: district.id };
    }
  }

  const destination: Partial<Record<NexusDailyActivityId, NexusDistrictId>> = {
    'greet-resident': 'central-atrium',
    'share-hangout': 'central-atrium',
    'kind-reply': 'central-atrium',
    'visit-districts': 'whispering-woods',
    stroll: 'riverside-district',
    'visit-homes': 'meadow-homes',
    'gather-materials': 'whispering-woods',
    picnic: 'riverside-district',
    'tea-date': 'market-street',
    stargazing: 'observatory-hill',
    photo: 'riverside-district',
    'browse-shops': 'market-street',
    dance: 'central-atrium',
    'tend-garden': 'meadow-homes',
    'workshop-production': 'market-street',
    'celebrate-birthday': 'central-atrium'
  };
  const districtId = destination[activity.activityId] ?? 'central-atrium';
  const district = NEXUS_CITY_DISTRICTS.find((item) => item.id === districtId);
  return district ? { ...district.socialPoint, districtId } : null;
}
