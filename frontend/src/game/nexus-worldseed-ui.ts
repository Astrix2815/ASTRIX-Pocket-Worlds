import {
  getWorldClockSeason,
  type WorldClockSeason,
  type WorldClockState
} from '../core/world-clock';
import {
  WORLDSEED_SPECIES,
  WORLDSEED_HYBRIDS,
  WORLDSEED_PLOT_IDS,
  WORLDSEED_STARTER_SPECIES_IDS,
  WORLDSEED_GARDEN_STORAGE_KEY,
  parseLegacyWorldseedGardenSave,
  areLegacyWorldseedGardenSavesEqual,
  createWorldseedGarden,
  crossbreedWorldseed,
  getWorldseedGrowthStage,
  harvestWorldseed,
  plantWorldseed,
  waterWorldseed,
  type WorldseedGardenState,
  type WorldseedSpecies,
  type WorldseedJournalEntry
} from './nexus-worldseed';
import { getSavedAppLanguage, type AppLanguage } from './language';
import { getInventoryItemCopy, type InventoryState } from './inventory';
import { readPlayerSave, updatePlayerSave } from '../storage/player-save';
import { getPlayerSaveCloudClient, isOnlineAccountConfigured } from './auth-client';
import { syncNexusWorldSystemAreasToCloud } from './nexus-world-systems-cloud-sync';

