import type { AppLanguage } from './language';

export const INVENTORY_SCHEMA_VERSION = 1 as const;
export const INVENTORY_SLOT_CAPACITY = 24;
export const INVENTORY_STACK_LIMIT = 99;
export const MAX_TRACKED_HARVESTS = 512;

export const INVENTORY_ITEMS = [
  { id: 'wood', icon: '🪵', kind: 'material' },
  { id: 'leaf', icon: '🍃', kind: 'material' },
  { id: 'petal', icon: '🌸', kind: 'material' },
  { id: 'seed', icon: '✦', kind: 'material' },
  { id: 'thread', icon: '🧵', kind: 'material' },
  { id: 'glass_bead', icon: '◈', kind: 'material' },
  { id: 'lumen-petal', icon: '🌸', kind: 'material' },
  { id: 'moon-bloom', icon: '🌙', kind: 'material' },
  { id: 'resonance-shard', icon: '✧', kind: 'material' },
  { id: 'stardust', icon: '✨', kind: 'material' },
  { id: 'aurora-pollen', icon: '🌌', kind: 'material' },
  { id: 'echo-seed', icon: '🔮', kind: 'material' },
  { id: 'petal_bookmark', icon: '🌼', kind: 'crafted' },
  { id: 'woven_lantern', icon: '🏮', kind: 'crafted' },
  { id: 'garden_stool', icon: '🪑', kind: 'crafted' },
  { id: 'starwind_chime', icon: '🎐', kind: 'crafted' }
] as const;

export type InventoryItemId = (typeof INVENTORY_ITEMS)[number]['id'];
export type GatherableDecorationType = 'tree' | 'flower' | 'house';

export interface InventoryState {
  schemaVersion: typeof INVENTORY_SCHEMA_VERSION;
  items: Partial<Record<InventoryItemId, number>>;
  harvestedNodes: string[];
}

export interface InventoryEntry {
  id: InventoryItemId;
  icon: string;
  name: string;
  description: string;
  quantity: number;
}

export interface ResourceDrop {
  itemId: InventoryItemId;
  amount: number;
}

export type InventoryUiCopy = {
  title: string;
  subtitle: string;
  empty: string;
  slots: (used: number, capacity: number) => string;
  collected: (items: string) => string;
  alreadyCollected: string;
  bagFull: string;
  saved: string;
  saveError: string;
};

