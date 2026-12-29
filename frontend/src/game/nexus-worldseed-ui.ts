import {
  getWorldClockSeason,
  type WorldClockSeason,
  type WorldClockState
} from '../core/world-clock';
import {
  WORLDSEED_SPECIES,
  WORLDSEED_HYBRIDS,
  createWorldseedGarden,
  crossbreedWorldseed,
  getWorldseedGrowthStage,
  plantWorldseed,
  waterWorldseed,
  type WorldseedGardenState,
  type WorldseedPlot,
  type WorldseedSpecies
} from './nexus-worldseed';
import { getSavedAppLanguage, type AppLanguage } from './language';
import { readPlayerSave, updatePlayerSave } from '../storage/player-save';

const STORAGE_KEY = 'astrix:nexus-worldseed-garden:v1';
const PLOT_IDS = Object.freeze([
  'worldseed-bed-01', 'worldseed-bed-02', 'worldseed-bed-03',
  'worldseed-bed-04', 'worldseed-bed-05', 'worldseed-bed-06'
]);
const JOURNAL_LIMIT = 128;
interface WorldseedJournalEntry { speciesId: string; harvestedAt: string; count: number; }
interface SavedWorldseedGarden {
  schemaVersion: 1;
  garden: WorldseedGardenState;
  journal: WorldseedJournalEntry[];
}
const COPY: Readonly<Record<AppLanguage, {
  title: string; season: string; seed: string; first: string; second: string;
  plant: string; water: string; harvest: string; hybrid: string; empty: string;
  planted: string; watered: string; harvested: string; journal: string;
  noHarvest: string; disclaimer: string; plot: (n: number) => string;
  stage: (value: string) => string; error: string;
}>> = {
  en: { title: 'Worldseed Garden', season: 'Current season', seed: 'Starter seed', first: 'First parent', second: 'Second parent', plant: 'Plant seed', water: 'Water', harvest: 'Harvest', hybrid: 'Create hybrid', empty: 'This plot is ready for a seed.', planted: 'Seed planted. The garden follows the shared town clock.', watered: 'Watering recorded.', harvested: 'Harvest recorded in your private garden journal.', journal: 'Garden journal', noHarvest: 'No harvests yet.', disclaimer: 'Garden progress and harvest records are saved in Player Save v8 and sync across devices through Cloud Save when signed in. They do not change Farm v1, Pocket Inventory, coins or AP.', plot: (n) => 'Plot ' + n, stage: (value) => value, error: 'This garden action is not available right now.' },
  vi: { title: 'Vườn Worldseed', season: 'Mùa hiện tại', seed: 'Hạt giống', first: 'Bố mẹ thứ nhất', second: 'Bố mẹ thứ hai', plant: 'Gieo hạt', water: 'Tưới nước', harvest: 'Thu hoạch', hybrid: 'Tạo giống lai', empty: 'Luống đất sẵn sàng gieo hạt.', planted: 'Đã gieo hạt. Khu vườn dùng đồng hồ chung của thị trấn.', watered: 'Đã ghi nhận tưới nước.', harvested: 'Đã ghi nhận thu hoạch trong sổ vườn riêng.', journal: 'Sổ thu hoạch', noHarvest: 'Chưa có lần thu hoạch nào.', disclaimer: 'Tiến độ vườn và sổ thu hoạch được lưu trong Player Save v8, đồng bộ giữa các thiết bị qua Cloud Save khi đăng nhập. Không thay đổi Farm v1, Túi đồ, xu hoặc AP.', plot: (n) => 'Luống ' + n, stage: (value) => value, error: 'Hiện chưa thể thực hiện thao tác vườn này.' },
  ja: { title: 'ワールドシードガーデン', season: '現在の季節', seed: '種', first: '親植物 1', second: '親植物 2', plant: '植える', water: '水やり', harvest: '収穫', hybrid: '交配する', empty: 'この区画には種を植えられます。', planted: '種を植えました。街の共通時計に合わせて成長します。', watered: '水やりを記録しました。', harvested: '収穫を個人の庭日誌に記録しました。', journal: '庭の日誌', noHarvest: '収穫はまだありません。', disclaimer: '庭の進行状況と収穫記録はPlayer Save v8に保存され、ログイン中はCloud Saveで端末間同期されます。Farm v1、所持品、コイン、APは変更しません。', plot: (n) => '区画 ' + n, stage: (value) => value, error: 'この庭の操作は現在利用できません。' },
  'zh-CN': { title: 'Worldseed 花园', season: '当前季节', seed: '种子', first: '第一亲本', second: '第二亲本', plant: '播种', water: '浇水', harvest: '收获', hybrid: '培育杂交种', empty: '这块地已经准备好播种。', planted: '已播种。花园遵循城镇共用时钟。', watered: '已记录浇水。', harvested: '收获已记录在你的私人花园日志中。', journal: '花园日志', noHarvest: '还没有收获记录。', disclaimer: '花园进度和收获记录保存在 Player Save v8 中，登录后可通过 Cloud Save 跨设备同步。不会更改 Farm v1、背包、金币或 AP。', plot: (n) => '地块 ' + n, stage: (value) => value, error: '当前无法执行此花园操作。' },
  hi: { title: 'वर्ल्डसीड गार्डन', season: 'वर्तमान मौसम', seed: 'बीज', first: 'पहला अभिभावक', second: 'दूसरा अभिभावक', plant: 'बीज लगाएँ', water: 'पानी दें', harvest: 'कटाई', hybrid: 'संकर बनाएँ', empty: 'यह क्यारी बीज लगाने के लिए तैयार है।', planted: 'बीज लगा दिया गया। बगीचा साझा नगर घड़ी का पालन करता है।', watered: 'पानी देने का रिकॉर्ड सहेजा गया।', harvested: 'कटाई निजी बगीचा डायरी में दर्ज हुई।', journal: 'बगीचा डायरी', noHarvest: 'अभी कोई कटाई नहीं हुई।', disclaimer: 'बगीचे की प्रगति और कटाई रिकॉर्ड Player Save v8 में सहेजे जाते हैं और साइन इन होने पर Cloud Save से डिवाइसों के बीच सिंक होते हैं। Farm v1, इन्वेंटरी, सिक्के या AP नहीं बदलते।', plot: (n) => 'क्यारी ' + n, stage: (value) => value, error: 'यह बगीचा क्रिया अभी उपलब्ध नहीं है।' },
  ko: { title: '월드시드 정원', season: '현재 계절', seed: '씨앗', first: '첫 번째 부모', second: '두 번째 부모', plant: '심기', water: '물 주기', harvest: '수확', hybrid: '교배종 만들기', empty: '이 밭에는 씨앗을 심을 수 있어요.', planted: '씨앗을 심었어요. 정원은 마을 공용 시계를 따릅니다.', watered: '물 주기를 기록했어요.', harvested: '수확을 개인 정원 일지에 기록했어요.', journal: '정원 일지', noHarvest: '아직 수확 기록이 없어요.', disclaimer: '정원 진행도와 수확 기록은 Player Save v8에 저장되며 로그인하면 Cloud Save로 기기 간 동기화됩니다. Farm v1, 인벤토리, 코인, AP는 변경하지 않습니다.', plot: (n) => '밭 ' + n, stage: (value) => value, error: '지금은 이 정원 작업을 할 수 없어요.' }
};
const SPECIES = new Map(WORLDSEED_SPECIES.map((species) => [species.id, species]));
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function freshGarden(): SavedWorldseedGarden {
  return { schemaVersion: 1, garden: createWorldseedGarden(PLOT_IDS), journal: [] };
}
function parseSaved(value: unknown): SavedWorldseedGarden | null {
  if (!isRecord(value) || value.schemaVersion !== 1 || !isRecord(value.garden) ||
      value.garden.schemaVersion !== 1 || !isRecord(value.garden.plots) ||
      !Array.isArray(value.garden.unlockedSpecies) || !Array.isArray(value.journal)) return null;
  const unlocked = value.garden.unlockedSpecies;
  if (unlocked.length > WORLDSEED_SPECIES.length ||
      unlocked.some((id) => typeof id !== 'string' || !SPECIES.has(id)) ||
      new Set(unlocked).size !== unlocked.length) return null;
  const plots: Record<string, WorldseedPlot> = {};
  for (const id of PLOT_IDS) {
    const raw = value.garden.plots[id];
    if (!isRecord(raw) || raw.id !== id ||
        !(raw.speciesId === null || (typeof raw.speciesId === 'string' && SPECIES.has(raw.speciesId))) ||
        !(raw.plantedAt === null || (typeof raw.plantedAt === 'string' && Number.isFinite(Date.parse(raw.plantedAt)))) ||
        !(raw.lastWateredAt === null || (typeof raw.lastWateredAt === 'string' && Number.isFinite(Date.parse(raw.lastWateredAt)))) ||
        !Number.isFinite(raw.growthMinutesAccrued) || Number(raw.growthMinutesAccrued) < 0 ||
        (raw.hybridParents !== undefined && (!Array.isArray(raw.hybridParents) || raw.hybridParents.length !== 2 ||
          raw.hybridParents.some((item) => typeof item !== 'string' || !SPECIES.has(item))))) return null;
    plots[id] = raw as unknown as WorldseedPlot;
  }
  if (Object.keys(value.garden.plots).length !== PLOT_IDS.length) return null;
  const journal: WorldseedJournalEntry[] = [];
  for (const raw of value.journal) {
    if (!isRecord(raw) || typeof raw.speciesId !== 'string' || !SPECIES.has(raw.speciesId) ||
        typeof raw.harvestedAt !== 'string' || !Number.isFinite(Date.parse(raw.harvestedAt)) ||
        !Number.isInteger(raw.count) || Number(raw.count) < 1 || Number(raw.count) > 10000) return null;
    journal.push(raw as unknown as WorldseedJournalEntry);
  }
  if (journal.length > JOURNAL_LIMIT) return null;
  return {
    schemaVersion: 1,
    garden: { schemaVersion: 1, plots, unlockedSpecies: [...unlocked] as string[] },
    journal
  };
}
function loadGarden(): SavedWorldseedGarden {
  const save = readPlayerSave(window.localStorage);
  const canonical: SavedWorldseedGarden = {
    schemaVersion: 1,
    garden: save.worldSystems.worldseedGarden,
    journal: [...save.worldSystems.worldseedJournal]
  };
  const hasUnifiedProgress = canonical.journal.length > 0 ||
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
function saveGarden(state: SavedWorldseedGarden): void {
  const raw = JSON.stringify(state);
  if (new TextEncoder().encode(raw).byteLength > 32_768) throw new RangeError('Garden state is too large.');
  const save = readPlayerSave(window.localStorage);
  updatePlayerSave(window.localStorage, {
    worldSystems: {
      ...save.worldSystems,
      worldseedGarden: state.garden,
      worldseedJournal: state.journal
    }
  });
  try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* The v8 save already holds the garden. */ }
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
  const copy = COPY[getSavedAppLanguage()];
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
          saved.journal = [...saved.journal, { speciesId: species.id, harvestedAt, count: 1 }].slice(-JOURNAL_LIMIT);
          saved.garden = {
            ...saved.garden,
            plots: {
              ...saved.garden.plots,
              [plotId]: { ...plot, speciesId: null, plantedAt: null, lastWateredAt: null, growthMinutesAccrued: 0, hybridParents: undefined }
            }
          };
          try {
            saveGarden(saved);
            status.textContent = copy.harvested;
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
closeButton?.addEventListener('click', () => dialog?.close());
dialog?.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
window.addEventListener('astrix:world-clock', (event) => {
  const detail = (event as CustomEvent<{ worldTimeMs?: unknown }>).detail;
  if (!Number.isSafeInteger(detail?.worldTimeMs)) return;
  clock = { schemaVersion: 1, worldTimeMs: detail.worldTimeMs as number, realMsRemainder: 0, paused: false };
  if (dialog?.open) render();
});
window.addEventListener('astrix:worldseed-open', (event) => {
  const detail = (event as CustomEvent<{ worldTimeMs?: unknown }>).detail;
  if (Number.isSafeInteger(detail?.worldTimeMs)) {
    clock = { schemaVersion: 1, worldTimeMs: detail.worldTimeMs as number, realMsRemainder: 0, paused: false };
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