const STORAGE_KEY = WORLDSEED_GARDEN_STORAGE_KEY;
const PLOT_IDS = WORLDSEED_PLOT_IDS;
interface SavedWorldseedGarden {
  schemaVersion: 1;
  garden: WorldseedGardenState;
  journal: WorldseedJournalEntry[];
}
const COPY: Readonly<Record<AppLanguage, {
  title: string; season: string; seed: string; first: string; second: string;
  plant: string; water: string; harvest: string; hybrid: string; empty: string;
  planted: string; watered: string; harvested: (itemName:string) => string; journal: string;
  noHarvest: string; bagFull: string; disclaimer: string; plot: (n: number) => string;
  stage: (value: string) => string; error: string;
}>> = {
  en: { title: 'Worldseed Garden', season: 'Current season', seed: 'Starter seed', first: 'First parent', second: 'Second parent', plant: 'Plant seed', water: 'Water', harvest: 'Harvest', hybrid: 'Create hybrid', empty: 'This plot is ready for a seed.', planted: 'Seed planted. The garden follows the shared town clock.', watered: 'Watering recorded.', harvested: (itemName) => `Harvested ${itemName}. Added one to Pocket Inventory.`, journal: 'Garden journal', noHarvest: 'No harvests yet.', bagFull: 'Pocket Inventory is full. Free a slot before harvesting.', disclaimer: 'Garden progress and harvest records are saved in Player Save v8 and included in manual cloud sync. Harvests add one matching item to Pocket Inventory; they do not change Farm v1 or coins.', plot: (n) => 'Plot ' + n, stage: (value) => value, error: 'This garden action is not available right now.' },
  vi: { title: 'Vườn Worldseed', season: 'Mùa hiện tại', seed: 'Hạt giống', first: 'Bố mẹ thứ nhất', second: 'Bố mẹ thứ hai', plant: 'Gieo hạt', water: 'Tưới nước', harvest: 'Thu hoạch', hybrid: 'Tạo giống lai', empty: 'Luống đất sẵn sàng gieo hạt.', planted: 'Đã gieo hạt. Khu vườn dùng đồng hồ chung của thị trấn.', watered: 'Đã ghi nhận tưới nước.', harvested: (itemName) => `Đã thu hoạch ${itemName} và thêm 1 vào Túi đồ.`, journal: 'Sổ thu hoạch', noHarvest: 'Chưa có lần thu hoạch nào.', bagFull: 'Túi đồ đã đầy. Hãy giải phóng một ô trước khi thu hoạch.', disclaimer: 'Tiến độ vườn và sổ thu hoạch được lưu trong Player Save v8 và đồng bộ cloud thủ công. Mỗi lần thu hoạch thêm một vật phẩm tương ứng vào Túi đồ; không thay đổi Farm v1 hoặc xu.', plot: (n) => 'Luống ' + n, stage: (value) => value, error: 'Hiện chưa thể thực hiện thao tác vườn này.' },
  ja: { title: 'ワールドシードガーデン', season: '現在の季節', seed: '種', first: '親植物 1', second: '親植物 2', plant: '植える', water: '水やり', harvest: '収穫', hybrid: '交配する', empty: 'この区画には種を植えられます。', planted: '種を植えました。街の共通時計に合わせて成長します。', watered: '水やりを記録しました。', harvested: (itemName) => `${itemName}を収穫し、ポケットインベントリに1個追加しました。`, journal: '庭の日誌', noHarvest: '収穫はまだありません。', bagFull: 'ポケットインベントリがいっぱいです。空きを作ってから収穫してください。', disclaimer: '庭の進行状況と収穫記録は Player Save v8 に保存され、手動クラウド同期に含まれます。収穫すると対応アイテムが1個ポケットインベントリに追加されます。Farm v1やコインは変更しません。', plot: (n) => '区画 ' + n, stage: (value) => value, error: 'この庭の操作は現在利用できません。' },
  'zh-CN': { title: 'Worldseed 花园', season: '当前季节', seed: '种子', first: '第一亲本', second: '第二亲本', plant: '播种', water: '浇水', harvest: '收获', hybrid: '培育杂交种', empty: '这块地已经准备好播种。', planted: '已播种。花园遵循城镇共用时钟。', watered: '已记录浇水。', harvested: (itemName) => `已收获${itemName}，并加入口袋背包 1 个。`, journal: '花园日志', noHarvest: '还没有收获记录。', bagFull: '口袋背包已满。请先腾出一个空位再收获。', disclaimer: '花园进度和收获记录保存在 Player Save v8 中，并包含在手动云同步内。每次收获会向口袋背包添加一个对应物品；不会更改 Farm v1 或金币。', plot: (n) => '地块 ' + n, stage: (value) => value, error: '当前无法执行此花园操作。' },
  hi: { title: 'वर्ल्डसीड गार्डन', season: 'वर्तमान मौसम', seed: 'बीज', first: 'पहला अभिभावक', second: 'दूसरा अभिभावक', plant: 'बीज लगाएँ', water: 'पानी दें', harvest: 'कटाई', hybrid: 'संकर बनाएँ', empty: 'यह क्यारी बीज लगाने के लिए तैयार है।', planted: 'बीज लगा दिया गया। बगीचा साझा नगर घड़ी का पालन करता है।', watered: 'पानी देने का रिकॉर्ड सहेजा गया।', harvested: (itemName) => `${itemName} की कटाई हुई और पॉकेट इन्वेंटरी में 1 जोड़ा गया।`, journal: 'बगीचा डायरी', noHarvest: 'अभी कोई कटाई नहीं हुई।', bagFull: 'पॉकेट इन्वेंटरी भरी हुई है। कटाई से पहले एक स्लॉट खाली करें।', disclaimer: 'बगीचे की प्रगति और कटाई रिकॉर्ड Player Save v8 में सहेजे जाते हैं और मैन्युअल क्लाउड सिंक में शामिल हैं। हर कटाई पर संबंधित एक वस्तु पॉकेट इन्वेंटरी में जुड़ती है; Farm v1 या सिक्के नहीं बदलते।', plot: (n) => 'क्यारी ' + n, stage: (value) => value, error: 'यह बगीचा क्रिया अभी उपलब्ध नहीं है।' },
  ko: { title: '월드시드 정원', season: '현재 계절', seed: '씨앗', first: '첫 번째 부모', second: '두 번째 부모', plant: '심기', water: '물 주기', harvest: '수확', hybrid: '교배종 만들기', empty: '이 밭에는 씨앗을 심을 수 있어요.', planted: '씨앗을 심었어요. 정원은 마을 공용 시계를 따릅니다.', watered: '물 주기를 기록했어요.', harvested: (itemName) => `${itemName}을 수확해 포켓 인벤토리에 1개 추가했어요.`, journal: '정원 일지', noHarvest: '아직 수확 기록이 없어요.', bagFull: '포켓 인벤토리가 가득 찼어요. 수확하기 전에 슬롯을 비워 주세요.', disclaimer: '정원 진행도와 수확 기록은 Player Save v8에 저장되며 수동 클라우드 동기화에 포함됩니다. 수확할 때마다 해당 아이템 1개가 포켓 인벤토리에 추가되며 Farm v1이나 코인은 변경하지 않습니다.', plot: (n) => '밭 ' + n, stage: (value) => value, error: '지금은 이 정원 작업을 할 수 없어요.' }
};
const CLOUD_COPY: Readonly<Record<AppLanguage, {
  action: string; syncing: string; synced(version: number): string; unavailable: string; failed: string;
}>> = {
  en: { action: 'Sync Garden to cloud', syncing: 'Syncing Garden and harvest journal…', synced: (version) => 'Garden synced to cloud · version ' + version + '.', unavailable: 'Sign in to Pocket Worlds to sync the Garden.', failed: 'Could not sync Garden to cloud:' },
  vi: { action: 'Đồng bộ Vườn lên cloud', syncing: 'Đang đồng bộ Vườn và sổ thu hoạch…', synced: (version) => 'Đã đồng bộ Vườn lên cloud · phiên bản ' + version + '.', unavailable: 'Hãy đăng nhập Pocket Worlds để đồng bộ Vườn.', failed: 'Không thể đồng bộ Vườn lên cloud:' },
  ja: { action: '庭をクラウドに同期', syncing: '庭と収穫日誌を同期しています…', synced: (version) => '庭をクラウドに同期しました · バージョン ' + version + '。', unavailable: '庭を同期するにはPocket Worldsにサインインしてください。', failed: '庭をクラウドに同期できませんでした:' },
  'zh-CN': { action: '将花园同步到云端', syncing: '正在同步花园和收获日志…', synced: (version) => '花园已同步到云端 · 版本 ' + version + '。', unavailable: '请先登录 Pocket Worlds，再同步花园。', failed: '无法将花园同步到云端：' },
  hi: { action: 'Garden को क्लाउड पर सिंक करें', syncing: 'Garden और कटाई डायरी सिंक हो रही है…', synced: (version) => 'Garden क्लाउड पर सिंक हुआ · संस्करण ' + version + '.', unavailable: 'Garden सिंक करने से पहले Pocket Worlds में साइन इन करें।', failed: 'Garden क्लाउड पर सिंक नहीं हो सका:' },
  ko: { action: '정원을 클라우드에 동기화', syncing: '정원과 수확 일지를 동기화하는 중…', synced: (version) => '정원을 클라우드에 동기화했습니다 · 버전 ' + version + '.', unavailable: '정원을 동기화하려면 Pocket Worlds에 로그인하세요.', failed: '정원을 클라우드에 동기화하지 못했습니다:' }
};
const SPECIES = new Map(WORLDSEED_SPECIES.map((species) => [species.id, species]));
function freshGarden(): SavedWorldseedGarden {
  return { schemaVersion: 1, garden: createWorldseedGarden(PLOT_IDS), journal: [] };
}
function parseSaved(value: unknown): SavedWorldseedGarden | null {
  try {
    const serialized = JSON.stringify(value);
    return typeof serialized === 'string' ? parseLegacyWorldseedGardenSave(serialized) : null;
  } catch {
    return null;
  }
}
function loadGarden(): SavedWorldseedGarden {
  const save = readPlayerSave(window.localStorage);
  const canonical: SavedWorldseedGarden = {
    schemaVersion: 1,
    garden: save.worldSystems.worldseedGarden,
    journal: [...save.worldSystems.worldseedJournal]
  };
  const hasUnifiedProgress = canonical.journal.length > 0 ||
    canonical.garden.unlockedSpecies.length > WORLDSEED_STARTER_SPECIES_IDS.length ||
    Object.values(canonical.garden.plots).some((plot) => plot.speciesId !== null);
  if (hasUnifiedProgress) return canonical;

  // Migrate an older standalone garden only when the v8 envelope is still empty.
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw && raw.length <= 32_768) {
      const legacy = parseSaved(JSON.parse(raw));
      if (legacy) {
        updatePlayerSave(window.localStorage, {
          worldSystems: {
            ...save.worldSystems,
            worldseedGarden: legacy.garden,
            worldseedJournal: legacy.journal
          }
        });
        window.localStorage.removeItem(STORAGE_KEY);
        return legacy;
      }
    }
  } catch { /* The validated v8 save remains authoritative if legacy migration fails. */ }
  return canonical;
}
function saveGarden(state: SavedWorldseedGarden, inventory?: InventoryState): void {
  const raw = JSON.stringify(state);
  if (new TextEncoder().encode(raw).byteLength > 32_768) throw new RangeError('Garden state is too large.');
  const legacyRaw = window.localStorage.getItem(STORAGE_KEY);
  const save = readPlayerSave(window.localStorage);
  updatePlayerSave(window.localStorage, {
    ...(inventory ? { inventory } : {}),
    worldSystems: {
      ...save.worldSystems,
      worldseedGarden: state.garden,
      worldseedJournal: state.journal
    }
  });

  // Delete only a legacy copy that is byte-equivalent in meaning to the v8
  // state just committed. A conflicting pre-cloud Garden remains recoverable.
  if (legacyRaw !== null) {
    try {
      const legacy = parseLegacyWorldseedGardenSave(legacyRaw);
      if (areLegacyWorldseedGardenSavesEqual(legacy, state)) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Invalid or ambiguous legacy bytes remain untouched for recovery.
    }
  }
}
function node<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, label: string): HTMLElementTagNameMap[K] {
  const item = document.createElement(tag);
  item.className = className;
  item.textContent = label;
  return item;
}
function selectNode(label: string, options: readonly { id: string; name: string }[], selected = ''): HTMLLabelElement {
  const wrapper = document.createElement('label');
  wrapper.className = 'worldseed-select-label';
  const caption = node('span', '', label);
  const select = document.createElement('select');
  select.dataset.worldseedSelect = label;
  for (const option of options) {
    const item = document.createElement('option');
    item.value = option.id;
    item.textContent = option.name;
    select.append(item);
  }
  if (selected) select.value = selected;
  wrapper.append(caption, select);
  return wrapper;
}
const dialog = document.querySelector<HTMLDialogElement>('#play-worldseed-dialog');
const status = document.querySelector<HTMLElement>('#play-worldseed-status');
const plotsRoot = document.querySelector<HTMLElement>('#play-worldseed-plots');
const seasonLabel = document.querySelector<HTMLElement>('#play-worldseed-season');
const cloudSyncButton = document.createElement('button');
cloudSyncButton.type = 'button';
cloudSyncButton.id = 'play-worldseed-cloud-sync';
cloudSyncButton.className = 'button button-quiet worldseed-cloud-sync';
seasonLabel?.after(cloudSyncButton);
let cloudSyncBusy = false;
const seedSelectRoot = document.querySelector<HTMLElement>('#play-worldseed-seed-select');
const parentSelectRoot = document.querySelector<HTMLElement>('#play-worldseed-parent-selects');
const journalRoot = document.querySelector<HTMLElement>('#play-worldseed-journal');
const closeButton = document.querySelector<HTMLButtonElement>('#play-worldseed-close');
let saved = freshGarden();
let clock: WorldClockState | null = null;
let selectedSeed = 'lumen-petal';
let selectedParents: [string, string] = ['lumen-petal', 'moon-bloom'];
function nowIso(): string {
  return new Date(clock?.worldTimeMs ?? Date.now()).toISOString();
}
function season(): WorldClockSeason {
  return clock ? getWorldClockSeason(clock) : 'spring';
}
function render(): void {
  if (!dialog || !status || !plotsRoot || !seasonLabel || !seedSelectRoot || !parentSelectRoot || !journalRoot) return;
  const language = getSavedAppLanguage();
  const copy = COPY[language];
  const cloudCopy = CLOUD_COPY[language];
  cloudSyncButton.textContent = cloudCopy.action;
  cloudSyncButton.title = isOnlineAccountConfigured() ? cloudCopy.action : cloudCopy.unavailable;
  cloudSyncButton.disabled = cloudSyncBusy || !isOnlineAccountConfigured();
  const currentSeason = season();
  seasonLabel.textContent = copy.season + ' · ' + currentSeason;
  seedSelectRoot.replaceChildren();
  const availableSeeds = saved.garden.unlockedSpecies
    .map((id) => SPECIES.get(id))
    .filter((species): species is WorldseedSpecies => Boolean(species))
    .filter((species) => species.seasons.includes(currentSeason));
  if (!availableSeeds.some((species) => species.id === selectedSeed)) selectedSeed = availableSeeds[0]?.id ?? '';
  const seedLabel = selectNode(copy.seed, availableSeeds.map((species) => ({ id: species.id, name: species.name })), selectedSeed);
  const seedSelect = seedLabel.querySelector('select');
  seedSelect?.addEventListener('change', () => { selectedSeed = seedSelect.value; });
  seedSelectRoot.append(seedLabel);

  parentSelectRoot.replaceChildren();
  const validParentIds = new Set<string>(WORLDSEED_HYBRIDS.flatMap((recipe) => [...recipe.parents]));
  const harvestedParentIds = [...new Set(saved.journal
    .map((entry) => entry.speciesId).filter((id) => validParentIds.has(id)))];
  if (!harvestedParentIds.includes(selectedParents[0])) selectedParents[0] = harvestedParentIds[0] ?? '';
  if (!harvestedParentIds.includes(selectedParents[1])) selectedParents[1] = harvestedParentIds[1] ?? '';
  const parentOptions = harvestedParentIds
    .map((id) => SPECIES.get(id)).filter((item): item is WorldseedSpecies => Boolean(item))
    .map((species) => ({ id: species.id, name: species.name }));
  const parentA = selectNode(copy.first, parentOptions, selectedParents[0]);
  const parentB = selectNode(copy.second, parentOptions, selectedParents[1]);
  parentA.querySelector('select')?.addEventListener('change', (event) => {
    selectedParents[0] = (event.currentTarget as HTMLSelectElement).value;
  });
  parentB.querySelector('select')?.addEventListener('change', (event) => {
    selectedParents[1] = (event.currentTarget as HTMLSelectElement).value;
  });
  parentSelectRoot.append(parentA, parentB);

  plotsRoot.replaceChildren();
  PLOT_IDS.forEach((plotId, index) => {
    const plot = saved.garden.plots[plotId]!;
    const stage = plot.speciesId ? getWorldseedGrowthStage(plot, nowIso()) : 'empty';
    const species = plot.speciesId ? SPECIES.get(plot.speciesId) : null;
    const card = document.createElement('article');
    card.className = 'worldseed-plot-card';
    const heading = node('strong', 'worldseed-plot-title', copy.plot(index + 1));
    const detail = node('p', 'worldseed-plot-detail',
      species ? species.name + ' · ' + stage : copy.empty);
    card.append(heading, detail);
    if (!plot.speciesId) {
      const plant = node('button', 'button button-primary', copy.plant);
      plant.type = 'button';
      plant.disabled = !selectedSeed;
      plant.addEventListener('click', () => {
        try {
          saved.garden = plantWorldseed(saved.garden, plotId, selectedSeed, nowIso(), currentSeason);
          saveGarden(saved);
          status.textContent = copy.planted;
          render();
        } catch (error) { status.textContent = error instanceof Error ? error.message : copy.error; }
      });
      const hybrid = node('button', 'button button-quiet', copy.hybrid);
      hybrid.type = 'button';
      hybrid.disabled = harvestedParentIds.length < 2 || !selectedParents[0] || !selectedParents[1] || selectedParents[0] === selectedParents[1];
      hybrid.addEventListener('click', () => {
        try {
          saved.garden = crossbreedWorldseed(saved.garden, plotId, selectedParents[0], selectedParents[1], nowIso());
          saveGarden(saved);
          status.textContent = copy.planted;
          render();
        } catch (error) { status.textContent = error instanceof Error ? error.message : copy.error; }
      });
      card.append(plant, hybrid);
    } else {
      const water = node('button', 'button button-quiet', copy.water);
      water.type = 'button';
      water.addEventListener('click', () => {
        try {
          saved.garden = waterWorldseed(saved.garden, plotId, nowIso());
          saveGarden(saved);
          status.textContent = copy.watered;
          render();
        } catch (error) { status.textContent = error instanceof Error ? error.message : copy.error; }
      });
      card.append(water);
      if (stage === 'harvestable' && species) {
        const harvest = node('button', 'button button-primary', copy.harvest);
        harvest.type = 'button';
        harvest.addEventListener('click', () => {
          const harvestedAt = nowIso();
          const currentSave = readPlayerSave(window.localStorage);
          const result = harvestWorldseed(saved.garden, plotId, harvestedAt, saved.journal, currentSave.inventory);
          if (result.status === 'bag-full') {
            status.textContent = copy.bagFull;
            return;
          }
          if (result.status !== 'harvested') {
            status.textContent = copy.error;
            return;
          }
          const nextSaved: SavedWorldseedGarden = {
            schemaVersion: 1,
            garden: result.garden,
            journal: [...result.journal]
          };
          try {
            saveGarden(nextSaved, result.inventory);
            saved = nextSaved;
            status.textContent = copy.harvested(getInventoryItemCopy(species.harvestItemId, getSavedAppLanguage()).name);
            render();
          } catch (error) { status.textContent = error instanceof Error ? error.message : copy.error; }
        });
        card.append(harvest);
      }
    }
    plotsRoot.append(card);
  });

  journalRoot.replaceChildren(node('strong', 'worldseed-journal-title', copy.journal));
  if (!saved.journal.length) journalRoot.append(node('small', 'worldseed-journal-empty', copy.noHarvest));
  else {
    const summary = new Map<string, number>();
    for (const entry of saved.journal) summary.set(entry.speciesId, (summary.get(entry.speciesId) ?? 0) + entry.count);
    for (const [id, count] of summary) {
      const species = SPECIES.get(id);
      journalRoot.append(node('small', 'worldseed-journal-item', (species?.name ?? id) + ' ×' + count));
    }
  }
  status.textContent ||= copy.empty;
}
cloudSyncButton.addEventListener('click', async () => {
  if (cloudSyncBusy) return;
  if (!isOnlineAccountConfigured()) {
    status && (status.textContent = CLOUD_COPY[getSavedAppLanguage()].unavailable);
    return;
  }
  const language = getSavedAppLanguage();
  cloudSyncBusy = true;
  cloudSyncButton.disabled = true;
  const copy = CLOUD_COPY[language];
  if (status) status.textContent = copy.syncing;
  try {
    const result = await syncNexusWorldSystemAreasToCloud(
      getPlayerSaveCloudClient(),
      readPlayerSave(window.localStorage),
      ['garden']
    );
    if (status) status.textContent = copy.synced(result.version);
  } catch (error) {
    if (status) status.textContent = copy.failed + ' ' + (error instanceof Error ? error.message : 'Unknown error');
  } finally {
    cloudSyncBusy = false;
    cloudSyncButton.disabled = !isOnlineAccountConfigured();
  }
});

