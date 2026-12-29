import {
  getWorldClockTownDate,
  type WorldClockState
} from '../core/world-clock';
import { getNexusCityDailyActivityBoard, type NexusDailyActivity } from './nexus-city-daily-board';
import { getSavedAppLanguage, type AppLanguage } from './language';
import { createNexusCityUiIcon } from './nexus-city-ui-icons';

interface DailyBoardUiCopy {
  toggle: string;
  social: string;
  explore: string;
  cozy: string;
  event: string;
  goal: (value: number) => string;
  note: string;
}

const UI_COPY: Readonly<Record<AppLanguage, DailyBoardUiCopy>> = {
  en: {
    toggle: '📋 Daily ideas',
    social: 'Social',
    explore: 'Explore',
    cozy: 'Lifestyle',
    event: 'Town event',
    goal: (value) => 'Try it · ' + value,
    note: 'Suggestions only. Daily rewards and completion tracking are not enabled yet.'
  },
  vi: {
    toggle: '📋 Hoạt động hôm nay',
    social: 'Bạn bè',
    explore: 'Khám phá',
    cozy: 'Thư giãn',
    event: 'Sự kiện',
    goal: (value) => 'Thử nhé · ' + value,
    note: 'Đây là gợi ý hoạt động. Theo dõi hoàn thành và nhận thưởng hằng ngày chưa được bật.'
  },
  ja: {
    toggle: '📋 今日のアイデア',
    social: '交流',
    explore: '探索',
    cozy: 'のんびり',
    event: '街のイベント',
    goal: (value) => '目標 · ' + value,
    note: 'これは活動の提案です。デイリー報酬と達成記録はまだ利用できません。'
  },
  'zh-CN': {
    toggle: '📋 今日活动',
    social: '社交',
    explore: '探索',
    cozy: '休闲',
    event: '城镇活动',
    goal: (value) => '目标 · ' + value,
    note: '这里只提供活动建议。每日奖励和完成记录尚未开放。'
  },
  hi: {
    toggle: '📋 आज के सुझाव',
    social: 'दोस्ती',
    explore: 'खोज',
    cozy: 'आराम',
    event: 'शहर का आयोजन',
    goal: (value) => 'लक्ष्य · ' + value,
    note: 'ये केवल गतिविधि सुझाव हैं। दैनिक इनाम और प्रगति दर्ज करना अभी उपलब्ध नहीं है।'
  },
  ko: {
    toggle: '📋 오늘의 활동',
    social: '친구',
    explore: '탐험',
    cozy: '휴식',
    event: '마을 행사',
    goal: (value) => '목표 · ' + value,
    note: '활동 제안만 제공됩니다. 일일 보상과 완료 기록은 아직 지원되지 않습니다.'
  }
};

function activityIconKind(activity:NexusDailyActivity):'social'|'explore'|'cozy'|'event'{
  return activity.category==='event'?'event'
    :activity.category==='social'?'social'
      :activity.category==='explore'?'explore':'cozy';
}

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
    const category=createTextElement('span','play-daily-board-category','');
    category.append(createNexusCityUiIcon(activityIconKind(activity)),document.createTextNode(categoryLabel(activity,copy)));
    top.append(createTextElement('strong', '', activity.title),category);

    card.append(
      top,
      createTextElement('p', '', activity.description),
      createTextElement('small', 'play-daily-board-goal', copy.goal(activity.goal))
    );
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

window.addEventListener('astrix:world-clock', (event) => {
  const detail = (event as CustomEvent<{ worldTimeMs?: unknown }>).detail;
  if (!Number.isSafeInteger(detail?.worldTimeMs)) return;
  latestClock = {
    schemaVersion: 1,
    worldTimeMs: detail.worldTimeMs as number,
    realMsRemainder: 0,
    paused: false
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
