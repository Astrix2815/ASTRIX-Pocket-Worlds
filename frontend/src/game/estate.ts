import type { AppLanguage } from './language';

import {
  addInventoryItem,
  removeInventoryItem,
  type InventoryItemId,
  type InventoryState
} from "./inventory";

export const ESTATE_SCHEMA_VERSION = 1 as const;
export const ESTATE_STARTING_COINS = 2400;

export const ESTATE_PLOTS = Object.freeze([
  { id: "lot-northwest", x: 10, y: 42, price: 450, size: "6×6" },
  { id: "lot-northeast", x: 24, y: 42, price: 450, size: "6×6" },
  { id: "lot-southwest", x: 10, y: 50, price: 450, size: "6×6" },
  { id: "lot-southeast", x: 24, y: 50, price: 450, size: "6×6" }
] as const);

export const ESTATE_MATERIALS = Object.freeze([
  { id: "wood", price: 8, pack: 10 },
  { id: "leaf", price: 3, pack: 10 },
  { id: "petal", price: 4, pack: 10 },
  { id: "seed", price: 2, pack: 10 },
  { id: "thread", price: 12, pack: 5 },
  { id: "glass_bead", price: 16, pack: 5 }
] as const);

export const HOUSE_STYLES = ["cottage", "townhouse", "observatory", "forest-cabin", "garden-house"] as const;
export type HouseStyle = (typeof HOUSE_STYLES)[number];
export type EstateMaterialId = (typeof ESTATE_MATERIALS)[number]["id"];

export interface EstateBuilding {
  plotId: string;
  style: HouseStyle;
  builtAt: string;
}

export interface EstateState {
  schemaVersion: typeof ESTATE_SCHEMA_VERSION;
  coins: number;
  ownedPlots: string[];
  buildings: EstateBuilding[];
}

export function createDefaultEstateState(): EstateState {
  return { schemaVersion: ESTATE_SCHEMA_VERSION, coins: ESTATE_STARTING_COINS, ownedPlots: [], buildings: [] };
}

export function isValidEstateState(value: unknown): value is EstateState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.schemaVersion !== ESTATE_SCHEMA_VERSION ||
      !Number.isSafeInteger(candidate.coins) || (candidate.coins as number) < 0 ||
      (candidate.coins as number) > 2_000_000_000 ||
      !Array.isArray(candidate.ownedPlots) || candidate.ownedPlots.length > ESTATE_PLOTS.length ||
      !Array.isArray(candidate.buildings) || candidate.buildings.length > ESTATE_PLOTS.length) return false;
  const owned = candidate.ownedPlots;
  if (!owned.every((id) => typeof id === "string" && ESTATE_PLOTS.some((plot) => plot.id === id)) ||
      new Set(owned).size !== owned.length) return false;
  const built = candidate.buildings as unknown[];
  const builtIds = new Set<string>();
  for (const raw of built) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const building = raw as Record<string, unknown>;
    if (typeof building.plotId !== "string" || !owned.includes(building.plotId) ||
        !HOUSE_STYLES.includes(building.style as HouseStyle) ||
        typeof building.builtAt !== "string" || !Number.isFinite(Date.parse(building.builtAt)) ||
        builtIds.has(building.plotId)) return false;
    builtIds.add(building.plotId);
  }
  return true;
}

export function parseEstateState(serialized: string): EstateState {
  if (serialized.length > 32 * 1024) throw new RangeError("Estate data exceeds the 32 KB limit.");
  let value: unknown;
  try { value = JSON.parse(serialized); }
  catch { throw new Error("Estate data contains invalid JSON."); }
  if (!isValidEstateState(value)) throw new Error("Estate data is invalid or unsupported.");
  return {
    schemaVersion: ESTATE_SCHEMA_VERSION,
    coins: value.coins,
    ownedPlots: [...value.ownedPlots],
    buildings: value.buildings.map((building) => ({ ...building }))
  };
}

export function serializeEstateState(state: EstateState): string {
  if (!isValidEstateState(state)) throw new Error("Cannot save an invalid estate.");
  return JSON.stringify({
    schemaVersion: ESTATE_SCHEMA_VERSION,
    coins: state.coins,
    ownedPlots: [...state.ownedPlots].sort(),
    buildings: [...state.buildings].sort((a, b) => a.plotId.localeCompare(b.plotId))
  });
}

export type EstateActionResult =
  | { ok: true; state: EstateState; inventory: InventoryState; message: string }
  | { ok: false; state: EstateState; inventory: InventoryState; code: string; message: string };

function failure(state: EstateState, inventory: InventoryState, code: string, message: string): EstateActionResult {
  return { ok: false, state, inventory, code, message };
}

