import {
  getWorldClockTownDate,
  type WorldClockState
} from '../core/world-clock';
import { getNexusCityDailyActivityBoard, getNexusDailyActivityWaypoint, type NexusDailyActivity, type NexusDailyActivityId } from './nexus-city-daily-board';
import { NEXUS_CITY_DISTRICTS } from './nexus-city-life';
import { createNexusActivityProgress, recordNexusActivityAction, type NexusActivityProgressState } from './nexus-activity-progress';
import { readPlayerSave, updatePlayerSave } from '../storage/player-save';
import { getSavedAppLanguage, type AppLanguage } from './language';
import { grantCompletedNexusMissionRewards, NEXUS_DAILY_ACTIVITY_REWARDS } from './nexus-world-life-rewards';
import { isOnlineAccountConfigured } from './auth-client';
import { enqueueNexusDailyActivityAction, enqueueNexusDailyRewardClaim } from './nexus-daily-reward-sync';


interface DailyBoardUiCopy {
  toggle: string;
  social: string;
  explore: string;
  cozy: string;
  event: string;
  visit: string;
  goal: (value: number) => string;
  progress: (value: number, goal: number, completed: boolean) => string;
  rewardClaimed: string;
  rewardFailed: string;
  retryReward: string;
  note: string;
}

const UI_COPY: Readonly<Record<AppLanguage, DailyBoardUiCopy>> = {
  en: {
    toggle: '📋 Daily ideas',
    social: 'Social',
    explore: 'Explore',
    cozy: 'Lifestyle',
    event: 'Town event',
    visit: 'Go there',
    goal: (value) => 'Try it · ' + value,
    progress: (value, goal, completed) => completed ? 'Completed · ' + value + '/' + goal : 'Progress · ' + value + '/' + goal,
    rewardClaimed: 'Server reward saved to your account:',
    rewardFailed: 'Progress saved, but the online reward could not be claimed:',
    retryReward: 'Retry reward sync',
    note: 'Progress is stored in Player Save v8. Offline play grants local materials; signed-in accounts sync completed rotating missions and receive fixed rewards from the server. Pocket Inventory needs free space.'
  },
  vi: {
    toggle: '📋 Hoạt động hôm nay',
    social: 'Bạn bè',
    explore: 'Khám phá',
    cozy: 'Thư giãn',
    event: 'Sự kiện',
    visit: 'Đi tới',
    goal: (value) => 'Thử nhé · ' + value,
    progress: (value, goal, completed) => completed ? 'Đã hoàn thành · ' + value + '/' + goal : 'Tiến độ · ' + value + '/' + goal,
    rewardClaimed: 'Đã lưu phần thưởng từ máy chủ vào tài khoản:',
    rewardFailed: 'Tiến độ đã lưu, nhưng chưa nhận được phần thưởng online:',
    retryReward: 'Thử đồng bộ thưởng lại',
    note: 'Tiến độ được lưu trong Player Save v8. Khi chơi offline, nguyên liệu được cộng cục bộ; tài khoản đã đăng nhập sẽ đồng bộ nhiệm vụ hoàn thành và nhận thưởng cố định từ máy chủ. Túi đồ cần còn chỗ trống.'
  },
  ja: {
    toggle: '📋 今日のアイデア',
    social: '交流',
    explore: '探索',
    cozy: 'のんびり',
    event: '街のイベント',
    visit: '現地へ行く',
    goal: (value) => '目標 · ' + value,
    progress: (value, goal, completed) => completed ? '達成 · ' + value + '/' + goal : '進行 · ' + value + '/' + goal,
    rewardClaimed: 'サーバーの報酬をアカウントに保存しました:',
    rewardFailed: '進行状況は保存されましたが、オンライン報酬を受け取れませんでした:',
    retryReward: '報酬を再同期',
    note: '進行状況はPlayer Save v8に保存されます。オフラインでは素材をローカルで受け取り、サインイン中は完了した日替わりミッションを同期してサーバーから固定報酬を受け取ります。バッグに空き容量が必要です。'
  },
  'zh-CN': {
    toggle: '📋 今日活动',
    social: '社交',
    explore: '探索',
    cozy: '休闲',
    event: '城镇活动',
    visit: '前往',
    goal: (value) => '目标 · ' + value,
    progress: (value, goal, completed) => completed ? '已完成 · ' + value + '/' + goal : '进度 · ' + value + '/' + goal,
    rewardClaimed: '服务器奖励已保存到账户：',
    rewardFailed: '进度已保存，但无法领取在线奖励：',
    retryReward: '重试奖励同步',
    note: '进度保存在 Player Save v8 中。离线游戏会在本地发放材料；已登录账户会同步已完成的轮换任务，并从服务器领取固定奖励。随身背包需要有空位。'
  },
  hi: {
    toggle: '📋 आज के सुझाव',
    social: 'दोस्ती',
    explore: 'खोज',
    cozy: 'आराम',
    event: 'शहर का आयोजन',
    visit: 'वहाँ जाएँ',
    goal: (value) => 'लक्ष्य · ' + value,
    progress: (value, goal, completed) => completed ? 'पूरा · ' + value + '/' + goal : 'प्रगति · ' + value + '/' + goal,
    rewardClaimed: 'सर्वर का इनाम आपके खाते में सहेजा गया:',
    rewardFailed: 'प्रगति सहेजी गई, लेकिन ऑनलाइन इनाम नहीं मिल सका:',
    retryReward: 'इनाम फिर से सिंक करें',
    note: 'प्रगति Player Save v8 में सहेजी जाती है। ऑफ़लाइन खेल में सामग्री स्थानीय रूप से मिलती है; साइन-इन खाते पूरी हुई दैनिक गतिविधियाँ सिंक करके सर्वर से तय इनाम लेते हैं। पॉकेट इन्वेंटरी में खाली जगह ज़रूरी है।'
  },
  ko: {
    toggle: '📋 오늘의 활동',
    social: '친구',
    explore: '탐험',
    cozy: '휴식',
    event: '마을 행사',
    visit: '장소로 이동',
    goal: (value) => '목표 · ' + value,
    progress: (value, goal, completed) => completed ? '완료 · ' + value + '/' + goal : '진행 · ' + value + '/' + goal,
    rewardClaimed: '서버 보상이 계정에 저장되었습니다:',
    rewardFailed: '진행도는 저장했지만 온라인 보상을 받을 수 없습니다: ',
    retryReward: '보상 동기화 재시도',
    note: '진행도는 Player Save v8에 저장됩니다. 오프라인에서는 재료가 로컬로 지급되고, 로그인 계정은 완료한 순환 미션을 동기화해 서버에서 고정 보상을 받습니다. 가방에 빈 공간이 필요합니다.'
  }
};

