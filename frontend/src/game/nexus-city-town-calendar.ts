import type { AppLanguage } from './language';
import { getNexusWorldEvents } from './nexus-world-events';
import type { NexusWorldActivityId } from './nexus-world-content';
import {
  getNexusCityBirthdaysOnDate,
  getNexusCityFestival,
  type NexusCityFestivalId,
  type NexusDistrictId
} from './nexus-city-life';
import {
  getWorldClockTownDate,
  NEXUS_CITY_UTC_OFFSET_MINUTES,
  type WorldClockState
} from '../core/world-clock';

export type NexusTownCalendarEventType = 'birthday' | 'festival' | 'gathering';

export interface NexusTownCalendarEvent {
  id: string;
  date: string;
  dateLabel: string;
  relativeLabel: string;
  type: NexusTownCalendarEventType;
  typeLabel: string;
  title: string;
  description: string;
  district: string;
  districtId: NexusDistrictId;
  timeLabel: string;
  residentId?: string;
  festivalId?: NexusCityFestivalId;
  eventId?: string;
  activityIds?: readonly NexusWorldActivityId[];
}

export interface NexusTownCalendar {
  schemaVersion: 1;
  townDate: string;
  endDate: string;
  days: number;
  title: string;
  subtitle: string;
  emptyMessage: string;
  events: NexusTownCalendarEvent[];
}

interface FestivalCopy {
  title: string;
  description: string;
}

interface TownCalendarCopy {
  title: string;
  subtitle: string;
  birthday: string;
  festival: string;
  gathering: string;
  today: string;
  inDays: (days: number) => string;
  empty: string;
  allDay: string;
  at: string;
  festivals: Record<NexusCityFestivalId, FestivalCopy>;
  districts: Record<NexusDistrictId, string>;
}