export function buyEstatePlot(state: EstateState, inventory: InventoryState, plotId: string): EstateActionResult {
  const plot = ESTATE_PLOTS.find((candidate) => candidate.id === plotId);
  if (!plot) return failure(state, inventory, "PLOT_NOT_FOUND", "This land plot is not available.");
  if (state.ownedPlots.includes(plotId)) return failure(state, inventory, "PLOT_ALREADY_OWNED", "You already own this plot.");
  if (state.coins < plot.price) return failure(state, inventory, "NOT_ENOUGH_COINS", "You need more coins to buy this land.");
  const next: EstateState = { ...state, coins: state.coins - plot.price, ownedPlots: [...state.ownedPlots, plotId] };
  return { ok: true, state: next, inventory, message: "Land purchased. This plot is now yours." };
}

export function buyEstateMaterial(
  state: EstateState,
  inventory: InventoryState,
  materialId: EstateMaterialId,
  packs = 1
): EstateActionResult {
  const material = ESTATE_MATERIALS.find((candidate) => candidate.id === materialId);
  if (!material || !Number.isInteger(packs) || packs < 1 || packs > 20) {
    return failure(state, inventory, "INVALID_MATERIAL_ORDER", "Choose a valid material and pack quantity.");
  }
  const cost = material.price * packs;
  if (state.coins < cost) return failure(state, inventory, "NOT_ENOUGH_COINS", "You need more coins for these materials.");
  const added = addInventoryItem(inventory, materialId as InventoryItemId, material.pack * packs);
  if (added.remaining > 0) return failure(state, inventory, "INVENTORY_FULL", "Make room in your bag before buying more materials.");
  return {
    ok: true,
    state: { ...state, coins: state.coins - cost },
    inventory: added.inventory,
    message: "Materials purchased and added to your bag."
  };
}

export function buildEstateHouse(
  state: EstateState,
  inventory: InventoryState,
  plotId: string,
  style: HouseStyle,
  now = new Date()
): EstateActionResult {
  if (!state.ownedPlots.includes(plotId)) return failure(state, inventory, "LAND_NOT_OWNED", "Buy this land before building on it.");
  if (!HOUSE_STYLES.includes(style)) return failure(state, inventory, "INVALID_HOUSE_STYLE", "Choose a valid house design.");
  if (state.buildings.some((building) => building.plotId === plotId)) {
    return failure(state, inventory, "PLOT_ALREADY_BUILT", "This plot already has a house.");
  }
  const requirements: ReadonlyArray<readonly [EstateMaterialId, number]> = [
    ["wood", 40], ["leaf", 10], ["thread", 5], ["glass_bead", 5]
  ];
  let nextInventory = inventory;
  for (const [itemId, amount] of requirements) {
    if ((nextInventory.items[itemId] ?? 0) < amount) {
      return failure(state, inventory, "MISSING_BUILDING_MATERIALS", "Buy 40 wood, 10 leaves, 5 thread and 5 glass beads before building.");
    }
    const removed = removeInventoryItem(nextInventory, itemId, amount);
    if (removed.removed !== amount) return failure(state, inventory, "MISSING_BUILDING_MATERIALS", "Some building materials are missing.");
    nextInventory = removed.inventory;
  }
  const building: EstateBuilding = { plotId, style, builtAt: now.toISOString() };
  return {
    ok: true,
    state: { ...state, buildings: [...state.buildings, building] },
    inventory: nextInventory,
    message: "Your house is built. Welcome home!"
  };
}

export interface EstateUiCopy {
  title: string;
  plot: string;
  available: string;
  owned: string;
  built: string;
  coins: string;
  buyLand: string;
  materials: string;
  pack: string;
  buyMaterials: string;
  houseStyle: string;
  buildHouse: string;
  close: string;
  choosePlot: string;
  purchaseSuccess: string;
  materialLabel: string;
  buildSection: string;
  requirements: string;
  materialNames: Record<EstateMaterialId, string>;
  houseStyles: Record<HouseStyle, string>;
}