function categoryLabel(activity: NexusDailyActivity, copy: DailyBoardUiCopy): string {
  return activity.category === 'event'
    ? copy.event
    : activity.category === 'social'
      ? copy.social
      : activity.category === 'explore'
        ? copy.explore
        : copy.cozy;
}

function createTextElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

const root = document.querySelector<HTMLElement>('#play-daily-board-widget');
const toggle = document.querySelector<HTMLButtonElement>('#play-daily-board-toggle');
const toggleLabel = document.querySelector<HTMLElement>('#play-daily-board-toggle-label');
const panel = document.querySelector<HTMLElement>('#play-daily-board-panel');
const title = document.querySelector<HTMLElement>('#play-daily-board-title');
const date = document.querySelector<HTMLElement>('#play-daily-board-date');
const subtitle = document.querySelector<HTMLElement>('#play-daily-board-subtitle');
const activities = document.querySelector<HTMLElement>('#play-daily-board-activities');
const note = document.querySelector<HTMLElement>('#play-daily-board-note');
let lobbyActive = false;
let panelOpen = false;
let latestClock: WorldClockState | null = null;
let lastRenderKey = '';
let currentBoard: ReturnType<typeof getNexusCityDailyActivityBoard> | null = null;
let currentProgress: NexusActivityProgressState | null = null;