const COPY: Readonly<Record<AppLanguage, TownCalendarCopy>> = {
  en: {
    title: 'Coming up in Nexus City',
    subtitle: 'Resident birthdays, weekly gatherings and seasonal festivals over the next two weeks.',
    birthday: 'Birthday',
    festival: 'Festival',
    gathering: 'Gathering',
    today: 'Today',
    inDays: (days) => 'In ' + days + (days === 1 ? ' day' : ' days'),
    empty: 'No birthdays, gatherings or festivals are scheduled in this stretch. Enjoy a quiet little chapter of town life.',
    allDay: 'All day',
    at: 'At',
    festivals: {
      bloomlight: { title: 'Bloomlight Gathering', description: 'A spring gathering for seeds, flowers and new beginnings.' },
      starfall: { title: 'Starfall Observatory Night', description: 'Residents gather to watch the sky and share wishes.' },
      harvest: { title: 'Harvest Market', description: 'Makers and growers share seasonal goods and recipes.' },
      snowglow: { title: 'Snowglow Evening', description: 'Lanterns and warm drinks brighten the longest nights.' }
    },
    districts: {
      'central-atrium': 'Central Atrium',
      'market-street': 'Market Street',
      'riverside-district': 'Riverside District',
      'meadow-homes': 'Meadow Homes',
      'observatory-hill': 'Observatory Hill',
      'whispering-woods': 'Whispering Woods'
    }
  },
  vi: {
    title: 'Sắp diễn ra ở Nexus City',
    subtitle: 'Sinh nhật cư dân, hoạt động hằng tuần và lễ hội theo mùa trong hai tuần tới.',
    birthday: 'Sinh nhật',
    festival: 'Lễ hội',
    gathering: 'Hoạt động',
    today: 'Hôm nay',
    inDays: (days) => 'Sau ' + days + ' ngày',
    empty: 'Hai tuần tới chưa có hoạt động hay lễ hội nào được lên lịch. Cứ tận hưởng những ngày bình yên nhé.',
    allDay: 'Cả ngày',
    at: 'Địa điểm',
    festivals: {
      bloomlight: { title: 'Lễ hội Ánh Hoa', description: 'Buổi gặp gỡ mùa xuân dành cho hạt giống, hoa lá và những khởi đầu mới.' },
      starfall: { title: 'Đêm Ngắm Sao', description: 'Cư dân cùng ngắm bầu trời và gửi gắm những điều ước.' },
      harvest: { title: 'Phiên chợ Mùa Gặt', description: 'Những người làm thủ công và trồng trọt chia sẻ sản vật, công thức theo mùa.' },
      snowglow: { title: 'Đêm Hội Tuyết Sáng', description: 'Đèn lồng và thức uống ấm áp thắp sáng những đêm đông dài.' }
    },
    districts: {
      'central-atrium': 'Quảng trường Trung tâm',
      'market-street': 'Phố Chợ',
      'riverside-district': 'Khu Ven Sông',
      'meadow-homes': 'Khu Nhà Đồng Cỏ',
      'observatory-hill': 'Đồi Đài Quan Sát',
      'whispering-woods': 'Rừng Thì Thầm'
    }
  },
  ja: {
    title: 'Nexus Cityのこれからの予定',
    subtitle: 'これから2週間の住民の誕生日、週ごとの集まり、季節のお祭り。',
    birthday: '誕生日',
    festival: 'お祭り',
    gathering: 'イベント',
    today: '今日',
    inDays: (days) => days + '日後',
    empty: 'この期間に予定されている集まりやお祭りはありません。穏やかな街の時間を楽しみましょう。',
    allDay: '終日',
    at: '場所',
    festivals: {
      bloomlight: { title: 'ブルームライトの集い', description: '種や花、新しい始まりを祝う春の集まり。' },
      starfall: { title: '流星観測の夜', description: '住民たちが空を眺め、願いを分かち合います。' },
      harvest: { title: '収穫祭マーケット', description: '作り手や農家が季節の品やレシピを持ち寄ります。' },
      snowglow: { title: 'スノーグロウの夕べ', description: 'ランタンと温かい飲み物が冬の夜を照らします。' }
    },
    districts: {
      'central-atrium': 'セントラルアトリウム',
      'market-street': 'マーケット通り',
      'riverside-district': 'リバーサイド',
      'meadow-homes': 'メドウホーム',
      'observatory-hill': '天文台の丘',
      'whispering-woods': 'ささやきの森'
    }
  },
  'zh-CN': {
    title: 'Nexus City近期日程',
    subtitle: '未来两周的居民生日、每周聚会和季节庆典。',
    birthday: '生日',
    festival: '庆典',
    gathering: '活动',
    today: '今天',
    inDays: (days) => days + '天后',
    empty: '这段时间没有安排生日聚会或庆典。请享受小镇宁静的日常时光。',
    allDay: '全天',
    at: '地点',
    festivals: {
      bloomlight: { title: '花光集会', description: '庆祝种子、鲜花与崭新开始的春日聚会。' },
      starfall: { title: '流星观测之夜', description: '居民们相聚观星，分享心愿。' },
      harvest: { title: '丰收集市', description: '手艺人与种植者分享时令好物和食谱。' },
      snowglow: { title: '雪辉之夜', description: '灯笼与暖饮点亮漫长的冬夜。' }
    },
    districts: {
      'central-atrium': '中央中庭',
      'market-street': '集市街',
      'riverside-district': '河畔区',
      'meadow-homes': '草地住宅区',
      'observatory-hill': '观星山丘',
      'whispering-woods': '低语森林'
    }
  },
  hi: {
    title: 'Nexus City में आगे क्या है',
    subtitle: 'अगले दो हफ्तों के जन्मदिन, साप्ताहिक मिलन और मौसमी उत्सव।',
    birthday: 'जन्मदिन',
    festival: 'उत्सव',
    gathering: 'आयोजन',
    today: 'आज',
    inDays: (days) => days + ' दिनों में',
    empty: 'इस अवधि में कोई मिलन या उत्सव तय नहीं है। शहर के शांत पलों का आनंद लें।',
    allDay: 'पूरा दिन',
    at: 'स्थान',
    festivals: {
      bloomlight: { title: 'ब्लूमलाइट मिलन', description: 'बीज, फूलों और नई शुरुआत का वसंत उत्सव।' },
      starfall: { title: 'स्टारफॉल वेधशाला की रात', description: 'शहरवासी आकाश देखते हैं और अपनी इच्छाएँ साझा करते हैं।' },
      harvest: { title: 'फसल बाज़ार', description: 'कारीगर और किसान मौसम के सामान और व्यंजन साझा करते हैं।' },
      snowglow: { title: 'स्नोग्लो संध्या', description: 'लालटेन और गर्म पेय सर्द रातों को रोशन करते हैं।' }
    },
    districts: {
      'central-atrium': 'केंद्रीय प्रांगण',
      'market-street': 'बाज़ार सड़क',
      'riverside-district': 'नदी किनारा',
      'meadow-homes': 'घास का मैदान आवास',
      'observatory-hill': 'वेधशाला पहाड़ी',
      'whispering-woods': 'फुसफुसाता जंगल'
    }
  },
  ko: {
    title: 'Nexus City의 다가오는 일정',
    subtitle: '앞으로 2주 동안 열리는 주민 생일, 주간 모임과 계절 축제.',
    birthday: '생일',
    festival: '축제',
    gathering: '모임',
    today: '오늘',
    inDays: (days) => days + '일 후',
    empty: '이 기간에는 예정된 모임이나 축제가 없어요. 마을의 평온한 시간을 즐겨 보세요.',
    allDay: '종일',
    at: '장소',
    festivals: {
      bloomlight: { title: '블룸라이트 모임', description: '씨앗과 꽃, 새로운 시작을 기념하는 봄 모임이에요.' },
      starfall: { title: '별똥별 관측의 밤', description: '주민들이 하늘을 바라보며 소원을 나눠요.' },
      harvest: { title: '수확 시장', description: '장인과 재배자가 제철 상품과 요리법을 나눠요.' },
      snowglow: { title: '스노글로 저녁 축제', description: '등불과 따뜻한 음료가 긴 겨울밤을 밝혀 줘요.' }
    },
    districts: {
      'central-atrium': '중앙 광장',
      'market-street': '시장 거리',
      'riverside-district': '강변 지구',
      'meadow-homes': '초원 주거지',
      'observatory-hill': '천문대 언덕',
      'whispering-woods': '속삭이는 숲'
    }
  }
};

