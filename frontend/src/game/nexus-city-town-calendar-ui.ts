import {
  getWorldClockTownDate,
  getWorldClockMinuteOfDay,
  type WorldClockState
} from '../core/world-clock';
import { getNexusCityTownCalendar, type NexusTownCalendarEvent } from './nexus-city-town-calendar';
import { getSavedAppLanguage, type AppLanguage } from './language';
import { createNexusCityUiIcon } from './nexus-city-ui-icons';
import { NEXUS_CITY_DISTRICTS, getNexusCityResidentPositions } from './nexus-city-life';

interface TownCalendarUiCopy {
  toggle: string;
  birthday: string;
  festival: string;
  gathering: string;
  visit: string;
  hostMeetup: string;
  note: string;
}

const UI_COPY: Readonly<Record<AppLanguage, TownCalendarUiCopy>> = {
  en: {
    toggle: '🗓 Town calendar',
    birthday: 'Birthday',
    festival: 'Festival',
    gathering: 'Gathering',
    visit: 'Visit area',
    hostMeetup: 'Host meetup',
    note: 'Dates follow the shared Nexus City UTC+7 town clock.'
  },
  vi: {
    toggle: '🗓 Lịch thị trấn',
    birthday: 'Sinh nhật',
    festival: 'Lễ hội',
    gathering: 'Hoạt động',
    visit: 'Đi tới khu vực',
    hostMeetup: 'Tạo buổi gặp',
    note: 'Ngày tháng theo đồng hồ chung UTC+7 của Nexus City.'
  },
  ja: {
    toggle: '🗓 街のカレンダー',
    birthday: '誕生日',
    festival: 'お祭り',
    gathering: 'イベント',
    visit: 'エリアへ移動',
    hostMeetup: '集まりを主催',
    note: '日付はNexus City共通のUTC+7の街時計に基づきます。'
  },
  'zh-CN': {
    toggle: '🗓 城镇日历',
    birthday: '生日',
    festival: '庆典',
    gathering: '活动',
    visit: '前往区域',
    hostMeetup: '发起聚会',
    note: '日期遵循Nexus City共用的UTC+7城镇时钟。'
  },
  hi: {
    toggle: '🗓 शहर का कैलेंडर',
    birthday: 'जन्मदिन',
    festival: 'उत्सव',
    gathering: 'आयोजन',
    visit: 'क्षेत्र में जाएँ',
    hostMeetup: 'मुलाक़ात आयोजित करें',
    note: 'तारीखें Nexus City की साझा UTC+7 नगर घड़ी के अनुसार हैं।'
  },
  ko: {
    toggle: '🗓 마을 달력',
    birthday: '생일',
    festival: '축제',
    gathering: '모임',
    visit: '지역으로 이동',
    hostMeetup: '모임 만들기',
    note: '날짜는 Nexus City 공용 UTC+7 마을 시계를 따릅니다.'
  }
};

function createTextElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  value: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = value;
  return element;
}

function getTownEventWaypoint(event: NexusTownCalendarEvent): {x:number;y:number}|null {
  if(event.residentId){
    const resident=getNexusCityResidentPositions().find(item=>item.id===event.residentId);
    if(resident)return {x:resident.x,y:resident.y};
  }
  const district=NEXUS_CITY_DISTRICTS.find(item=>item.id===event.districtId);
  return district?{...district.socialPoint}:null;
}

function eventTypeLabel(event: NexusTownCalendarEvent, copy: TownCalendarUiCopy): string {
  return event.type === 'birthday' ? copy.birthday
    : event.type === 'festival' ? copy.festival : copy.gathering;
}

const root = document.querySelector<HTMLElement>('#play-town-calendar-widget');
const toggle = document.querySelector<HTMLButtonElement>('#play-town-calendar-toggle');
const toggleLabel = document.querySelector<HTMLElement>('#play-town-calendar-toggle-label');
const panel = document.querySelector<HTMLElement>('#play-town-calendar-panel');
const title = document.querySelector<HTMLElement>('#play-town-calendar-title');
const range = document.querySelector<HTMLElement>('#play-town-calendar-range');
const subtitle = document.querySelector<HTMLElement>('#play-town-calendar-subtitle');
const events = document.querySelector<HTMLElement>('#play-town-calendar-events');
const note = document.querySelector<HTMLElement>('#play-town-calendar-note');
let lobbyActive = false;
let panelOpen = false;
let latestClock: WorldClockState | null = null;
let lastRenderKey = '';