closeButton?.addEventListener('click', () => dialog?.close());
dialog?.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
window.addEventListener('astrix:world-clock', (event) => {
  const detail = (event as CustomEvent<{ worldTimeMs?: unknown }>).detail;
  if (!Number.isSafeInteger(detail?.worldTimeMs)) return;
  clock = { schemaVersion: 2, worldTimeMs: detail.worldTimeMs as number, realMsRemainder: 0, paused: false, serverSyncAt: null };
  if (dialog?.open) render();
});
window.addEventListener('astrix:worldseed-open', (event) => {
  const detail = (event as CustomEvent<{ worldTimeMs?: unknown }>).detail;
  if (Number.isSafeInteger(detail?.worldTimeMs)) {
    clock = { schemaVersion: 2, worldTimeMs: detail.worldTimeMs as number, realMsRemainder: 0, paused: false, serverSyncAt: null };
  }
  saved = loadGarden();
  if (dialog && !dialog.open) dialog.showModal();
  if (status) status.textContent = '';
  render();
});
window.addEventListener('astrix:play-state', (event) => {
  const detail = (event as CustomEvent<{ active?: unknown }>).detail;
  if (detail?.active === false) { if (dialog?.open) dialog.close(); }
});
window.addEventListener('astrix:play-language', () => { if (dialog?.open) render(); });
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change', () => {
  if (dialog?.open) render();
});
