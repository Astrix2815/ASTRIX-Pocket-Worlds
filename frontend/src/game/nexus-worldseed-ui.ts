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
  type WorldseedPlot,
  type WorldseedSpecies
} from './nexus-worldseed';
import {
  createDefaultWorldseedGardenSave,
  parseWorldseedGardenSave,
  serializeWorldseedGardenSave,
  WORLDSEED_WORLDSEED_JOURNAL_LIMIT,
  WORLDSEED_WORLDSEED_PLOT_IDS,
  type WorldseedGardenSave
} from './nexus-worldseed';
import { readPlayerSave, updatePlayerSave } from '../storage/player-save';
import { getSavedAppLanguage, type AppLanguage } from './language';

const COPY: Readonly<Record<AppLanguage, {
  title: string; season: string; seed: string; first: string; second: string;
  plant: string; water: string; harvest: string; hybrid: string; empty: string;
  planted: string; watered: string; harvested: string; journal: string;
  noHarvest: string; disclaimer: string; plot: (n: number) => string;
  stage: (value: string) => string; error: string;
}>> = {
  en: { title: 'Worldseed Garden', season: 'Current season', seed: 'Starter seed', first: 'First parent', second: 'Second parent', plant: 'Plant seed', water: 'Water', harvest: 'Harvest', hybrid: 'Create hybrid', empty: 'This plot is ready for a seed.', planted: 'Seed planted. The garden follows the shared town clock.', watered: 'Watering recorded.', harvested: 'Harvest recorded in your private garden journal.', journal: 'Garden journal', noHarvest: 'No harvests yet.', disclaimer: 'Garden progress is part of Player Save and can travel with Cloud Save Sync. Harvests remain journal-only and do not grant inventory or coins.', plot: (n) => 'Plot ' + n, stage: (value) => value, error: 'This garden action is not available right now.' },
  vi: { title: 'Vườn Worldseed', season: 'Mùa hiện tại', seed: 'Hạt giống', first: 'Bố mẹ thứ nhất', second: 'Bố mẹ thứ hai', plant: 'Gieo hạt', water: 'Tưới nước', harvest: 'Thu hoạch', hybrid: 'Tạo giống lai', empty: 'Luống đất sẵn sàng gieo hạt.', planted: 'Đã gieo hạt. Khu vườn dùng đồng hồ chung của thị trấn.', watered: 'Đã ghi nhận tưới nước.', harvested: 'Đã ghi nhận thu hoạch trong sổ vườn riêng.', journal: 'Sổ thu hoạch', noHarvest: 'Chưa có lần thu hoạch nào.', disclaimer: 'Tiến độ vườn nằm trong Player Save và có thể chuyển bằng Cloud Save Sync. Thu hoạch chỉ ghi vào sổ, không cộng vật phẩm hay xu.', plot: (n) => 'Luống ' + n, stage: (value) => value, error: 'Hiện chưa thể thực hiện thao tác vườn này.' },
  ja: { title: 'ワールドシードガーデン', season: '現在の季節', seed: '種', first: '親植物 1', second: '親植物 2', plant: '植える', water: '水やり', harvest: '収穫', hybrid: '交配する', empty: 'この区画には種を植えられます。', planted: '種を植えました。街の共通時計に合わせて成長します。', watered: '水やりを記録しました。', harvested: '収穫を個人の庭日誌に記録しました。', journal: '庭の日誌', noHarvest: '収穫はまだありません。', disclaimer: '庭の進行状況はPlayer Saveに含まれ、Cloud Save Syncで引き継げます。収穫は日誌のみで、所持品やコインは増えません。', plot: (n) => '区画 ' + n, stage: (value) => value, error: 'この庭の操作は現在利用できません。' },
  'zh-CN': { title: 'Worldseed 花园', season: '当前季节', seed: '种子', first: '第一亲本', second: '第二亲本', plant: '播种', water: '浇水', harvest: '收获', hybrid: '培育杂交种', empty: '这块地已经准备好播种。', planted: '已播种。花园遵循城镇共用时钟。', watered: '已记录浇水。', harvested: '收获已记录在你的私人花园日志中。', journal: '花园日志', noHarvest: '还没有收获记录。', disclaimer: '花园进度已纳入 Player Save，可通过 Cloud Save Sync 跨设备转移。收获仅记录日志，不会增加背包物品或金币。', plot: (n) => '地块 ' + n, stage: (value) => value, error: '当前无法执行此花园操作。' },
  hi: { title: 'वर्ल्डसीड गार्डन', season: 'वर्तमान मौसम', seed: 'बीज', first: 'पहला अभिभावक', second: 'दूसरा अभिभावक', plant: 'बीज लगाएँ', water: 'पानी दें', harvest: 'कटाई', hybrid: 'संकर बनाएँ', empty: 'यह क्यारी बीज लगाने के लिए तैयार है।', planted: 'बीज लगा दिया गया। बगीचा साझा नगर घड़ी का पालन करता है।', watered: 'पानी देने का रिकॉर्ड सहेजा गया।', harvested: 'कटाई निजी बगीचा डायरी में दर्ज हुई।', journal: 'बगीचा डायरी', noHarvest: 'अभी कोई कटाई नहीं हुई।', disclaimer: 'बगीचे की प्रगति Player Save में शामिल है और Cloud Save Sync से दूसरे डिवाइस पर जा सकती है। कटाई केवल डायरी में दर्ज होती है; आइटम या सिक्के नहीं मिलते।', plot: (n) => 'क्यारी ' + n, stage: (value) => value, error: 'यह बगीचा क्रिया अभी उपलब्ध नहीं है।' },
  ko: { title: '월드시드 정원', season: '현재 계절', seed: '씨앗', first: '첫 번째 부모', second: '두 번째 부모', plant: '심기', water: '물 주기', harvest: '수확', hybrid: '교배종 만들기', empty: '이 밭에는 씨앗을 심을 수 있어요.', planted: '씨앗을 심었어요. 정원은 마을 공용 시계를 따릅니다.', watered: '물 주기를 기록했어요.', harvested: '수확을 개인 정원 일지에 기록했어요.', journal: '정원 일지', noHarvest: '아직 수확 기록이 없어요.', disclaimer: '정원 진행도는 Player Save에 포함되며 Cloud Save Sync로 다른 기기에서도 사용할 수 있어요. 수확은 일지에만 기록되고 아이템이나 코인은 지급되지 않습니다.', plot: (n) => '밭 ' + n, stage: (value) => value, error: '지금은 이 정원 작업을 할 수 없어요.' }
};
const SPECIES = new Map(WORLDSEED_SPECIES.map((species) => [species.id, species]));
function freshGarden(): WorldseedGardenSave {
  return createDefaultWorldseedGardenSave();
}
function loadGarden(): WorldseedGardenSave {
  try { return readPlayerSave(window.localStorage).worldseedGarden; }
  catch { return freshGarden(); }
}
function saveGarden(state: WorldseedGardenSave): void {
  const validated = parseWorldseedGardenSave(serializeWorldseedGardenSave(state));
  updatePlayerSave(window.localStorage, { worldseedGarden: validated });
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
  const worldClock = clock ?? readPlayerSave(window.localStorage).worldClock;
  return new Date(worldClock.worldTimeMs).toISOString();
}
function season(): WorldClockSeason {
  return getWorldClockSeason(clock ?? readPlayerSave(window.localStorage).worldClock);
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
  WORLDSEED_PLOT_IDS.forEach((plotId, index) => {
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
          saved.journal = [...saved.journal, { speciesId: species.id, harvestedAt, count: 1 }].slice(-WORLDSEED_JOURNAL_LIMIT);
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
