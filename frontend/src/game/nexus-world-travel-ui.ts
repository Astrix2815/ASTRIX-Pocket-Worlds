import { createDefaultWorldClock, type WorldClockState } from '../core/world-clock';
import { getSavedAppLanguage, isAppLanguage, type AppLanguage } from './language';
import { getNexusRealmIdForWorldDocument } from './nexus-realm-worlds';
import {
  NEXUS_WORLD_PACKS,
  getNexusDailyActivitySet,
  getNexusWorldClockView,
  type NexusWorldId
} from './nexus-world-content';
import { readPlayerSave } from '../storage/player-save';

type TravelRealmId = Exclude<NexusWorldId, 'nexus-city'>;
type RealmCopy = {
  title: string;
  subtitle: string;
  pillars: string;
};
type LanguageCopy = {
  title: string;
  subtitle: string;
  current: string;
  nexusCity: string;
  localTime: string;
  season: string;
  localDate: string;
  enter: string;
  currentRealm: string;
  activities: string;
  restDay: string;
  noClock: string;
  note: string;
  returnHint: string;
  realms: Record<TravelRealmId, RealmCopy>;
};
const COPY: Readonly<Record<AppLanguage, LanguageCopy>> = {
  en: {
    title: 'Nexus Realm Gates', subtitle: 'Travel between six original ASTRIX realms. Each realm has its own local time, season and daily activities.',
    current: 'Current realm', nexusCity: 'Nexus City', localTime: 'Local time', season: 'Season', localDate: 'Realm date',
    enter: 'Enter realm', currentRealm: 'You are here', activities: 'Today', restDay: 'Quiet day',
    noClock: 'The shared World Clock is not available yet.',
    note: 'Your position is saved separately in every realm. Return through the portal in the realm to come back to Nexus City.',
    returnHint: 'A return portal is available near the central path.',
    realms: {
      'astral-garden': { title: 'Astral Garden', subtitle: 'Floating gardens, moonpools and seasonal hybrid blooms.', pillars: 'Worldseed · Hybrids · Creature care' },
      'urban-anomaly': { title: 'Urban Anomaly', subtitle: 'Neon markets, hidden shops and city-side discoveries.', pillars: 'Errands · Shops · Street culture' },
      'resonance-wilds': { title: 'Resonance Wilds', subtitle: 'Echoing meadows, quiet lakes and sanctuary creatures.', pillars: 'Creatures · Ecology · Exploration' },
      'industrial-enclave': { title: 'Industrial Enclave', subtitle: 'A gentle workshop network connected by canals and foundries.', pillars: 'Crafting · Production · Cross-world trade' },
      'celestial-archive': { title: 'Celestial Archive', subtitle: 'A library realm for memories, puzzles and shared stories.', pillars: 'Storybook · Memories · Puzzles' },
      'dreaming-frontier': { title: 'Dreaming Frontier', subtitle: 'A wandering coastline shaped by quiet seasonal discovery.', pillars: 'Discovery · Photography · Nature' }
    }
  },
  vi: {
    title: 'Cổng Nexus Realm', subtitle: 'Khám phá sáu thế giới nguyên bản của ASTRIX. Mỗi realm có giờ địa phương, mùa và hoạt động hằng ngày riêng.',
    current: 'Realm hiện tại', nexusCity: 'Nexus City', localTime: 'Giờ địa phương', season: 'Mùa', localDate: 'Ngày tại realm',
    enter: 'Đi vào realm', currentRealm: 'Bạn đang ở đây', activities: 'Hôm nay', restDay: 'Ngày thư thái',
    noClock: 'Đồng hồ thế giới chung chưa sẵn sàng.',
    note: 'Vị trí được lưu riêng trong từng realm. Dùng cổng trở về trong thế giới để quay lại Nexus City.',
    returnHint: 'Cổng trở về nằm gần con đường trung tâm.',
    realms: {
      'astral-garden': { title: 'Vườn Tinh Tú', subtitle: 'Vườn nổi, hồ trăng và những loài hoa lai theo mùa.', pillars: 'Worldseed · Lai giống · Chăm sóc sinh vật' },
      'urban-anomaly': { title: 'Đô Thị Dị Thường', subtitle: 'Chợ neon, cửa hàng bí mật và khám phá giữa phố.', pillars: 'Việc vặt · Cửa hàng · Văn hóa đường phố' },
      'resonance-wilds': { title: 'Hoang Dã Cộng Hưởng', subtitle: 'Đồng cỏ vang vọng, hồ yên tĩnh và sinh vật trú ẩn.', pillars: 'Sinh vật · Sinh thái · Khám phá' },
      'industrial-enclave': { title: 'Khu Công Nghiệp', subtitle: 'Mạng lưới xưởng thủ công nối với kênh đào và lò tinh thể.', pillars: 'Chế tác · Sản xuất · Giao thương liên thế giới' },
      'celestial-archive': { title: 'Thư Khố Thiên Hà', subtitle: 'Thế giới thư viện của ký ức, câu đố và chuyện kể.', pillars: 'Storybook · Ký ức · Câu đố' },
      'dreaming-frontier': { title: 'Biên Cương Mộng Mị', subtitle: 'Miền bờ biển cho những chuyến khám phá chậm rãi theo mùa.', pillars: 'Khám phá · Nhiếp ảnh · Thiên nhiên' }
    }
  },
  ja: {
    title: 'ネクサス・レルムゲート', subtitle: 'ASTRIXオリジナルの6つの世界を旅しよう。各世界には独自の現地時刻、季節、日替わり活動があります。',
    current: '現在の世界', nexusCity: 'Nexus City', localTime: '現地時刻', season: '季節', localDate: '現地の日付',
    enter: '世界に入る', currentRealm: '現在地', activities: '今日の活動', restDay: '静かな一日',
    noClock: '共通ワールドクロックはまだ利用できません。',
    note: '各世界の位置は個別に保存されます。世界内の帰還ゲートからNexus Cityへ戻れます。',
    returnHint: '中央の道の近くに帰還ゲートがあります。',
    realms: {
      'astral-garden': { title: '星界の庭', subtitle: '浮遊庭園、月の泉、季節ごとに咲く交配花。', pillars: 'Worldseed · 交配 · 生き物の世話' },
      'urban-anomaly': { title: '都市異変', subtitle: 'ネオン市場、秘密の店、街の小さな発見。', pillars: 'お使い · 店 · ストリート文化' },
      'resonance-wilds': { title: '共鳴の原野', subtitle: '響く草原、静かな湖、保護区の生き物。', pillars: '生き物 · 生態系 · 探索' },
      'industrial-enclave': { title: '工業区画', subtitle: '運河と結晶工房でつながる穏やかな工房街。', pillars: 'クラフト · 生産 · 世界間取引' },
      'celestial-archive': { title: '星天アーカイブ', subtitle: '記憶、パズル、共有する物語の図書館世界。', pillars: 'Storybook · 記憶 · パズル' },
      'dreaming-frontier': { title: '夢見る辺境', subtitle: '季節の発見が待つ静かな海岸線。', pillars: '発見 · 写真 · 自然' }
    }
  },
  'zh-CN': {
    title: 'Nexus 世界之门', subtitle: '探索 ASTRIX 原创的六个世界。每个世界都有自己的当地时间、季节和每日活动。',
    current: '当前世界', nexusCity: 'Nexus City', localTime: '当地时间', season: '季节', localDate: '世界日期',
    enter: '进入世界', currentRealm: '你在这里', activities: '今日的活动', restDay: '悠闲的一天',
    noClock: '共享世界时钟暂不可用。',
    note: '每个世界的位置都会单独保存。使用世界内的返回传送门即可回到 Nexus City。',
    returnHint: '中央道路附近设有返回传送门。',
    realms: {
      'astral-garden': { title: '星界花园', subtitle: '浮空花园、月池与随季节绽放的杂交花。', pillars: 'Worldseed · 杂交 · 生物照护' },
      'urban-anomaly': { title: '都市异象', subtitle: '霓虹集市、隐藏商店与街区探索。', pillars: '跑腿 · 商店 · 街头文化' },
      'resonance-wilds': { title: '共鸣荒野', subtitle: '回声草甸、静谧湖泊与栖息生物。', pillars: '生物 · 生态 · 探索' },
      'industrial-enclave': { title: '工业 enclave', subtitle: '由运河与晶体工坊连接的温馨工坊网络。', pillars: '制作 · 生产 · 跨世界贸易' },
      'celestial-archive': { title: '天穹档案馆', subtitle: '关于记忆、谜题与共同故事的图书世界。', pillars: '故事书 · 记忆 · 谜题' },
      'dreaming-frontier': { title: '梦境边境', subtitle: '随着季节慢慢展开的静谧海岸。', pillars: '发现 · 摄影 · 自然' }
    }
  },
  hi: {
    title: 'नेक्सस रियल्म द्वार', subtitle: 'ASTRIX के छह मौलिक संसारों में यात्रा करें। हर संसार का अपना स्थानीय समय, मौसम और दैनिक गतिविधियाँ हैं।',
    current: 'वर्तमान संसार', nexusCity: 'Nexus City', localTime: 'स्थानीय समय', season: 'मौसम', localDate: 'संसार की तारीख',
    enter: 'संसार में जाएँ', currentRealm: 'आप यहाँ हैं', activities: 'आज की गतिविधियाँ', restDay: 'शांत दिन',
    noClock: 'साझा World Clock अभी उपलब्ध नहीं है।',
    note: 'हर संसार में आपकी स्थिति अलग से सहेजी जाती है। Nexus City लौटने के लिए संसार के भीतर वापसी द्वार का उपयोग करें।',
    returnHint: 'केंद्रीय रास्ते के पास वापसी द्वार है।',
    realms: {
      'astral-garden': { title: 'तारकीय उद्यान', subtitle: 'तैरते बगीचे, चाँद के ताल और मौसमी संकर फूल।', pillars: 'Worldseed · संकर · जीवों की देखभाल' },
      'urban-anomaly': { title: 'शहरी विसंगति', subtitle: 'नियॉन बाज़ार, छिपी दुकानें और शहर की खोज।', pillars: 'काम-काज · दुकानें · सड़क संस्कृति' },
      'resonance-wilds': { title: 'अनुनाद वन', subtitle: 'गूँजते मैदान, शांत झीलें और आश्रय के जीव।', pillars: 'जीव · पारिस्थितिकी · खोज' },
      'industrial-enclave': { title: 'औद्योगिक क्षेत्र', subtitle: 'नहरों और क्रिस्टल कार्यशालाओं से जुड़ा शिल्प-जाल।', pillars: 'शिल्प · उत्पादन · विश्व व्यापार' },
      'celestial-archive': { title: 'दिव्य अभिलेखागार', subtitle: 'यादों, पहेलियों और साझा कहानियों का पुस्तक-संसार।', pillars: 'Storybook · यादें · पहेलियाँ' },
      'dreaming-frontier': { title: 'स्वप्न सीमांत', subtitle: 'मौसमी खोज से बदलता शांत समुद्री किनारा।', pillars: 'खोज · फोटोग्राफी · प्रकृति' }
    }
  },
  ko: {
    title: '넥서스 렐름 게이트', subtitle: 'ASTRIX 오리지널 6개 세계를 여행하세요. 각 세계에는 고유한 현지 시각, 계절, 일일 활동이 있습니다.',
    current: '현재 세계', nexusCity: 'Nexus City', localTime: '현지 시각', season: '계절', localDate: '세계 날짜',
    enter: '세계로 들어가기', currentRealm: '현재 위치', activities: '오늘의 활동', restDay: '한가로운 하루',
    noClock: '공유 월드 시계를 아직 사용할 수 없습니다.',
    note: '각 세계의 위치는 따로 저장됩니다. 세계 안의 귀환 포털을 통해 Nexus City로 돌아오세요.',
    returnHint: '중앙 길 근처에 귀환 포털이 있습니다.',
    realms: {
      'astral-garden': { title: '별빛 정원', subtitle: '공중 정원, 달빛 연못과 계절별 교배 꽃.', pillars: 'Worldseed · 교배 · 생물 돌봄' },
      'urban-anomaly': { title: '도심 변칙지대', subtitle: '네온 시장, 숨겨진 상점과 도시 탐험.', pillars: '심부름 · 상점 · 거리 문화' },
      'resonance-wilds': { title: '공명 야생지', subtitle: '울림 초원, 고요한 호수와 보호 생물.', pillars: '생물 · 생태 · 탐험' },
      'industrial-enclave': { title: '산업 거점', subtitle: '운하와 수정 공방으로 이어진 아늑한 작업장.', pillars: '제작 · 생산 · 세계 간 거래' },
      'celestial-archive': { title: '천체 기록보관소', subtitle: '기억, 퍼즐, 공동 이야기를 위한 도서 세계.', pillars: '스토리북 · 기억 · 퍼즐' },
      'dreaming-frontier': { title: '꿈의 변경', subtitle: '계절의 발견이 펼쳐지는 고요한 해안.', pillars: '발견 · 사진 · 자연' }
    }
  }
};

