import { getWorldClockTownDate, type WorldClockState } from '../core/world-clock';
import {
  createNexusActivityProgress,
  isValidNexusActivityProgress,
  recordNexusActivityAction,
  type NexusActivityMissionDefinition,
  type NexusActivityProgressState
} from './nexus-activity-progress';
import { getSavedAppLanguage, type AppLanguage } from './language';
import { readPlayerSave, updatePlayerSave } from '../storage/player-save';
import { grantCompletedWorldLifeRewards } from './nexus-world-life-rewards';
import { isOnlineAccountConfigured } from './auth-client';
import { enqueueNexusDailyActivityAction, enqueueNexusDailyRewardClaim } from './nexus-daily-reward-sync';

const STORAGE_KEY = 'astrix:nexus-world-activity-progress:v1';
const MISSIONS: readonly NexusActivityMissionDefinition[] = Object.freeze([
  { id: 'daily-residents', activityId: 'greet-resident', goal: 3, distinctTargets: true },
  { id: 'daily-stroll', activityId: 'stroll-together', goal: 10 },
  { id: 'daily-shops', activityId: 'browse-shops', goal: 2, distinctTargets: true },
  { id: 'daily-discoveries', activityId: 'hidden-object-hunt', goal: 3, distinctTargets: true }
]);
const COPY: Readonly<Record<AppLanguage, {
  title: string; residents: string; stroll: string; shops: string; discoveries: string;
  completed: string; progress: (current: number, goal: number) => string;
  rewardClaimed: string; rewardFailed: string; retryReward: string;
  note: string;
}>> = {
  en: { title: 'Daily life progress', residents: 'Greet 3 different residents', stroll: 'Walk 10 steps around town', shops: 'Visit 2 different shops', discoveries: 'Collect 3 different finds', completed: 'Complete', progress: (a,b) => a + ' / ' + b, rewardClaimed: 'Server reward saved to your account:', rewardFailed: 'Progress saved, but the online reward could not be claimed:', retryReward: 'Retry reward sync', note: 'Progress is stored in Player Save v8 for the town date. Offline play grants local materials; signed-in accounts sync completed missions and receive fixed rewards from the server. Pocket Inventory needs free space.' },
  vi: { title: 'Tiến độ đời sống hôm nay', residents: 'Chào hỏi 3 cư dân khác nhau', stroll: 'Đi bộ 10 bước quanh thị trấn', shops: 'Ghé thăm 2 cửa hàng khác nhau', discoveries: 'Thu thập 3 vật phẩm khác nhau', completed: 'Hoàn thành', progress: (a,b) => a + ' / ' + b, rewardClaimed: 'Đã lưu phần thưởng từ máy chủ vào tài khoản:', rewardFailed: 'Tiến độ đã lưu, nhưng chưa nhận được phần thưởng online:', retryReward: 'Thử đồng bộ thưởng lại', note: 'Tiến độ được lưu trong Player Save v8 theo ngày thị trấn. Khi offline, nguyên liệu được cộng cục bộ; tài khoản đã đăng nhập sẽ đồng bộ nhiệm vụ hoàn thành và nhận thưởng cố định từ máy chủ. Túi đồ cần còn chỗ trống.' },
  ja: { title: '今日の生活の進み具合', residents: '別々の住民に3回あいさつ', stroll: '街を10歩歩く', shops: '別々のお店を2軒訪れる', discoveries: '異なる発見を3つ集める', completed: '完了', progress: (a,b) => a + ' / ' + b, rewardClaimed: 'サーバーの報酬をアカウントに保存しました:', rewardFailed: '進行状況は保存されましたが、オンライン報酬を受け取れませんでした:', retryReward: '報酬を再同期', note: '進行状況は街の日付ごとにPlayer Save v8へ保存されます。オフラインでは素材をローカルで受け取り、サインイン中は完了ミッションを同期してサーバーから固定報酬を受け取ります。バッグに空き容量が必要です。' },
  'zh-CN': { title: '今日生活进度', residents: '向 3 位不同居民问好', stroll: '在城镇步行 10 步', shops: '拜访 2 家不同商店', discoveries: '收集 3 种不同发现', completed: '已完成', progress: (a,b) => a + ' / ' + b, rewardClaimed: '服务器奖励已保存到账户：', rewardFailed: '进度已保存，但无法领取在线奖励：', retryReward: '重试奖励同步', note: '进度按城镇日期保存在 Player Save v8 中。离线游戏会在本地发放材料；已登录账户会同步已完成任务，并从服务器领取固定奖励。随身背包需要有空位。' },
  hi: { title: 'आज की जीवन प्रगति', residents: '3 अलग-अलग निवासियों का अभिवादन करें', stroll: 'शहर में 10 कदम चलें', shops: '2 अलग-अलग दुकानों पर जाएँ', discoveries: '3 अलग-अलग चीज़ें इकट्ठा करें', completed: 'पूरा', progress: (a,b) => a + ' / ' + b, rewardClaimed: 'सर्वर का इनाम आपके खाते में सहेजा गया:', rewardFailed: 'प्रगति सहेजी गई, लेकिन ऑनलाइन इनाम नहीं मिल सका:', retryReward: 'इनाम फिर से सिंक करें', note: 'प्रगति नगर की तारीख के अनुसार Player Save v8 में सहेजी जाती है। ऑफ़लाइन खेल में सामग्री स्थानीय रूप से मिलती है; साइन-इन खाते पूरी हुई गतिविधियाँ सिंक करके सर्वर से तय इनाम लेते हैं। पॉकेट इन्वेंटरी में खाली जगह ज़रूरी है।' },
  ko: { title: '오늘의 생활 진행도', residents: '서로 다른 주민 3명에게 인사하기', stroll: '마을에서 10걸음 걷기', shops: '서로 다른 상점 2곳 방문하기', discoveries: '서로 다른 발견물 3개 모으기', completed: '완료', progress: (a,b) => a + ' / ' + b, rewardClaimed: '서버 보상이 계정에 저장되었습니다:', rewardFailed: '진행도는 저장했지만 온라인 보상을 받을 수 없습니다:', retryReward: '보상 동기화 재시도', note: '진행도는 마을 날짜별로 Player Save v8에 저장됩니다. 오프라인에서는 재료가 로컬로 지급되고, 로그인 계정은 완료 미션을 동기화해 서버에서 고정 보상을 받습니다. 가방에 빈 공간이 필요합니다.' }
};
function readState(date: string): NexusActivityProgressState {
  const save = readPlayerSave(window.localStorage);
  const current = save.worldSystems.worldLifeProgress;
  if (current && current.townDate === date && isValidNexusActivityProgress(current) &&
      current.missions.length === MISSIONS.length &&
      current.missions.every((entry, index) => entry.id === MISSIONS[index]?.id &&
        entry.activityId === MISSIONS[index]?.activityId && entry.goal === MISSIONS[index]?.goal)) {
    return current;
  }
  // Import a valid legacy local ledger once; the unified v8 save becomes canonical.
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidNexusActivityProgress(parsed) && parsed.townDate === date &&
          parsed.missions.length === MISSIONS.length &&
          parsed.missions.every((entry, index) => entry.id === MISSIONS[index]?.id &&
            entry.activityId === MISSIONS[index]?.activityId && entry.goal === MISSIONS[index]?.goal)) {
        updatePlayerSave(window.localStorage, {
          worldSystems: { ...save.worldSystems, worldLifeProgress: parsed }
        });
        window.localStorage.removeItem(STORAGE_KEY);
        return parsed;
      }
    }
  } catch { /* Ignore malformed legacy bytes; the v8 save remains authoritative. */ }
  return createNexusActivityProgress(date, MISSIONS);
}
function textNode(tag: keyof HTMLElementTagNameMap, className: string, text: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}
const root = document.querySelector<HTMLElement>('#play-daily-board-progress');
let lobbyActive = false;
let worldClock: WorldClockState | null = null;
let state: NexusActivityProgressState | null = null;
let lastPosition: { x: number; y: number } | null = null;
let movementSequence = 0;
let rewardStatus = '';

