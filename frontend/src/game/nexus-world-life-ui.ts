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
import { syncAndClaimNexusDailyReward } from './nexus-daily-reward-sync';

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
  rewardClaimed: string; rewardFailed: string;
  note: string;
}>> = {
  en: { title: 'Daily life progress', residents: 'Greet 3 different residents', stroll: 'Walk 10 steps around town', shops: 'Visit 2 different shops', discoveries: 'Collect 3 different finds', completed: 'Complete', progress: (a,b) => a + ' / ' + b, rewardClaimed: 'Server reward saved to your account:', rewardFailed: 'Progress saved, but the online reward could not be claimed:', note: 'Progress is stored in your Player Save for the town date. Use the existing cloud Player Save upload/download to carry it between devices. Completing a mission adds its material reward to your Pocket Inventory. Rewards need available bag space.' },
  vi: { title: 'Tiến độ đời sống hôm nay', residents: 'Chào hỏi 3 cư dân khác nhau', stroll: 'Đi bộ 10 bước quanh thị trấn', shops: 'Ghé thăm 2 cửa hàng khác nhau', discoveries: 'Thu thập 3 vật phẩm khác nhau', completed: 'Hoàn thành', progress: (a,b) => a + ' / ' + b, rewardClaimed: 'Đã lưu phần thưởng từ máy chủ vào tài khoản:', rewardFailed: 'Tiến độ đã lưu, nhưng chưa nhận được phần thưởng online:', note: 'Tiến độ được lưu trong Player Save theo ngày thị trấn. Dùng chức năng tải lên/tải xuống Player Save trên cloud hiện có để chuyển tiến độ giữa các thiết bị. Hoàn thành nhiệm vụ sẽ nhận nguyên liệu trong Túi đồ. Túi cần còn chỗ trống để nhận thưởng.' },
  ja: { title: '今日の生活の進み具合', residents: '別々の住民に3回あいさつ', stroll: '街を10歩歩く', shops: '別々のお店を2軒訪れる', discoveries: '異なる発見を3つ集める', completed: '完了', progress: (a,b) => a + ' / ' + b, rewardClaimed: 'サーバーの報酬をアカウントに保存しました:', rewardFailed: '進行状況は保存されましたが、オンライン報酬を受け取れませんでした:', note: '進行状況は街の日付ごとにPlayer Saveへ保存されます。既存のクラウドPlayer Saveのアップロード／ダウンロードで端末間に引き継げます。ミッションを完了すると素材がポケットバッグに追加されます。受け取りには空き容量が必要です。' },
  'zh-CN': { title: '今日生活进度', residents: '向 3 位不同居民问好', stroll: '在城镇步行 10 步', shops: '拜访 2 家不同商店', discoveries: '收集 3 种不同发现', completed: '已完成', progress: (a,b) => a + ' / ' + b, rewardClaimed: '服务器奖励已保存到账户：', rewardFailed: '进度已保存，但无法领取在线奖励：', note: '进度按城镇日期保存在 Player Save 中。使用现有的云端 Player Save 上传/下载功能即可在设备间转移进度。完成任务后，材料奖励会加入随身背包。背包需要有空位才能领取。' },
  hi: { title: 'आज की जीवन प्रगति', residents: '3 अलग-अलग निवासियों का अभिवादन करें', stroll: 'शहर में 10 कदम चलें', shops: '2 अलग-अलग दुकानों पर जाएँ', discoveries: '3 अलग-अलग चीज़ें इकट्ठा करें', completed: 'पूरा', progress: (a,b) => a + ' / ' + b, rewardClaimed: 'सर्वर का इनाम आपके खाते में सहेजा गया:', rewardFailed: 'प्रगति सहेजी गई, लेकिन ऑनलाइन इनाम नहीं मिल सका:', note: 'प्रगति नगर की तारीख के अनुसार आपके Player Save में सहेजी जाती है। डिवाइसों के बीच इसे ले जाने के लिए मौजूदा क्लाउड Player Save अपलोड/डाउनलोड का उपयोग करें। मिशन पूरा करने पर सामग्री का इनाम पॉकेट इन्वेंटरी में जुड़ता है। इनाम पाने के लिए बैग में जगह होनी चाहिए।' },
  ko: { title: '오늘의 생활 진행도', residents: '서로 다른 주민 3명에게 인사하기', stroll: '마을에서 10걸음 걷기', shops: '서로 다른 상점 2곳 방문하기', discoveries: '서로 다른 발견물 3개 모으기', completed: '완료', progress: (a,b) => a + ' / ' + b, rewardClaimed: '서버 보상이 계정에 저장되었습니다:', rewardFailed: '진행도는 저장했지만 온라인 보상을 받을 수 없습니다:', note: '진행도는 마을 날짜별로 Player Save에 저장됩니다. 기기 간에 진행도를 옮기려면 기존 클라우드 Player Save 업로드/다운로드 기능을 사용하세요. 미션을 완료하면 재료 보상이 주머니 가방에 추가됩니다. 보상을 받으려면 가방에 빈칸이 있어야 합니다.' }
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
let dailyRewardQueue: Promise<void> = Promise.resolve();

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
    state = next;
    try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* The v8 save is canonical. */ }
    render();
    for (const mission of newlyCompleted) {
      dailyRewardQueue = dailyRewardQueue.then(async () => {
        const result = await syncAndClaimNexusDailyReward('world-life', mission.id);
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
window.addEventListener('astrix:nexus-world-action', (event) => {
  const detail = (event as CustomEvent<{ activityId?: unknown; targetId?: unknown; actionId?: unknown }>).detail;
  if (!lobbyActive || detail?.activityId !== 'hidden-object-hunt' ||
      typeof detail.targetId !== 'string' || typeof detail.actionId !== 'string') return;
  record('hidden-object-hunt', detail.targetId, detail.actionId);
});
window.addEventListener('astrix:play-language', render);
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change', render);