const ITEM_COPY: Record<AppLanguage, Record<InventoryItemId, { name: string; description: string }>> = {
  en: {
    wood: { name: 'Meadow wood', description: 'A sturdy piece gathered from a fallen branch.' },
    leaf: { name: 'Soft leaf', description: 'A fresh leaf with a little meadow scent.' },
    petal: { name: 'Bloom petal', description: 'A bright petal saved before the breeze carries it away.' },
    seed: { name: 'Wild seed', description: 'A tiny promise of something that may grow.' },
    thread: { name: 'Golden thread', description: 'A short spool of thread found near a cozy home.' },
    glass_bead: { name: 'Glass bead', description: 'A smooth little bead that catches the light.' },
    
    'lumen-petal': { name: 'Lumen petal', description: 'A luminous petal gathered from a Worldseed bloom.' },

    'moon-bloom': { name: 'Moon bloom', description: 'A moonlit blossom from the Worldseed garden.' },

    'resonance-shard': { name: 'Resonance shard', description: 'A crystal fragment that hums with garden resonance.' },

    'stardust': { name: 'Stardust', description: 'Fine starry dust left by a Stardust Orchid.' },

    'aurora-pollen': { name: 'Aurora pollen', description: 'Shimmering pollen from a rare Aurora Bloom.' },

    'echo-seed': { name: 'Echo seed', description: 'A seed that carries a faint echo of its parent flower.' },

    petal_bookmark: { name: 'Petal bookmark', description: 'A handmade bookmark pressed with a meadow bloom.' },
    woven_lantern: { name: 'Woven lantern', description: 'A warm little lantern woven from timber and thread.' },
    garden_stool: { name: 'Garden stool', description: 'A sturdy handmade stool for a quiet garden corner.' },
    starwind_chime: { name: 'Starwind chime', description: 'A delicate chime that catches the evening breeze.' }
  },
  vi: {
    wood: { name: 'Gỗ đồng cỏ', description: 'Một mẩu gỗ chắc chắn nhặt từ cành cây rơi.' },
    leaf: { name: 'Lá non', description: 'Chiếc lá tươi mang theo hương đồng cỏ.' },
    petal: { name: 'Cánh hoa', description: 'Cánh hoa rực rỡ được giữ lại trước khi gió cuốn đi.' },
    seed: { name: 'Hạt giống dại', description: 'Mầm sống bé xíu có thể nảy nở một ngày nào đó.' },
    thread: { name: 'Chỉ vàng', description: 'Cuộn chỉ nhỏ tìm thấy gần một mái nhà ấm cúng.' },
    glass_bead: { name: 'Hạt thủy tinh', description: 'Viên hạt nhẵn bóng có thể bắt lấy ánh sáng.' },
    
    'lumen-petal': { name: 'Cánh hoa Lumen', description: 'Cánh hoa phát sáng thu được từ một bông Worldseed.' },

    'moon-bloom': { name: 'Hoa trăng', description: 'Bông hoa ánh trăng nở trong khu vườn Worldseed.' },

    'resonance-shard': { name: 'Mảnh cộng hưởng', description: 'Mảnh tinh thể ngân vang cộng hưởng của khu vườn.' },

    'stardust': { name: 'Bụi sao', description: 'Lớp bụi sao mịn còn lại từ hoa lan Stardust.' },

    'aurora-pollen': { name: 'Phấn cực quang', description: 'Phấn lấp lánh từ một đóa Aurora Bloom hiếm.' },

    'echo-seed': { name: 'Hạt giống vọng âm', description: 'Hạt giống lưu giữ dư âm của bông hoa mẹ.' },

    petal_bookmark: { name: 'Dấu sách cánh hoa', description: 'Dấu sách thủ công ép một bông hoa đồng cỏ.' },
    woven_lantern: { name: 'Đèn lồng đan', description: 'Chiếc đèn ấm áp đan từ gỗ và chỉ.' },
    garden_stool: { name: 'Ghế đôn sân vườn', description: 'Chiếc ghế thủ công chắc chắn cho góc vườn yên tĩnh.' },
    starwind_chime: { name: 'Chuông gió sao', description: 'Chuông nhỏ tinh tế đón làn gió chiều.' }
  },
  ja: {
    wood: { name: '草原の木材', description: '落ちた枝から集めた丈夫な木片。' },
    leaf: { name: 'やわらかな葉', description: '草原の香りがする新鮮な葉っぱ。' },
    petal: { name: '花びら', description: '風に飛ばされる前に集めた鮮やかな花びら。' },
    seed: { name: '野の種', description: 'いつか芽吹くかもしれない小さな約束。' },
    thread: { name: '金色の糸', description: '温かな家のそばで見つけた短い糸巻き。' },
    glass_bead: { name: 'ガラス玉', description: '光を受けてきらめく滑らかな小さな玉。' },
    
    'lumen-petal': { name: 'ルーメンの花びら', description: 'ワールドシードの花から集めた、ほのかに光る花びら。' },

    'moon-bloom': { name: '月光花', description: 'ワールドシードの庭で咲いた月明かりの花。' },

    'resonance-shard': { name: '共鳴の欠片', description: '庭の共鳴をかすかに奏でる結晶片。' },

    'stardust': { name: '星屑', description: 'スターダストオーキッドに残された細かな星の粉。' },

    'aurora-pollen': { name: 'オーロラ花粉', description: '珍しいオーロラブルームから採れたきらめく花粉。' },

    'echo-seed': { name: 'こだまの種', description: '親花のかすかな響きを宿した種。' },

    petal_bookmark: { name: '花びらのしおり', description: '草原の花を押し花にした手作りのしおり。' },
    woven_lantern: { name: '編み込みランタン', description: '木材と糸で編んだ温かな小さなランタン。' },
    garden_stool: { name: '庭のスツール', description: '静かな庭の片隅に置く丈夫な手作り椅子。' },
    starwind_chime: { name: '星風の風鈴', description: '夕風を受けて揺れる繊細な風鈴。' }
  },
  'zh-CN': {
    wood: { name: '草甸木材', description: '从掉落的树枝上收集到的结实木料。' },
    leaf: { name: '柔软树叶', description: '带着一点草甸气息的新鲜叶片。' },
    petal: { name: '花瓣', description: '趁微风带走它之前留下的一片鲜艳花瓣。' },
    seed: { name: '野生种子', description: '一份小小的希望，也许有一天会发芽。' },
    thread: { name: '金色丝线', description: '在温馨小屋附近发现的一小卷丝线。' },
    glass_bead: { name: '玻璃珠', description: '一颗光滑的小珠子，在光下闪闪发亮。' },
    
    'lumen-petal': { name: '流明花瓣', description: '从世界种子花朵上采集的微光花瓣。' },

    'moon-bloom': { name: '月辉花', description: '在世界种子花园中绽放的月光花。' },

    'resonance-shard': { name: '共鸣碎片', description: '会发出花园共鸣的晶体碎片。' },

    'stardust': { name: '星尘', description: '星尘兰留下的细小星屑。' },

    'aurora-pollen': { name: '极光花粉', description: '从稀有极光花上采集的闪亮花粉。' },

    'echo-seed': { name: '回响种子', description: '承载着母花微弱回响的种子。' },

    petal_bookmark: { name: '花瓣书签', description: '压有草甸小花的手工书签。' },
    woven_lantern: { name: '编织灯笼', description: '用木料和丝线编成的温暖小灯笼。' },
    garden_stool: { name: '花园小凳', description: '适合安静花园角落的结实手工小凳。' },
    starwind_chime: { name: '星风风铃', description: '能迎接傍晚微风的精致风铃。' }
  },
  hi: {
    wood: { name: 'मैदानी लकड़ी', description: 'गिरी हुई शाखा से मिला एक मज़बूत लकड़ी का टुकड़ा।' },
    leaf: { name: 'नरम पत्ती', description: 'मैदान की हल्की खुशबू वाली ताज़ी पत्ती।' },
    petal: { name: 'फूल की पंखुड़ी', description: 'हवा के उड़ा ले जाने से पहले संभाली गई रंगीन पंखुड़ी।' },
    seed: { name: 'जंगली बीज', description: 'एक छोटी-सी उम्मीद जो कभी अंकुर बन सकती है।' },
    thread: { name: 'सुनहरा धागा', description: 'आरामदायक घर के पास मिली धागे की छोटी रील।' },
    glass_bead: { name: 'काँच का मोती', description: 'चिकना छोटा मोती जो रोशनी पकड़ लेता है।' },
    
    'lumen-petal': { name: 'ल्यूमेन पंखुड़ी', description: 'वर्ल्डसीड के फूल से मिली हल्की चमकती पंखुड़ी।' },

    'moon-bloom': { name: 'चंद्र पुष्प', description: 'वर्ल्डसीड बगीचे में खिला चाँदनी का फूल।' },

    'resonance-shard': { name: 'अनुनाद खंड', description: 'बगीचे की गूँज से कंपन करता क्रिस्टल का टुकड़ा।' },

    'stardust': { name: 'तारक धूल', description: 'स्टारडस्ट ऑर्किड से बची महीन तारकीय धूल।' },

    'aurora-pollen': { name: 'ऑरोरा पराग', description: 'दुर्लभ ऑरोरा ब्लूम से मिला चमकता पराग।' },

    'echo-seed': { name: 'प्रतिध्वनि बीज', description: 'अपने मूल फूल की हल्की गूँज सँजोए बीज।' },

    petal_bookmark: { name: 'पंखुड़ी बुकमार्क', description: 'मैदानी फूल को दबाकर बनाया गया हस्तनिर्मित बुकमार्क।' },
    woven_lantern: { name: 'बुनी हुई लालटेन', description: 'लकड़ी और धागे से बुनी गर्माहट भरी छोटी लालटेन।' },
    garden_stool: { name: 'बगीचे का स्टूल', description: 'बगीचे के शांत कोने के लिए मज़बूत हस्तनिर्मित स्टूल।' },
    starwind_chime: { name: 'तारों की पवन घंटी', description: 'शाम की हवा में झूलने वाली नाज़ुक घंटी।' }
  },
  ko: {
    wood: { name: '초원 나무 조각', description: '바닥에 떨어진 가지에서 모은 튼튼한 나무 조각.' },
    leaf: { name: '부드러운 잎', description: '초원의 향기가 살짝 남아 있는 싱그러운 잎.' },
    petal: { name: '꽃잎', description: '바람에 날아가기 전에 소중히 모아 둔 꽃잎.' },
    seed: { name: '야생 씨앗', description: '언젠가 싹을 틔울지도 모르는 작은 가능성.' },
    thread: { name: '황금 실', description: '아늑한 집 근처에서 발견한 작은 실타래.' },
    glass_bead: { name: '유리 구슬', description: '빛을 받아 반짝이는 매끄러운 작은 구슬.' },
    
    'lumen-petal': { name: '루멘 꽃잎', description: '월드시드 꽃에서 모은 은은하게 빛나는 꽃잎.' },

    'moon-bloom': { name: '달빛 꽃', description: '월드시드 정원에서 피어난 달빛 꽃.' },

    'resonance-shard': { name: '공명 조각', description: '정원의 공명을 희미하게 울리는 수정 조각.' },

    'stardust': { name: '별가루', description: '스타더스트 오키드에 남은 고운 별가루.' },

    'aurora-pollen': { name: '오로라 꽃가루', description: '희귀한 오로라 블룸에서 얻은 반짝이는 꽃가루.' },

    'echo-seed': { name: '메아리 씨앗', description: '부모 꽃의 희미한 울림을 간직한 씨앗.' },

    petal_bookmark: { name: '꽃잎 책갈피', description: '초원 꽃을 눌러 담은 수제 책갈피.' },
    woven_lantern: { name: '짜임 등불', description: '목재와 실로 엮은 따뜻한 작은 등불.' },
    garden_stool: { name: '정원 스툴', description: '조용한 정원 한쪽에 놓기 좋은 튼튼한 수제 의자.' },
    starwind_chime: { name: '별바람 풍경', description: '저녁 바람을 받아 흔들리는 섬세한 풍경.' }
  }
};