function currentDate(): string | null {
  return worldClock ? getWorldClockTownDate(worldClock) : null;
}
function ensureState(): NexusActivityProgressState | null {
  const date = currentDate();
  if (!date) return null;
  if (!state || state.townDate !== date) state = readState(date);
  return state;
}
function render(): void {
  if (!root || !lobbyActive) return;
  const progress = ensureState();
  if (!progress) return;
  const copy = COPY[getSavedAppLanguage()];
  root.replaceChildren();
  root.append(textNode('strong', 'play-life-progress-title', copy.title));
  const labels = [copy.residents, copy.stroll, copy.shops, copy.discoveries];
  const fragment = document.createDocumentFragment();
  progress.missions.forEach((mission, index) => {
    const row = document.createElement('div');
    row.className = 'play-life-progress-row';
    const label = textNode('span', 'play-life-progress-label', labels[index] ?? mission.id);
    const value = textNode('small', 'play-life-progress-value',
      mission.completed ? copy.completed : copy.progress(mission.progress, mission.goal));
    const meter = document.createElement('progress');
    meter.max = mission.goal;
    meter.value = mission.progress;
    meter.setAttribute('aria-label', labels[index] ?? mission.id);
    row.append(label, value, meter);
    if (mission.completed && isOnlineAccountConfigured()) {
      const retry = document.createElement('button');
      retry.className = 'button button-quiet play-life-progress-retry';
      retry.textContent = copy.retryReward;
      retry.type = 'button';
      retry.addEventListener('click',()=> {
        retry.disabled = true;
        void enqueueNexusDailyRewardClaim('world-life',mission.id).then((result) => {
          rewardStatus = copy.rewardClaimed + ' ' + result.reward.amount + ' ' + result.reward.itemId + '.';
          render();
        }).catch((error) => {
          rewardStatus = copy.rewardFailed + ' ' + (error instanceof Error ? error.message : 'Sync your account save and try again.');
          render();
        }).finally(()=>{ retry.disabled = false; });
      });
      row.append(retry);
    }
    fragment.append(row);
  });
  root.append(fragment, textNode('small', 'play-life-progress-note', rewardStatus || copy.note));
}
function record(activityId: NexusActivityMissionDefinition['activityId'], targetId: string | undefined, actionId: string): void {
  const current = ensureState();
  const date = currentDate();
  if (!current || !date) return;
  try {
    const next = recordNexusActivityAction(current, { actionId, townDate: date, activityId, ...(targetId ? { targetId } : {}) });
    if (next === current) return;
    const save = readPlayerSave(window.localStorage);
    if (!isOnlineAccountConfigured()) {
      const rewardResult = grantCompletedWorldLifeRewards(save.inventory, current.missions, next.missions);
      updatePlayerSave(window.localStorage, {
        inventory: rewardResult.inventory,
        worldSystems: { ...save.worldSystems, worldLifeProgress: next }
      });
      state = next;
      try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* A successful v8 write already contains the ledger. */ }
      render();
      return;
    }

    // Online inventory is server-owned; only the progress ledger is written
    // locally. Neon validates and grants each completed mission exactly once.
    updatePlayerSave(window.localStorage, {
      worldSystems: { ...save.worldSystems, worldLifeProgress: next }
    });
    const newlyCompleted = next.missions.filter((mission) =>
      mission.completed && !current.missions.some((old) => old.id === mission.id && old.completed)
    );
    // Discovery actions already committed their protected marker inside Neon
    // with the city-gather transaction. Never replay a browser-supplied event
    // through the generic daily-action endpoint.
    if (activityId !== 'hidden-object-hunt') {
      void enqueueNexusDailyActivityAction('world-life', activityId, actionId, date, targetId).catch((error) => {
        const copy = COPY[getSavedAppLanguage()];
        rewardStatus = copy.rewardFailed + ' ' + (error instanceof Error ? error.message : 'Sync your account save and retry.');
        render();
      });
    }
    state = next;
    try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* The v8 save is canonical. */ }
    render();
    for (const mission of newlyCompleted) {
      void enqueueNexusDailyRewardClaim('world-life', mission.id).then((result) => {
        const copy = COPY[getSavedAppLanguage()];
        rewardStatus = copy.rewardClaimed + ' ' + result.reward.amount + ' ' + result.reward.itemId + '.';
        render();
      }).catch((error) => {
        const copy = COPY[getSavedAppLanguage()];
        rewardStatus = copy.rewardFailed + ' ' + (error instanceof Error ? error.message : 'Sync your account save and retry.');
        render();
      });
    }
  } catch { /* Invalid event payloads never corrupt progress. */ }
}
window.addEventListener('astrix:play-lobby-state', (event) => {
  const detail = (event as CustomEvent<{ active?: unknown }>).detail;
  lobbyActive = detail?.active === true;
  if (!lobbyActive) { lastPosition = null; if (root) root.hidden = true; return; }
  if (root) root.hidden = false;
  render();
});
window.addEventListener('astrix:play-state', (event) => {
  const detail = (event as CustomEvent<{ active?: unknown }>).detail;
  if (detail?.active === false) { lobbyActive = false; lastPosition = null; if (root) root.hidden = true; }
});
window.addEventListener('astrix:world-clock', (event) => {
  const detail = (event as CustomEvent<{ worldTimeMs?: unknown }>).detail;
  if (!Number.isSafeInteger(detail?.worldTimeMs)) return;
  const nextClock: WorldClockState = { schemaVersion: 2, worldTimeMs: detail.worldTimeMs as number, realMsRemainder: 0, paused: false, serverSyncAt: null };
  if (currentDate() !== getWorldClockTownDate(nextClock)) state = null;
  worldClock = nextClock;
  render();
});
window.addEventListener('astrix:play-position', (event) => {
  const detail = (event as CustomEvent<{ x?: unknown; y?: unknown }>).detail;
  if (!Number.isInteger(detail?.x) || !Number.isInteger(detail?.y)) return;
  const next = { x: detail.x as number, y: detail.y as number };
  if (lobbyActive && lastPosition) {
    const distance = Math.abs(next.x - lastPosition.x) + Math.abs(next.y - lastPosition.y);
    if (distance === 1) {
      movementSequence += 1;
      record('stroll-together', undefined, 'step:' + (currentDate() ?? '') + ':' + Date.now() + ':' + movementSequence);
    }
  }
  lastPosition = next;
});
window.addEventListener('astrix:play-interaction', (event) => {
  const detail = (event as CustomEvent<{ speaker?: unknown; friendId?: unknown; id?: unknown; type?: unknown }>).detail;
  if (!lobbyActive || typeof detail?.speaker !== 'string') return;
  const residentId = typeof detail.friendId === 'string' ? detail.friendId
    : typeof detail.id === 'string' ? detail.id
      : typeof detail.type === 'string' ? detail.type : detail.speaker;
  if (!/^[a-z0-9_-]{2,64}$/i.test(residentId)) return;
  const date = currentDate() ?? '';
  record('greet-resident', residentId, 'greet:' + date + ':' + residentId);
});
window.addEventListener('astrix:daily-activity-action', (event) => {
  const detail = (event as CustomEvent<{ activityIds?: unknown; targetId?: unknown; actionId?: unknown }>).detail;
  if (!lobbyActive || !Array.isArray(detail?.activityIds) ||
      !detail.activityIds.includes('browse-shops') ||
      typeof detail.targetId !== 'string' || typeof detail.actionId !== 'string') return;
  record('browse-shops', detail.targetId, detail.actionId);
});
window.addEventListener('astrix:city-economy-open', (event) => {
  const detail = (event as CustomEvent<{ buildingId?: unknown }>).detail;
  if (!lobbyActive || typeof detail?.buildingId !== 'string') return;
  const date = currentDate() ?? '';
  record('browse-shops', detail.buildingId, 'shop:' + date + ':' + detail.buildingId);
});
window.addEventListener('astrix:city-economy-result', (event) => {
  const detail = (event as CustomEvent<{
    ok?: unknown; buildingId?: unknown; interactionId?: unknown
  }>).detail;
  if (!lobbyActive || detail?.ok !== true ||
      typeof detail.buildingId !== 'string' || typeof detail.interactionId !== 'string') return;
  const date = currentDate() ?? '';
  const targetId = detail.buildingId + ':' + detail.interactionId;
  record('hidden-object-hunt', targetId, 'verified-gather:' + date + ':' + targetId);
});
window.addEventListener('astrix:play-language', render);
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change', render);