function matchesDailyBoard(progress: NexusActivityProgressState | null, board: ReturnType<typeof getNexusCityDailyActivityBoard>): progress is NexusActivityProgressState {
  if (!progress || progress.townDate !== board.townDate || progress.missions.length !== board.activities.length) return false;
  return progress.missions.every((mission, index) => {
    const activity = board.activities[index];
    if (!activity) return false;
    const distinctTargets = activity.activityId === 'visit-districts' || activity.activityId === 'visit-homes' || activity.activityId === 'browse-shops';
    return mission.id === activity.id &&
      mission.activityId === activity.activityId &&
      mission.goal === activity.goal &&
      mission.distinctTargets === (distinctTargets ? true : undefined) &&
      mission.targetId === activity.targetNpcId &&
      mission.eventId === activity.eventId;
  });
}

function getOrCreateProgress(board: ReturnType<typeof getNexusCityDailyActivityBoard>): NexusActivityProgressState {
  const save = readPlayerSave(window.localStorage);
  const existing = save.worldSystems.activityProgress;
  if (matchesDailyBoard(existing, board)) return existing;
  const fresh = createNexusActivityProgress(board.townDate, board.activities.map((activity) => ({
    id: activity.id,
    activityId: activity.activityId,
    goal: activity.goal,
    ...(activity.activityId === 'visit-districts' || activity.activityId === 'visit-homes' || activity.activityId === 'browse-shops' ? { distinctTargets: true } : {}),
    ...(activity.targetNpcId ? { targetId: activity.targetNpcId } : {}),
    ...(activity.eventId ? { eventId: activity.eventId } : {})
  })));
  updatePlayerSave(window.localStorage, {
    worldSystems: { ...save.worldSystems, activityProgress: fresh }
  });
  return fresh;
}

function saveProgress(progress: NexusActivityProgressState, previous: NexusActivityProgressState | null): void {
  const save = readPlayerSave(window.localStorage);
  const completedNow = progress.missions.filter((mission) =>
    mission.completed && !previous?.missions.some((old) => old.id === mission.id && old.completed)
  );
  if (!isOnlineAccountConfigured()) {
    const rewardResult = grantCompletedNexusMissionRewards(
      save.inventory,
      previous?.missions ?? [],
      progress.missions,
      NEXUS_DAILY_ACTIVITY_REWARDS
    );
    updatePlayerSave(window.localStorage, {
      inventory: rewardResult.inventory,
      worldSystems: { ...save.worldSystems, activityProgress: progress }
    });
    return;
  }

  // Online inventory is server-owned. Save the verified progress locally first,
  // then serialize completion claims through the account's versioned save.
  updatePlayerSave(window.localStorage, {
    worldSystems: { ...save.worldSystems, activityProgress: progress }
  });
  for (const mission of completedNow) {
    // Event add-ons (birthdays/festivals) have their own schedules and no
    // daily-board claim rule yet; only the three rotating suggestions claim here.
    if (mission.id !== 'daily-' + progress.townDate + '-' + mission.activityId) continue;
    void enqueueNexusDailyRewardClaim('daily-board', mission.id).then((result) => {
      const copy = UI_COPY[getSavedAppLanguage()];
      if (note) note.textContent = copy.rewardClaimed + ' ' + result.reward.amount + ' ' + result.reward.itemId + '.';
    }).catch((error) => {
      const copy = UI_COPY[getSavedAppLanguage()];
      if (note) note.textContent = copy.rewardFailed + ' ' + (error instanceof Error ? error.message : 'Sync your account save and retry.');
    });
  }
}