const UI_COPY: Record<AppLanguage, InventoryUiCopy> = {
  en: {
    title: 'Pocket Inventory', subtitle: 'Gather little things as you explore.',
    empty: 'Your bag is empty. Explore trees, flowers and homes to find materials.',
    slots: (used, capacity) => used + ' / ' + capacity + ' slots used',
    collected: (items) => 'Collected · ' + items,
    alreadyCollected: 'You have already gathered from this spot.',
    bagFull: 'Your bag is full. Make room before gathering here.',
    saved: 'Inventory saved on this device.',
    saveError: 'Inventory could not be saved. Your previous save was kept.'
  },
  vi: {
    title: 'Túi đồ', subtitle: 'Nhặt những món đồ nhỏ trên đường khám phá.',
    empty: 'Túi đang trống. Hãy tương tác với cây, hoa và nhà để tìm nguyên liệu.',
    slots: (used, capacity) => 'Đã dùng ' + used + ' / ' + capacity + ' ô',
    collected: (items) => 'Đã nhặt · ' + items,
    alreadyCollected: 'Bạn đã thu thập ở vị trí này rồi.',
    bagFull: 'Túi đã đầy. Hãy dành chỗ trước khi thu thập tiếp.',
    saved: 'Túi đồ đã được lưu trên thiết bị này.',
    saveError: 'Không thể lưu túi đồ. Bản lưu trước đó vẫn được giữ nguyên.'
  },
  ja: {
    title: 'ポケットバッグ', subtitle: '探索しながら小さな素材を集めよう。',
    empty: 'バッグは空です。木、花、家を調べて素材を見つけましょう。',
    slots: (used, capacity) => used + ' / ' + capacity + ' スロット使用中',
    collected: (items) => '入手 · ' + items,
    alreadyCollected: 'この場所からはすでに集めています。',
    bagFull: 'バッグがいっぱいです。空きを作ってから集めてください。',
    saved: 'バッグをこの端末に保存しました。',
    saveError: 'バッグを保存できませんでした。以前のセーブは保護されています。'
  },
  'zh-CN': {
    title: '随身背包', subtitle: '探索时收集一些小小的材料。',
    empty: '背包还是空的。调查树木、花朵和房屋来寻找材料吧。',
    slots: (used, capacity) => '已使用 ' + used + ' / ' + capacity + ' 格',
    collected: (items) => '已收集 · ' + items,
    alreadyCollected: '这个地点已经收集过了。',
    bagFull: '背包已满，请先腾出空间再收集。',
    saved: '背包已保存在这台设备上。',
    saveError: '背包保存失败，之前的存档仍然保留。'
  },
  hi: {
    title: 'जेब की इन्वेंटरी', subtitle: 'दुनिया घूमते हुए छोटी-छोटी चीज़ें जुटाएँ।',
    empty: 'बैग खाली है। सामग्री पाने के लिए पेड़ों, फूलों और घरों को देखें।',
    slots: (used, capacity) => used + ' / ' + capacity + ' स्लॉट इस्तेमाल हुए',
    collected: (items) => 'मिला · ' + items,
    alreadyCollected: 'इस जगह से आप पहले ही सामान जुटा चुके हैं।',
    bagFull: 'बैग भर गया है। दोबारा जुटाने से पहले जगह बनाएँ।',
    saved: 'इन्वेंटरी इस डिवाइस पर सेव है।',
    saveError: 'इन्वेंटरी सेव नहीं हो सकी। पिछला सेव सुरक्षित रखा गया है।'
  },
  ko: {
    title: '주머니 가방', subtitle: '세계를 탐험하며 작은 재료를 모아 보세요.',
    empty: '가방이 비어 있어요. 나무, 꽃, 집을 살펴 재료를 찾아보세요.',
    slots: (used, capacity) => used + ' / ' + capacity + '칸 사용 중',
    collected: (items) => '획득 · ' + items,
    alreadyCollected: '이 장소에서는 이미 재료를 모았어요.',
    bagFull: '가방이 가득 찼어요. 공간을 만든 뒤 다시 모아 주세요.',
    saved: '가방을 이 기기에 저장했어요.',
    saveError: '가방을 저장하지 못했어요. 이전 저장 데이터는 보존했어요.'
  }
};