const ACTIVITY_CATEGORIES: Readonly<Record<AppLanguage, Record<string, string>>> = {
  en: { social:'Social', city:'City life', home:'Home', creative:'Creative', nature:'Nature', play:'Play', discovery:'Discovery', craft:'Craft' },
  vi: { social:'Giao lưu', city:'Đời sống đô thị', home:'Gia đình', creative:'Sáng tạo', nature:'Thiên nhiên', play:'Giải trí', discovery:'Khám phá', craft:'Chế tác' },
  ja: { social:'交流', city:'街の暮らし', home:'ホーム', creative:'創作', nature:'自然', play:'遊び', discovery:'発見', craft:'クラフト' },
  'zh-CN': { social:'社交', city:'城市生活', home:'居家', creative:'创作', nature:'自然', play:'娱乐', discovery:'探索', craft:'制作' },
  hi: { social:'मिलना-जुलना', city:'शहरी जीवन', home:'घर', creative:'रचनात्मक', nature:'प्रकृति', play:'खेल', discovery:'खोज', craft:'कारीगरी' },
  ko: { social:'교류', city:'도시 생활', home:'집', creative:'창작', nature:'자연', play:'놀이', discovery:'발견', craft:'제작' }
};

const SEASONS: Readonly<Record<AppLanguage, Record<string, string>>> = {
  en: { spring:'Spring', summer:'Summer', autumn:'Autumn', winter:'Winter' },
  vi: { spring:'Xuân', summer:'Hạ', autumn:'Thu', winter:'Đông' },
  ja: { spring:'春', summer:'夏', autumn:'秋', winter:'冬' },
  'zh-CN': { spring:'春季', summer:'夏季', autumn:'秋季', winter:'冬季' },
  hi: { spring:'वसंत', summer:'ग्रीष्म', autumn:'शरद', winter:'शीत' },
  ko: { spring:'봄', summer:'여름', autumn:'가을', winter:'겨울' }
};

