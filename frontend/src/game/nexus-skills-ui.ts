import { getSavedAppLanguage, type AppLanguage } from './language';
import { readPlayerSave } from '../storage/player-save';
import {
  getNexusSkillLevelProgress,
  NEXUS_SKILL_IDS,
  type NexusSkillId,
  type NexusSkillProgressState
} from './nexus-skill-progress';

type SkillCopy = {
  title: string;
  gardening: string;
  foraging: string;
  crafting: string;
  community: string;
  level: (value: number) => string;
  progress: (current: number, required: number) => string;
  max: string;
  unavailable: string;
  note: string;
};

const COPY: Readonly<Record<AppLanguage, SkillCopy>> = {
  en: {
    title: 'Town skills',
    gardening: 'Gardening',
    foraging: 'Foraging',
    crafting: 'Crafting',
    community: 'Community',
    level: value => 'Level ' + value,
    progress: (current, required) => current.toLocaleString() + ' / ' + required.toLocaleString() + ' XP to next level',
    max: 'Mastered · 15,000 XP',
    unavailable: 'Skill progress is unavailable in this save.',
    note: 'Earn XP through verified town actions. Online XP is server-awarded. Offline XP stays on this device and is not imported into cloud progression.'
  },
  vi: {
    title: 'Kỹ năng thị trấn',
    gardening: 'Làm vườn',
    foraging: 'Thu lượm',
    crafting: 'Chế tác',
    community: 'Cộng đồng',
    level: value => 'Cấp ' + value,
    progress: (current, required) => current.toLocaleString('vi-VN') + ' / ' + required.toLocaleString('vi-VN') + ' XP đến cấp tiếp',
    max: 'Đã tinh thông · 15.000 XP',
    unavailable: 'Không thể đọc tiến độ kỹ năng trong bản lưu này.',
    note: 'Nhận XP từ hoạt động thị trấn hợp lệ. Khi online, server xác thực và cấp XP. XP kiếm offline chỉ lưu trên thiết bị này, không được nhập vào tiến trình cloud.'
  },
  ja: {
    title: '街のスキル',
    gardening: '園芸',
    foraging: '採集',
    crafting: 'クラフト',
    community: 'コミュニティ',
    level: value => 'レベル ' + value,
    progress: (current, required) => current.toLocaleString('ja-JP') + ' / ' + required.toLocaleString('ja-JP') + ' XP（次のレベルまで）',
    max: 'マスター済み · 15,000 XP',
    unavailable: 'このセーブではスキル進行状況を読み込めません。',
    note: '街での有効な行動でXPを獲得します。オンラインXPはサーバーが付与します。オフラインXPはこの端末だけに保存され、クラウドの進行状況には取り込まれません。'
  },
  'zh-CN': {
    title: '城镇技能',
    gardening: '园艺',
    foraging: '采集',
    crafting: '制作',
    community: '社区',
    level: value => '等级 ' + value,
    progress: (current, required) => current.toLocaleString('zh-CN') + ' / ' + required.toLocaleString('zh-CN') + ' XP 升至下一级',
    max: '已精通 · 15,000 XP',
    unavailable: '无法读取此存档中的技能进度。',
    note: '通过有效的城镇行动获得经验。在线经验由服务器发放。离线经验仅保存在本设备，不会导入云端技能进度。'
  },
  hi: {
    title: 'नगर कौशल',
    gardening: 'बागवानी',
    foraging: 'संग्रह',
    crafting: 'कारीगरी',
    community: 'समुदाय',
    level: value => 'स्तर ' + value,
    progress: (current, required) => current.toLocaleString('hi-IN') + ' / ' + required.toLocaleString('hi-IN') + ' XP अगले स्तर तक',
    max: 'महारत · 15,000 XP',
    unavailable: 'इस सेव में कौशल प्रगति उपलब्ध नहीं है।',
    note: 'शहर की मान्य गतिविधियों से XP पाएँ। ऑनलाइन XP सर्वर देता है। ऑफ़लाइन XP केवल इसी डिवाइस पर रहता है और क्लाउड प्रगति में आयात नहीं होता।'
  },
  ko: {
    title: '마을 기술',
    gardening: '정원 가꾸기',
    foraging: '채집',
    crafting: '제작',
    community: '공동체',
    level: value => '레벨 ' + value,
    progress: (current, required) => current.toLocaleString('ko-KR') + ' / ' + required.toLocaleString('ko-KR') + ' XP 다음 레벨까지',
    max: '달인 · 15,000 XP',
    unavailable: '이 저장 파일에서 기술 진행도를 불러올 수 없습니다.',
    note: '마을의 유효한 활동으로 XP를 얻습니다. 온라인 XP는 서버가 지급합니다. 오프라인 XP는 이 기기에만 저장되며 클라우드 기술 진행도에 반영되지 않습니다.'
  }
};