const RESOURCE_DROPS: Record<GatherableDecorationType, readonly ResourceDrop[]> = {
  tree: [{ itemId: 'wood', amount: 1 }, { itemId: 'leaf', amount: 1 }],
  flower: [{ itemId: 'petal', amount: 2 }, { itemId: 'seed', amount: 1 }],
  house: [{ itemId: 'thread', amount: 1 }, { itemId: 'glass_bead', amount: 1 }]
};

const ITEM_IDS = new Set<string>(INVENTORY_ITEMS.map((item) => item.id));

export function createDefaultInventory(): InventoryState {
  return { schemaVersion: INVENTORY_SCHEMA_VERSION, items: {}, harvestedNodes: [] };
}

export function isInventoryItemId(value: unknown): value is InventoryItemId {
  return typeof value === 'string' && ITEM_IDS.has(value);
}

export function isValidInventoryState(value: unknown): value is InventoryState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.schemaVersion !== INVENTORY_SCHEMA_VERSION ||
      !candidate.items || typeof candidate.items !== 'object' || Array.isArray(candidate.items) ||
      !Array.isArray(candidate.harvestedNodes) ||
      candidate.harvestedNodes.length > MAX_TRACKED_HARVESTS) return false;

  const entries = Object.entries(candidate.items as Record<string, unknown>);
  if (entries.length > INVENTORY_ITEMS.length ||
      !entries.every(([id, quantity]) => isInventoryItemId(id) &&
        Number.isInteger(quantity) && (quantity as number) >= 1 &&
        (quantity as number) <= INVENTORY_SLOT_CAPACITY * INVENTORY_STACK_LIMIT)) {
    return false;
  }
  const usedSlots = entries.reduce((total, [, quantity]) =>
    total + Math.ceil((quantity as number) / INVENTORY_STACK_LIMIT), 0);
  if (usedSlots > INVENTORY_SLOT_CAPACITY) return false;
  const nodes = candidate.harvestedNodes;
  return nodes.every((node) => typeof node === 'string' && node.length > 0 && node.length <= 180) &&
    new Set(nodes).size === nodes.length;
}