function renderDailyBoard(force = false): void {
  if (!root || !toggle || !toggleLabel || !panel || !title || !date ||
      !subtitle || !activities || !note || !lobbyActive || !latestClock) {
    return;
  }

  const language = getSavedAppLanguage();
  const townDate = getWorldClockTownDate(latestClock);
  const renderKey = townDate + '|' + language;
  root.hidden = false;
  if (!force && renderKey === lastRenderKey) return;

  const board = getNexusCityDailyActivityBoard(latestClock, language);
  currentBoard = board;
  try { currentProgress = getOrCreateProgress(board); }
  catch { currentProgress = null; }
  const copy = UI_COPY[language];
  toggleLabel.textContent = copy.toggle;
  toggle.setAttribute('aria-expanded', String(panelOpen));
  panel.hidden = !panelOpen;
  title.textContent = board.title;
  date.textContent = board.townDate;
  subtitle.textContent = board.subtitle;
  note.textContent = copy.note;

  const cards = document.createDocumentFragment();
  for (const activity of board.activities) {
    const card = document.createElement('article');
    card.className = 'play-daily-board-card';

    const top = document.createElement('div');
    top.className = 'play-daily-board-card-top';
    top.append(
      createTextElement('strong', '', activity.title),
      createTextElement('span', 'play-daily-board-category', categoryLabel(activity, copy))
    );

    const mission = currentProgress?.missions.find((item) => item.id === activity.id);
    card.append(
      top,
      createTextElement('p', '', activity.description),
      createTextElement('small', 'play-daily-board-goal', copy.goal(activity.goal)),
      createTextElement('small', 'play-daily-board-progress', copy.progress(
        mission?.progress ?? 0, activity.goal, mission?.completed ?? false
      ))
    );
    const waypoint=getNexusDailyActivityWaypoint(activity,latestClock);
    if(waypoint){
      const destination=NEXUS_CITY_DISTRICTS.find(item=>item.id===waypoint.districtId);
      const visit=createTextElement('button','button button-quiet play-daily-board-visit',copy.visit);
      visit.type='button';
      visit.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:play-navigate-waypoint',{
        detail:{x:waypoint.x,y:waypoint.y,radius:1,label:activity.title,residentId:activity.targetNpcId,
          arrivalMessage:destination?'You reached '+destination.title+'.':'You reached the activity area.'}
      })));
      card.append(visit);
    }
    if (mission?.completed) {
      card.dataset.completed = 'true';
      if (isOnlineAccountConfigured() &&
          mission.id === 'daily-' + currentProgress?.townDate + '-' + activity.activityId) {
        const retry = createTextElement('button','button button-quiet play-daily-board-retry',copy.retryReward);
        retry.type = 'button';
        retry.addEventListener('click', () => {
          retry.disabled = true;
          void enqueueNexusDailyRewardClaim('daily-board', mission.id).then((result) => {
            if (note) note.textContent = copy.rewardClaimed + ' ' + result.reward.amount + ' ' + result.reward.itemId + '.';
          }).catch((error) => {
            if (note) note.textContent = copy.rewardFailed + ' ' + (error instanceof Error ? error.message : 'Sync your account save and try again.');
          }).finally(() => { retry.disabled = false; });
        });
        card.append(retry);
      }
    }
    cards.append(card);
  }
  activities.replaceChildren(cards);
  lastRenderKey = renderKey;
}

toggle?.addEventListener('click', () => {
  panelOpen = !panelOpen;
  if (panel) panel.hidden = !panelOpen;
  toggle.setAttribute('aria-expanded', String(panelOpen));
});

window.addEventListener('astrix:play-lobby-state', (event) => {
  const detail = (event as CustomEvent<{ active?: unknown }>).detail;
  const nextLobbyActive = detail?.active === true;
  if (nextLobbyActive !== lobbyActive) {
    // A new scene emits its lobby state before its first clock snapshot.
    // Drop the previous scene's time so the board never flashes yesterday's world.
    latestClock = null;
    lastRenderKey = '';
  }
  lobbyActive = nextLobbyActive;
  if (!lobbyActive && root) {
    root.hidden = true;
    panelOpen = false;
    if (panel) panel.hidden = true;
    toggle?.setAttribute('aria-expanded', 'false');
    return;
  }
  renderDailyBoard(true);
});

window.addEventListener('astrix:play-state', (event) => {
  const detail = (event as CustomEvent<{ active?: unknown }>).detail;
  if (detail?.active === false) {
    lobbyActive = false;
    latestClock = null;
    lastRenderKey = '';
    if (root) root.hidden = true;
    panelOpen = false;
    if (panel) panel.hidden = true;
    toggle?.setAttribute('aria-expanded', 'false');
    lastRenderKey = '';
  }
});