const dialog = document.querySelector<HTMLDialogElement>('#play-nexus-realm-dialog');
const openButton = document.querySelector<HTMLButtonElement>('#play-nexus-realm-open');
const closeButton = document.querySelector<HTMLButtonElement>('#nexus-realm-close');
const title = document.querySelector<HTMLElement>('#nexus-realm-title');
const subtitle = document.querySelector<HTMLElement>('#nexus-realm-subtitle');
const status = document.querySelector<HTMLElement>('#nexus-realm-status');
const cards = document.querySelector<HTMLElement>('#nexus-realm-cards');
const note = document.querySelector<HTMLElement>('#nexus-realm-note');

let worldClock: WorldClockState = (() => {
  try { return readPlayerSave(window.localStorage).worldClock; }
  catch { return createDefaultWorldClock(); }
})();
let currentWorldId: string = 'nexus-city';
let language: AppLanguage = getSavedAppLanguage();

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function render(): void {
  if (!dialog || !cards) return;
  const copy = COPY[language];
  if (title) title.textContent = copy.title;
  if (subtitle) subtitle.textContent = copy.subtitle;
  if (note) note.textContent = copy.note + ' ' + copy.returnHint;
  cards.replaceChildren();

  const directPack = NEXUS_WORLD_PACKS.find((pack) => pack.id === currentWorldId);
  const activeRealmId = directPack?.id ?? getNexusRealmIdForWorldDocument(currentWorldId) ?? 'nexus-city';
  const activeView = getNexusWorldClockView(worldClock, activeRealmId);
  const currentTitle = activeRealmId === 'nexus-city'
    ? copy.nexusCity
    : copy.realms[activeRealmId].title;
  if (status) {
    status.textContent = copy.current + ': ' + currentTitle + ' · ' +
      String(activeView.hour).padStart(2, '0') + ':' + String(activeView.minute).padStart(2, '0') + ' · ' +
      (SEASONS[language][activeView.season] ?? activeView.season) + ' · ' + activeView.townDate;
  }

  for (const pack of NEXUS_WORLD_PACKS) {
    if (pack.id === 'nexus-city') continue;
    const realmId = pack.id as TravelRealmId;
    const detail = copy.realms[realmId];
    const view = getNexusWorldClockView(worldClock, pack.id);
    const daily = getNexusDailyActivitySet(worldClock, 3, pack.id);
    const card = document.createElement('article');
    card.className = 'nexus-realm-card';

    const heading = node('h3', 'nexus-realm-card-title', detail.title);
    const description = node('p', 'nexus-realm-card-copy', detail.subtitle);
    const pillars = node('small', 'nexus-realm-card-pillars', detail.pillars);
    const metadata = node(
      'p',
      'nexus-realm-card-meta',
      copy.localTime + ' ' + String(view.hour).padStart(2, '0') + ':' +
      String(view.minute).padStart(2, '0') + ' · ' +
      (SEASONS[language][view.season] ?? view.season) + ' · ' + view.townDate
    );
    const activityCategories = [...new Set(daily.map((activity) =>
      ACTIVITY_CATEGORIES[language][activity.category] ?? activity.category
    ))];
    const activities = node(
      'small',
      'nexus-realm-card-activities',
      copy.activities + ': ' + (activityCategories.length > 0
        ? activityCategories.join(' · ')
        : copy.restDay)
    );
    const enter = node('button', 'button button-primary nexus-realm-enter', copy.enter);
    enter.type = 'button';
    enter.addEventListener('click', () => {
      if (dialog.open) dialog.close();
      window.dispatchEvent(new CustomEvent('astrix:nexus-world-travel', { detail: { worldId: pack.id } }));
    });
    card.append(heading, description, pillars, metadata, activities, enter);
    cards.append(card);
  }
}