function addTownDays(townDate: string, days: number): string {
  const date = new Date(townDate + 'T12:00:00.000Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}


function createTownDateInstant(townDate: string): Date {
  const townNoonUtc = Date.parse(townDate + 'T12:00:00.000Z');
  return new Date(townNoonUtc - NEXUS_CITY_UTC_OFFSET_MINUTES * 60_000);
}

function formatDateLabel(townDate: string, language: AppLanguage): string {
  return new Intl.DateTimeFormat(language, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(townDate + 'T12:00:00.000Z'));
}

function formatFestivalHours(startHour: number, endHour: number): string {
  const start = String(startHour).padStart(2, '0') + ':00';
  const end = String(endHour).padStart(2, '0') + ':00';
  return start + '–' + end;
}

/** Build a read-only UTC+7 outlook of resident birthdays and seasonal festivals. */
export function getNexusCityTownCalendar(
  clock: WorldClockState,
  language: AppLanguage,
  days = 14
): NexusTownCalendar {
  if (!Number.isInteger(days) || days < 1 || days > 30) {
    throw new RangeError('Town calendar range must be between 1 and 30 days.');
  }

  const townDate = getWorldClockTownDate(clock);
  const copy = COPY[language];
  const events: NexusTownCalendarEvent[] = [];
  const scheduledEvents = getNexusWorldEvents(clock, days, language);

  for (let offset = 0; offset < days; offset += 1) {
    const date = addTownDays(townDate, offset);
    const dateInstant = createTownDateInstant(date);
    const birthdays = getNexusCityBirthdaysOnDate(dateInstant);

    for (const birthday of birthdays) {
      events.push({
        id: 'birthday-' + date + '-' + birthday.residentId,
        date,
        dateLabel: formatDateLabel(date, language),
        relativeLabel: offset === 0 ? copy.today : copy.inDays(offset),
        type: 'birthday',
        typeLabel: copy.birthday,
        title: copy.birthday + ' · ' + birthday.name,
        description: birthday.name + ' · ' + copy.at + ' ' + copy.districts[birthday.district],
        district: copy.districts[birthday.district],
        districtId: birthday.district,
        timeLabel: copy.allDay,
        residentId: birthday.residentId
      });
    }

    const festival = getNexusCityFestival(dateInstant);
    if (festival) {
      const translated = copy.festivals[festival.id];
      events.push({
        id: 'festival-' + date + '-' + festival.id,
        date,
        dateLabel: formatDateLabel(date, language),
        relativeLabel: offset === 0 ? copy.today : copy.inDays(offset),
        type: 'festival',
        typeLabel: copy.festival,
        title: translated.title,
        description: translated.description,
        district: copy.districts[festival.district],
        districtId: festival.district,
        timeLabel: formatFestivalHours(festival.startHour, festival.endHour),
        festivalId: festival.id,
        eventId: festival.id
      });
    }

    for (const gathering of scheduledEvents) {
      if (gathering.date !== date || gathering.kind === 'festival') continue;
      events.push({
        id: gathering.id,
        date,
        dateLabel: formatDateLabel(date, language),
        relativeLabel: offset === 0 ? copy.today : copy.inDays(offset),
        type: 'gathering',
        typeLabel: copy.gathering,
        title: gathering.title,
        description: gathering.description,
        district: copy.districts[gathering.district],
        districtId: gathering.district,
        timeLabel: gathering.startLabel + '–' + gathering.endLabel,
        eventId: gathering.eventId,
        activityIds: [...gathering.activityIds]
      });
    }
  }

  return {
    schemaVersion: 1,
    townDate,
    endDate: addTownDays(townDate, days - 1),
    days,
    title: copy.title,
    subtitle: copy.subtitle,
    emptyMessage: copy.empty,
    events
  };
}