window.addEventListener('astrix:daily-activity-action', (event) => {
  if (!lobbyActive || !latestClock || !currentBoard) return;
  const detail = (event as CustomEvent<{
    actionId?: unknown;
    activityIds?: unknown;
    targetId?: unknown;
    eventId?: unknown;
  }>).detail;
  if (typeof detail?.actionId !== 'string' || !Array.isArray(detail.activityIds)) return;
  if (!detail.activityIds.every((value) => typeof value === 'string')) return;

  const townDate = getWorldClockTownDate(latestClock);
  let next = currentProgress;
  if (!next || next.townDate !== townDate) {
    try { next = getOrCreateProgress(currentBoard); }
    catch { return; }
  }
  const targetId = typeof detail.targetId === 'string' ? detail.targetId : undefined;
  const eventId = typeof detail.eventId === 'string' ? detail.eventId : undefined;
  const activityIds = [...new Set(detail.activityIds as string[])];
  for (const activityId of activityIds) {
    try {
      next = recordNexusActivityAction(next, {
        actionId: detail.actionId,
        townDate,
        activityId: activityId as NexusDailyActivityId,
        ...(targetId ? { targetId } : {}),
        ...(eventId ? { eventId } : {})
      });
    } catch {
      // Unknown or malformed activity identifiers never alter the saved progress.
    }
  }

  // Greeting the birthday resident completes the matching birthday mission too.
  if (activityIds.includes('greet-resident') && targetId &&
      currentBoard.activities.some((item) =>
        item.activityId === 'celebrate-birthday' && item.targetNpcId === targetId
      )) {
    try {
      next = recordNexusActivityAction(next, {
        actionId: detail.actionId,
        townDate,
        activityId: 'celebrate-birthday',
        targetId
      });
    } catch { /* A malformed event cannot affect other missions. */ }
  }

  if (next !== currentProgress) {
    if (isOnlineAccountConfigured()) {
      const serverTrackedActivities = new Set([
        'greet-resident','share-hangout','kind-reply','visit-districts','stroll','visit-homes',
        'gather-materials','picnic','tea-date','stargazing','browse-shops','dance',
        'tend-garden','workshop-production'
      ]);
      const targetActivities = new Set(['greet-resident','visit-districts','visit-homes','browse-shops']);
      for (const activityId of activityIds) {
        if (!serverTrackedActivities.has(activityId)) continue;
        const verifiedTarget = targetActivities.has(activityId) ? targetId : undefined;
        void enqueueNexusDailyActivityAction(
          'daily-board',
          activityId,
          detail.actionId,
          townDate,
          verifiedTarget
        ).catch((error) => {
          const copy = UI_COPY[getSavedAppLanguage()];
          if (note) note.textContent = copy.rewardFailed + ' ' +
            (error instanceof Error ? error.message : 'Sync your account save and try again.');
        });
      }
    }
    try {
      saveProgress(next, currentProgress);
      currentProgress = next;
      renderDailyBoard(true);
    } catch {
      // Keep the local game playable when browser storage is unavailable.
    }
  }
});

window.addEventListener('astrix:world-clock', (event) => {
  const detail = (event as CustomEvent<{ worldTimeMs?: unknown }>).detail;
  if (!Number.isSafeInteger(detail?.worldTimeMs)) return;
  latestClock = {
    schemaVersion: 2,
    worldTimeMs: detail.worldTimeMs as number,
    realMsRemainder: 0,
    paused: false,
    serverSyncAt: null
  };
  renderDailyBoard();
});

window.addEventListener('astrix:play-language', () => {
  lastRenderKey = '';
  renderDailyBoard(true);
});

const languageSelect = document.querySelector<HTMLSelectElement>('#app-language-select');
languageSelect?.addEventListener('change', () => {
  lastRenderKey = '';
  renderDailyBoard(true);
});