export function serializeInventoryState(inventory: InventoryState): string {
  if (!isValidInventoryState(inventory)) throw new Error('Cannot save an invalid inventory.');
  return JSON.stringify({
    schemaVersion: INVENTORY_SCHEMA_VERSION,
    items: Object.fromEntries(Object.entries(inventory.items).sort(([left], [right]) => left.localeCompare(right))),
    harvestedNodes: inventory.harvestedNodes.slice(-MAX_TRACKED_HARVESTS)
  });
}

export function parseInventoryState(serialized: string): InventoryState {
  if (serialized.length > 96 * 1024) throw new RangeError('Inventory data exceeds the 96 KB safety limit.');
  let parsed: unknown;
  try { parsed = JSON.parse(serialized); }
  catch { throw new Error('Inventory contains invalid JSON.'); }
  if (!isValidInventoryState(parsed)) throw new Error('Inventory data is invalid or unsupported.');
  return {
    schemaVersion: INVENTORY_SCHEMA_VERSION,
    items: { ...parsed.items },
    harvestedNodes: [...parsed.harvestedNodes]
  };
}

export function getInventorySlotCount(inventory: InventoryState): number {
  return Object.values(inventory.items).reduce(
    (used, quantity) => used + Math.ceil(quantity / INVENTORY_STACK_LIMIT),
    0
  );
}