const ESTATE_UI_COPY: Record<AppLanguage, EstateUiCopy> = {
  en: { title: "My Homestead", plot: "Land plot", available: "Available", owned: "Owned", built: "House built", coins: "Coins", buyLand: "Buy land · 450", materials: "Building materials", pack: "Packs", buyMaterials: "Buy materials", houseStyle: "House design", buildHouse: "Build house", close: "Close", choosePlot: "Choose a plot to begin.", purchaseSuccess: "Your land is ready.", materialLabel: "Material", buildSection: "Build your home", requirements: "Needs 40 wood · 10 leaves · 5 thread · 5 glass beads", materialNames: {"wood":"Wood","leaf":"Leaves","petal":"Petals","seed":"Seeds","thread":"Thread","glass_bead":"Glass beads"}, houseStyles: {"cottage":"Cozy cottage","townhouse":"Townhouse","observatory":"Astral observatory","forest-cabin":"Forest cabin","garden-house":"Garden house"} },
  vi: { title: "Mảnh đất của tôi", plot: "Lô đất", available: "Đang trống", owned: "Đã sở hữu", built: "Đã xây nhà", coins: "Xu", buyLand: "Mua đất · 450", materials: "Vật liệu xây dựng", pack: "Gói", buyMaterials: "Mua vật liệu", houseStyle: "Kiểu nhà", buildHouse: "Xây nhà", close: "Đóng", choosePlot: "Chọn một lô đất để bắt đầu.", purchaseSuccess: "Mảnh đất đã thuộc về bạn.", materialLabel: "Vật liệu", buildSection: "Xây dựng ngôi nhà", requirements: "Cần 40 gỗ · 10 lá · 5 chỉ · 5 hạt kính", materialNames: {"wood":"Gỗ","leaf":"Lá","petal":"Cánh hoa","seed":"Hạt giống","thread":"Chỉ","glass_bead":"Hạt kính"}, houseStyles: {"cottage":"Nhà nhỏ ấm cúng","townhouse":"Nhà phố","observatory":"Đài thiên văn tinh tú","forest-cabin":"Nhà gỗ trong rừng","garden-house":"Nhà vườn"} },
  ja: { title: "わたしの土地", plot: "土地", available: "空き地", owned: "所有済み", built: "建築済み", coins: "コイン", buyLand: "土地を購入 · 450", materials: "建築素材", pack: "セット", buyMaterials: "素材を購入", houseStyle: "家のデザイン", buildHouse: "家を建てる", close: "閉じる", choosePlot: "土地を選んで始めましょう。", purchaseSuccess: "土地を購入しました。", materialLabel: "素材", buildSection: "家を建てる", requirements: "必要素材：木材40 · 葉10 · 糸5 · ガラス玉5", materialNames: {"wood":"木材","leaf":"葉","petal":"花びら","seed":"種","thread":"糸","glass_bead":"ガラス玉"}, houseStyles: {"cottage":"小さなコテージ","townhouse":"タウンハウス","observatory":"星空の天文台","forest-cabin":"森のキャビン","garden-house":"ガーデンハウス"} },
  "zh-CN": { title: "我的家园", plot: "地块", available: "待购买", owned: "已拥有", built: "已建造", coins: "金币", buyLand: "购买土地 · 450", materials: "建筑材料", pack: "组", buyMaterials: "购买材料", houseStyle: "房屋样式", buildHouse: "建造房屋", close: "关闭", choosePlot: "选择一块土地开始建设。", purchaseSuccess: "这块土地现在属于你了。", materialLabel: "材料", buildSection: "建造你的房屋", requirements: "需要：木材40 · 树叶10 · 丝线5 · 玻璃珠5", materialNames: {"wood":"木材","leaf":"树叶","petal":"花瓣","seed":"种子","thread":"丝线","glass_bead":"玻璃珠"}, houseStyles: {"cottage":"温馨小屋","townhouse":"联排住宅","observatory":"星象观测站","forest-cabin":"森林木屋","garden-house":"花园小屋"} },
  hi: { title: "मेरा घर", plot: "ज़मीन", available: "उपलब्ध", owned: "आपकी ज़मीन", built: "घर बन गया", coins: "सिक्के", buyLand: "ज़मीन खरीदें · 450", materials: "निर्माण सामग्री", pack: "पैक", buyMaterials: "सामग्री खरीदें", houseStyle: "घर का डिज़ाइन", buildHouse: "घर बनाएँ", close: "बंद करें", choosePlot: "शुरू करने के लिए एक प्लॉट चुनें।", purchaseSuccess: "यह ज़मीन अब आपकी है।", materialLabel: "सामग्री", buildSection: "अपना घर बनाएँ", requirements: "आवश्यक: 40 लकड़ी · 10 पत्तियाँ · 5 धागे · 5 काँच के मोती", materialNames: {"wood":"लकड़ी","leaf":"पत्तियाँ","petal":"पंखुड़ियाँ","seed":"बीज","thread":"धागा","glass_bead":"काँच के मोती"}, houseStyles: {"cottage":"आरामदायक कॉटेज","townhouse":"टाउनहाउस","observatory":"तारों की वेधशाला","forest-cabin":"जंगल की झोपड़ी","garden-house":"बगीचे का घर"} },
  ko: { title: "나의 보금자리", plot: "대지", available: "분양 중", owned: "소유 중", built: "건축 완료", coins: "코인", buyLand: "땅 구매 · 450", materials: "건축 자재", pack: "묶음", buyMaterials: "자재 구매", houseStyle: "집 디자인", buildHouse: "집 짓기", close: "닫기", choosePlot: "땅을 골라 시작하세요.", purchaseSuccess: "이 땅은 이제 당신의 소유입니다.", materialLabel: "재료", buildSection: "나만의 집 짓기", requirements: "필요 재료: 나무 40 · 잎 10 · 실 5 · 유리 구슬 5", materialNames: {"wood":"나무","leaf":"잎","petal":"꽃잎","seed":"씨앗","thread":"실","glass_bead":"유리 구슬"}, houseStyles: {"cottage":"아늑한 오두막","townhouse":"타운하우스","observatory":"별빛 천문대","forest-cabin":"숲속 오두막","garden-house":"정원집"} }
};

export function getEstateUiCopy(language: AppLanguage): EstateUiCopy {
  return ESTATE_UI_COPY[language];
}

export function getEstatePlot(plotId: string) {
  return ESTATE_PLOTS.find((plot) => plot.id === plotId);
}