const root = document.querySelector<HTMLElement>('#play-nexus-skills-widget');
const toggle = document.querySelector<HTMLButtonElement>('#play-nexus-skills-toggle');
const toggleLabel = document.querySelector<HTMLElement>('#play-nexus-skills-toggle-label');
const panel = document.querySelector<HTMLElement>('#play-nexus-skills-panel');
const title = document.querySelector<HTMLElement>('#play-nexus-skills-title');
const rows = document.querySelector<HTMLElement>('#play-nexus-skills-rows');
const note = document.querySelector<HTMLElement>('#play-nexus-skills-note');
let playActive = false;

const SKILL_LABEL_KEYS: Record<NexusSkillId, keyof Pick<SkillCopy, 'gardening' | 'foraging' | 'crafting' | 'community'>> = {
  gardening: 'gardening',
  foraging: 'foraging',
  crafting: 'crafting',
  community: 'community'
};

function createText(tag: keyof HTMLElementTagNameMap, className: string, value: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}

function renderSkillRow(skillId: NexusSkillId, progress: NexusSkillProgressState, copy: SkillCopy): HTMLElement {
  const level = getNexusSkillLevelProgress(progress.xp[skillId]);
  const row = document.createElement('article');
  row.className = 'play-nexus-skill-row';

  const heading = document.createElement('div');
  heading.className = 'play-nexus-skill-row-heading';
  heading.append(
    createText('strong', 'play-nexus-skill-name', copy[SKILL_LABEL_KEYS[skillId]]),
    createText('small', 'play-nexus-skill-level', copy.level(level.level))
  );

  const meter = document.createElement('progress');
  meter.className = 'play-nexus-skill-meter';
  meter.max = 1;
  meter.value = level.progress;
  meter.setAttribute('aria-label', copy[SKILL_LABEL_KEYS[skillId]] + ' · ' + copy.level(level.level));

  const detail = createText('small', 'play-nexus-skill-detail',
    level.maxLevel ? copy.max : copy.progress(level.currentLevelXp, level.nextLevelXp));
  row.append(heading, meter, detail);
  return row;
}

function render(): void {
  if (!root || !playActive) return;
  try {
    const save = readPlayerSave(window.localStorage);
    const skillProgress = save.worldSystems.skillProgress;
    const copy = COPY[getSavedAppLanguage()];
    if (toggleLabel) toggleLabel.textContent = '✦ ' + copy.title;
    if (title) title.textContent = copy.title;
    root?.setAttribute('aria-label', copy.title);
    if (note) note.textContent = copy.note;
    if (rows) {
      rows.replaceChildren(...NEXUS_SKILL_IDS.map(id => renderSkillRow(id, skillProgress, copy)));
    }
  } catch {
    if (rows) rows.replaceChildren(createText('small', 'play-nexus-skill-detail', COPY[getSavedAppLanguage()].unavailable));
  }
}

toggle?.addEventListener('click', () => {
  if (!panel) return;
  const expanded = toggle.getAttribute('aria-expanded') === 'true';
  toggle.setAttribute('aria-expanded', String(!expanded));
  panel.hidden = expanded;
});

window.addEventListener('astrix:play-state', (event) => {
  const detail = (event as CustomEvent<{ active?: unknown }>).detail;
  playActive = detail?.active === true;
  if (root) root.hidden = !playActive;
  if (!playActive && panel && toggle) {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }
  render();
});
window.addEventListener('astrix:city-economy-result', render);
window.addEventListener('astrix:estate-result', render);
window.addEventListener('astrix:world-clock', render);
window.addEventListener('astrix:play-language', render);
window.addEventListener('storage', render);
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change', render);