export function getInventoryEntries(inventory: InventoryState, language: AppLanguage): InventoryEntry[] {
  return INVENTORY_ITEMS.flatMap((definition) => {
    const quantity = inventory.items[definition.id] ?? 0;
    if (quantity <= 0) return [];
    const copy = ITEM_COPY[language][definition.id];
    return [{ id: definition.id, icon: definition.icon, name: copy.name, description: copy.description, quantity }];
  });
}

export function getInventoryItemCopy(itemId: InventoryItemId, language: AppLanguage): { name: string; description: string } {
  return ITEM_COPY[language][itemId];
}

export function getInventoryUiCopy(language: AppLanguage): InventoryUiCopy {
  return UI_COPY[language];
}

export function addInventoryItem(
  inventory: InventoryState,
  itemId: InventoryItemId,
  amount: number
): { inventory: InventoryState; added: number; remaining: number } {
  if (!isInventoryItemId(itemId) || !Number.isInteger(amount) || amount < 1) {
    return { inventory, added: 0, remaining: Math.max(0, Number.isFinite(amount) ? amount : 0) };
  }
  const current = inventory.items[itemId] ?? 0;
  const usedSlots = getInventorySlotCount(inventory);
  const currentItemSlots = Math.ceil(current / INVENTORY_STACK_LIMIT);
  const roomInExistingStack = currentItemSlots * INVENTORY_STACK_LIMIT - current;
  const freeSlots = INVENTORY_SLOT_CAPACITY - usedSlots;
  const room = roomInExistingStack + freeSlots * INVENTORY_STACK_LIMIT;
  const added = Math.min(amount, room);
  if (added <= 0) return { inventory, added: 0, remaining: amount };
  return {
    inventory: {
      ...inventory,
      items: { ...inventory.items, [itemId]: current + added }
    },
    added,
    remaining: amount - added
  };
}

export function removeInventoryItem(
  inventory: InventoryState,
  itemId: InventoryItemId,
  amount: number
): { inventory: InventoryState; removed: number } {
  const current = inventory.items[itemId] ?? 0;
  if (!Number.isInteger(amount) || amount < 1 || current < amount) {
    return { inventory, removed: 0 };
  }
  const items = { ...inventory.items };
  const remaining = current - amount;
  if (remaining === 0) delete items[itemId];
  else items[itemId] = remaining;
  return { inventory: { ...inventory, items }, removed: amount };
}

export function collectWorldObject(
  inventory: InventoryState,
  worldId: string,
  objectId: string,
  decorationType: string
): { inventory: InventoryState; status: 'collected' | 'already-collected' | 'bag-full' | 'unsupported'; drops: readonly ResourceDrop[] } {
  if (typeof worldId !== 'string' || !worldId.trim() ||
      typeof objectId !== 'string' || !objectId.trim() ||
      worldId.length + objectId.length + 1 > 180 ||
      (decorationType !== 'tree' && decorationType !== 'flower' && decorationType !== 'house')) {
    return { inventory, status: 'unsupported', drops: [] };
  }

  const nodeKey = worldId.trim() + '/' + objectId.trim();
  if (inventory.harvestedNodes.includes(nodeKey)) {
    return { inventory, status: 'already-collected', drops: [] };
  }

  const drops = RESOURCE_DROPS[decorationType];
  let next = inventory;
  for (const drop of drops) {
    const result = addInventoryItem(next, drop.itemId, drop.amount);
    if (result.remaining > 0) return { inventory, status: 'bag-full', drops: [] };
    next = result.inventory;
  }

  return {
    inventory: {
      ...next,
      harvestedNodes: [...next.harvestedNodes, nodeKey].slice(-MAX_TRACKED_HARVESTS)
    },
    status: 'collected',
    drops
  };
}