openButton?.addEventListener('click', () => {
  if (dialog && !dialog.open) dialog.showModal();
  render();
});
closeButton?.addEventListener('click', () => dialog?.close());
dialog?.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

window.addEventListener('astrix:world-clock', (event) => {
  const detail = (event as CustomEvent<{ worldTimeMs?: unknown; worldId?: unknown }>).detail;
  if (!Number.isSafeInteger(detail?.worldTimeMs)) return;
  worldClock = { ...worldClock, worldTimeMs: detail.worldTimeMs as number };
  if (typeof detail?.worldId === 'string') currentWorldId = detail.worldId;
  if (dialog?.open) render();
});
window.addEventListener('astrix:play-state', (event) => {
  const detail = (event as CustomEvent<{ active?: unknown }>).detail;
  const active = detail?.active === true;
  if (openButton) openButton.hidden = !active;
  if (!active && dialog?.open) dialog.close();
});
window.addEventListener('astrix:play-language', (event) => {
  // main.ts dispatches the selected language as a string. Accept the object
  // form as well so other callers can pass { language } without a mismatch.
  const detail = (event as CustomEvent<unknown>).detail;
  const selected = typeof detail === 'string'
    ? detail
    : detail && typeof detail === 'object' && 'language' in detail
      ? (detail as { language?: unknown }).language
      : undefined;
  if (typeof selected === 'string' && isAppLanguage(selected)) language = selected;
  if (dialog?.open) render();
});
const languageSelect = document.querySelector<HTMLSelectElement>('#app-language-select');
languageSelect?.addEventListener('change', () => {
  // This listener runs before main.ts persists the change. Read the select
  // value directly instead of the previous language from localStorage.
  const selected = languageSelect.value;
  if (isAppLanguage(selected)) language = selected;
  if (dialog?.open) render();
});