function renderTownCalendar(force = false): void {
  if (!root || !toggle || !toggleLabel || !panel || !title || !range ||
      !subtitle || !events || !note || !lobbyActive || !latestClock) {
    return;
  }

  const language = getSavedAppLanguage();
  const townDate = getWorldClockTownDate(latestClock);
  const quarterHour = Math.floor(getWorldClockMinuteOfDay(latestClock) / 15);
  const renderKey = townDate + '|' + language + '|' + quarterHour;
  root.hidden = false;
  if (!force && renderKey === lastRenderKey) return;

  const calendar = getNexusCityTownCalendar(latestClock, language, 14);
  const copy = UI_COPY[language];
  toggleLabel.textContent = copy.toggle;
  toggle.setAttribute('aria-expanded', String(panelOpen));
  panel.hidden = !panelOpen;
  title.textContent = calendar.title;
  range.textContent = calendar.townDate + ' — ' + calendar.endDate;
  subtitle.textContent = calendar.subtitle;
  note.textContent = copy.note;

  const fragment = document.createDocumentFragment();
  if (calendar.events.length === 0) {
    fragment.append(createTextElement('p', 'play-town-calendar-empty', calendar.emptyMessage));
  } else {
    for (const event of calendar.events) {
      const card = document.createElement('article');
      card.className = 'play-town-calendar-event';
      card.dataset.eventId = event.id;
      card.dataset.eventType = event.type;

      const top = document.createElement('div');
      top.className = 'play-town-calendar-event-top';
      const typeLabel=createTextElement(
        'span',
        'play-town-calendar-type play-town-calendar-type-' + event.type,
        ''
      );
      const iconKind=event.type==='birthday'?'birthday'
        :event.type==='festival'?'festival':'event';
      typeLabel.append(
        createNexusCityUiIcon(iconKind),
        document.createTextNode(eventTypeLabel(event,copy))
      );
      top.append(
        createTextElement('strong', 'play-town-calendar-event-title', event.title),
        typeLabel
      );

      const meta = createTextElement(
        'div',
        'play-town-calendar-event-meta',
        event.relativeLabel + ' · ' + event.dateLabel + ' · ' + event.timeLabel
      );
      const location = createTextElement(
        'small',
        'play-town-calendar-event-location',
        event.district
      );
      card.append(top, createTextElement('p', 'play-town-calendar-event-description', event.description), meta, location);
      const waypoint=getTownEventWaypoint(event);
      if(waypoint){
        const visit=createTextElement('button','button button-quiet play-town-calendar-visit',copy.visit);
        visit.type='button';
        visit.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:play-navigate-waypoint',{
          detail:{...waypoint,radius:1,label:event.title,residentId:event.residentId,arrivalMessage:'You reached '+event.district+'.'}
        })));
        card.append(visit);
      }
      if((event.type==='gathering'||event.type==='festival')&&event.eventId){
        const host=createTextElement('button','button button-quiet play-town-calendar-host',copy.hostMeetup);
        host.type='button';
        host.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-open',{
          detail:{eventId:event.eventId,eventTitle:event.title,date:event.date,districtId:event.districtId}
        })));
        card.append(host);
      }
      fragment.append(card);
    }
  }

  events.replaceChildren(fragment);
  lastRenderKey = renderKey;
}

toggle?.addEventListener('click', () => {
  panelOpen = !panelOpen;
  if (panel) panel.hidden = !panelOpen;
  toggle?.setAttribute('aria-expanded', String(panelOpen));
  if (panelOpen) renderTownCalendar(true);
});

window.addEventListener('astrix:play-lobby-state', (event) => {
  const detail = (event as CustomEvent<{ active?: unknown }>).detail;
  const nextLobbyActive = detail?.active === true;
  if (nextLobbyActive !== lobbyActive) {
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
  renderTownCalendar(true);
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
  renderTownCalendar();
});

window.addEventListener('astrix:play-language', () => {
  lastRenderKey = '';
  renderTownCalendar(true);
});

const languageSelect = document.querySelector<HTMLSelectElement>('#app-language-select');
languageSelect?.addEventListener('change', () => {
  lastRenderKey = '';
  renderTownCalendar(true);
});
