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
  note: string;
  socialReward: string; socialRewardProgress: (count: number) => string;
  socialRewardClaim: string; socialRewardClaimed: string;
}>> = {
  en: { title: 'Daily life progress', residents: 'Greet 3 different residents', stroll: 'Walk 10 steps around town', shops: 'Visit 2 different shops', discoveries: 'Collect 3 different finds', completed: 'Complete', progress: (a,b) => a + ' / ' + b, note: 'Life progress is saved by town date. Only the verified online social mission grants 2 Star Seeds; other activities do not grant rewards yet.', socialReward: 'Social kindness · 3 residents', socialRewardProgress: (n) => n + ' / 3 different residents', socialRewardClaim: 'Claim 2 Star Seeds', socialRewardClaimed: 'Claimed today' },
  vi: { title: 'Tiến độ đời sống hôm nay', residents: 'Chào hỏi 3 cư dân khác nhau', stroll: 'Đi bộ 10 bước quanh thị trấn', shops: 'Ghé thăm 2 cửa hàng khác nhau', discoveries: 'Thu thập 3 vật phẩm khác nhau', completed: 'Hoàn thành', progress: (a,b) => a + ' / ' + b, note: 'Tiến độ đời sống lưu theo ngày. Chỉ nhiệm vụ xã hội được xác thực online mới thưởng 2 Star Seeds; các hoạt động khác chưa có thưởng.', socialReward: 'Lòng tốt · 3 cư dân', socialRewardProgress: (n) => n + ' / 3 cư dân khác nhau', socialRewardClaim: 'Nhận 2 Star Seeds', socialRewardClaimed: 'Đã nhận hôm nay' },
  ja: { title: '今日の生活の進み具合', residents: '別々の住民に3回あいさつ', stroll: '街を10歩歩く', shops: '別々のお店を2軒訪れる', discoveries: '異なる発見を3つ集める', completed: '完了', progress: (a,b) => a + ' / ' + b, note: '生活の進行状況は街の日付ごとに保存されます。オンラインで確認された交流ミッションのみStar Seedsを2個獲得できます。', socialReward: '親切 · 住民3人', socialRewardProgress: (n) => n + ' / 3人の異なる住民', socialRewardClaim: 'Star Seedsを2個受け取る', socialRewardClaimed: '本日受取済み' },
  'zh-CN': { title: '今日生活进度', residents: '向 3 位不同居民问好', stroll: '在城镇步行 10 步', shops: '拜访 2 家不同商店', discoveries: '收集 3 种不同发现', completed: '已完成', progress: (a,b) => a + ' / ' + b, note: '生活进度按城镇日期保存。只有经过在线验证的社交任务会奖励 2 个 Star Seeds；其他活动暂不发放奖励。', socialReward: '友善行动 · 3 位居民', socialRewardProgress: (n) => n + ' / 3 位不同居民', socialRewardClaim: '领取 2 个 Star Seeds', socialRewardClaimed: '今日已领取' },
  hi: { title: 'आज की जीवन प्रगति', residents: '3 अलग-अलग निवासियों का अभिवादन करें', stroll: 'शहर में 10 कदम चलें', shops: '2 अलग-अलग दुकानों पर जाएँ', discoveries: '3 अलग-अलग चीज़ें इकट्ठा करें', completed: 'पूरा', progress: (a,b) => a + ' / ' + b, note: 'जीवन प्रगति नगर की तारीख के अनुसार सहेजी जाती है। केवल ऑनलाइन सत्यापित सामाजिक मिशन से 2 Star Seeds मिलते हैं।', socialReward: 'दयालुता · 3 निवासी', socialRewardProgress: (n) => n + ' / 3 अलग निवासी', socialRewardClaim: '2 Star Seeds प्राप्त करें', socialRewardClaimed: 'आज प्राप्त किया' },
  ko: { title: '오늘의 생활 진행도', residents: '서로 다른 주민 3명에게 인사하기', stroll: '마을에서 10걸음 걷기', shops: '서로 다른 상점 2곳 방문하기', discoveries: '서로 다른 발견물 3개 모으기', completed: '완료', progress: (a,b) => a + ' / ' + b, note: '생활 진행도는 마을 날짜별로 저장됩니다. 온라인에서 확인된 소셜 임무만 Star Seeds 2개를 보상합니다.', socialReward: '친절 · 주민 3명', socialRewardProgress: (n) => n + ' / 서로 다른 주민 3명', socialRewardClaim: 'Star Seeds 2개 받기', socialRewardClaimed: '오늘 수령 완료' }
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
  root.append(fragment, textNode('small', 'play-life-progress-note', copy.note));
  const save = readPlayerSave(window.localStorage);
  const daily = save.friendAdventure.dailyInteractions;
  const residents = daily.townDate === progress.townDate
    ? new Set([...Object.keys(daily.repliesUsed), ...daily.giftedFriendIds]).size
    : 0;
  const claimId = 'quest-daily-social-' + progress.townDate;
  const claimed = save.friendAdventure.completedQuestIds.includes(claimId);
  const rewardRow = document.createElement('div');
  rewardRow.className = 'play-life-social-reward';
  rewardRow.append(textNode('span', 'play-life-progress-label', copy.socialReward));
  rewardRow.append(textNode('small', 'play-life-progress-value', claimed ? copy.socialRewardClaimed : copy.socialRewardProgress(residents)));
  const claim = document.createElement('button');
  claim.type = 'button';
  claim.className = 'play-life-social-claim';
  claim.textContent = claimed ? copy.socialRewardClaimed : copy.socialRewardClaim;
  claim.disabled = claimed || residents < 3;
  claim.addEventListener('click', () => window.dispatchEvent(new CustomEvent('astrix:claim-daily-social-reward')));
  rewardRow.append(claim);
  root.append(rewardRow);
}
function record(activityId: NexusActivityMissionDefinition['activityId'], targetId: string | undefined, actionId: string): void {
  const current = ensureState();
  const date = currentDate();
  if (!current || !date) return;
  try {
    const next = recordNexusActivityAction(current, { actionId, townDate: date, activityId, ...(targetId ? { targetId } : {}) });
    if (next === current) return;
    state = next;
    const save = readPlayerSave(window.localStorage);
    updatePlayerSave(window.localStorage, {
      worldSystems: { ...save.worldSystems, worldLifeProgress: next }
    });
    try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* A successful v8 write already contains the ledger. */ }
    render();
  } catch { /* Invalid event payloads never corrupt progress. */ }
}
window.addEventListener('astrix:daily-social-reward-updated', () => render());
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
