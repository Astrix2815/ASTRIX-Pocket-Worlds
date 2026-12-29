import { readPlayerSave, updatePlayerSave } from '../storage/player-save';
import { drawFineVoxelCharacter } from './fine-voxel-character';
import { confirmPlayerCharacterDraft, createPlayerCharacterDraftFromConcept, createPlayerCharacterId, parsePlayerCharacterDraft, type PlayerCharacter } from './player-character';
import type { AppLanguage } from './language';

const KEYS = [
  'title','description','name','concept','conceptHint','draftButton','draftHint','draftCreated','body','standard','petite','tall',
  'appearance','hair','outfit','accessory','eye','head','colours','skin','hairColour',
  'outfitColour','trim','accent','create','save','cancel','new','active','use','edit',
  'remove','empty','saved','selected','deleted','limit','deleteConfirm','error',
  'bio','traits','hobbies','likes','dislikes','background','greeting'
] as const;

const WORDS: Record<AppLanguage, string[]> = {
  en: ['Your characters','Create up to three original companions. They are private to your Player Save.','Name','Character concept','Describe their look or personality in a sentence.','Draft from concept','Offline draft: review and edit every field before saving.','Concept draft filled in. Nothing has been saved yet.','Body type','Standard','Petite','Tall','Appearance','Hair style','Outfit style','Accessory','Eye style','Face shape','Colours','Skin','Hair','Outfit','Trim','Accent','Create character','Save changes','Cancel edit','New character','Active','Use in game','Edit','Delete','No characters yet. Create one to appear in Nexus City.','Character saved to your Player Save.','Active character updated.','Character removed from your Player Save.','You can save up to three characters.','Delete this character?','Could not update your character. Your previous save is safe.','Bio', 'Traits (comma-separated)', 'Hobbies (comma-separated)', 'Likes (comma-separated)', 'Dislikes (comma-separated)', 'Background', 'Greeting'],
  vi: ['Nhân vật của bạn','Tạo tối đa ba nhân vật đồng hành. Nhân vật được lưu riêng trong Player Save.','Tên','Ý tưởng nhân vật','Mô tả ngoại hình hoặc tính cách trong một câu.','Tạo bản nháp từ ý tưởng','Bản nháp ngoại tuyến: hãy xem lại và chỉnh sửa trước khi lưu.','Đã điền bản nháp. Chưa có gì được lưu.','Dáng người','Tiêu chuẩn','Nhỏ nhắn','Cao','Ngoại hình','Kiểu tóc','Kiểu trang phục','Phụ kiện','Kiểu mắt','Dáng mặt','Màu sắc','Da','Tóc','Trang phục','Viền','Điểm nhấn','Tạo nhân vật','Lưu thay đổi','Hủy chỉnh sửa','Nhân vật mới','Đang dùng','Dùng trong game','Sửa','Xóa','Chưa có nhân vật. Hãy tạo một người bạn để xuất hiện tại Nexus City.','Đã lưu nhân vật vào Player Save.','Đã đổi nhân vật đang dùng.','Đã xóa nhân vật khỏi Player Save.','Bạn chỉ có thể lưu tối đa ba nhân vật.','Bạn muốn xóa nhân vật này chứ?','Không thể cập nhật nhân vật. Dữ liệu cũ vẫn an toàn.','Tiểu sử', 'Tính cách (phân cách bằng dấu phẩy)', 'Sở thích (phân cách bằng dấu phẩy)', 'Điều yêu thích', 'Điều không thích', 'Câu chuyện nền', 'Lời chào'],
  ja: ['あなたのキャラクター','最大3人のオリジナルキャラクターを作成できます。','名前','キャラクター設定','外見や性格を一文で説明してください。','設定から下書きを作成','オフライン下書きです。保存前に各項目を確認・編集してください。','下書きを入力しました。まだ保存されていません。','体型','標準','小柄','長身','外見','髪型','服装','アクセサリー','目の形','顔の形','カラー','肌','髪','服','縁取り','アクセント','作成','変更を保存','編集をキャンセル','新しいキャラクター','使用中','ゲームで使用','編集','削除','キャラクターはまだいません。作成するとNexus Cityに登場します。','Player Saveに保存しました。','使用キャラクターを変更しました。','Player Saveから削除しました。','保存できるキャラクターは最大3人です。','このキャラクターを削除しますか？','更新できませんでした。以前のセーブは保護されています。','プロフィール', '性格（カンマ区切り）', '趣味（カンマ区切り）', '好きなもの', '苦手なもの', '背景', 'あいさつ'],
  'zh-CN': ['你的角色','最多创建三位原创伙伴。角色会保存在你的 Player Save 中。','名称','角色设定','用一句话描述外观或性格。','根据设定生成草稿','离线草稿：保存前请检查并编辑所有字段。','草稿已填入，尚未保存任何内容。','体型','标准','娇小','高挑','外观','发型','服装风格','配饰','眼睛样式','脸型','颜色','肤色','头发','服装','滚边','点缀','创建角色','保存修改','取消编辑','新角色','当前使用','在游戏中使用','编辑','删除','还没有角色。创建一位伙伴，让TA出现在 Nexus City。','角色已保存到 Player Save。','已切换当前角色。','已从 Player Save 删除角色。','最多只能保存三位角色。','确定删除这位角色吗？','无法更新角色，之前的存档仍然安全。','简介', '性格（用逗号分隔）', '爱好（用逗号分隔）', '喜欢', '不喜欢', '背景故事', '问候语'],
  hi: ['आपके पात्र','अधिकतम तीन मौलिक साथी बनाएँ। वे आपके Player Save में निजी रूप से सहेजे जाते हैं।','नाम','पात्र की कल्पना','रूप या व्यक्तित्व का एक वाक्य में वर्णन करें।','कल्पना से ड्राफ्ट बनाएँ','ऑफ़लाइन ड्राफ्ट: सहेजने से पहले हर फ़ील्ड की समीक्षा और संपादन करें।','ड्राफ्ट भर दिया गया है। अभी कुछ भी सहेजा नहीं गया।','शरीर का प्रकार','सामान्य','छोटा','लंबा','रूप','बालों की शैली','पोशाक शैली','सहायक वस्तु','आँखों की शैली','चेहरे का आकार','रंग','त्वचा','बाल','पोशाक','किनारा','विशेष रंग','पात्र बनाएँ','बदलाव सहेजें','संपादन रद्द करें','नया पात्र','सक्रिय','गेम में उपयोग करें','संपादित करें','हटाएँ','अभी कोई पात्र नहीं है। Nexus City में आने के लिए एक पात्र बनाएँ।','Player Save में सहेजा गया।','सक्रिय पात्र बदल दिया गया।','Player Save से पात्र हटा दिया गया।','अधिकतम तीन पात्र सहेज सकते हैं।','क्या आप इस पात्र को हटाना चाहते हैं?','अपडेट नहीं हो सका। पिछला सेव सुरक्षित है।','परिचय', 'स्वभाव (अल्पविराम से अलग करें)', 'शौक (अल्पविराम से अलग करें)', 'पसंद', 'नापसंद', 'पृष्ठभूमि', 'अभिवादन'],
  ko: ['내 캐릭터','최대 세 명의 오리지널 동료를 만들 수 있어요. 캐릭터는 내 Player Save에 저장됩니다.','이름','캐릭터 설정','외모나 성격을 한 문장으로 설명해 주세요.','설정으로 초안 만들기','오프라인 초안입니다. 저장하기 전에 모든 항목을 확인하고 수정하세요.','초안이 입력되었습니다. 아직 저장되지 않았어요.','체형','표준','아담함','키가 큼','외형','헤어스타일','의상 스타일','액세서리','눈 스타일','얼굴형','색상','피부','머리','의상','장식선','포인트','캐릭터 만들기','변경 사항 저장','편집 취소','새 캐릭터','사용 중','게임에서 사용','편집','삭제','아직 캐릭터가 없어요. Nexus City에 등장할 동료를 만들어 보세요.','Player Save에 저장되었습니다.','활성 캐릭터가 변경되었습니다.','Player Save에서 캐릭터를 삭제했습니다.','최대 세 명만 저장할 수 있어요.','이 캐릭터를 삭제할까요?','업데이트하지 못했습니다. 기존 저장 데이터는 안전합니다.','소개', '성격 (쉼표로 구분)', '취미 (쉼표로 구분)', '좋아하는 것', '싫어하는 것', '배경 이야기', '인사말']
};

function renderPreview(canvas: HTMLCanvasElement, character: PlayerCharacter): void {
  canvas.width = 48;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingEnabled = false;
  context.save();
  context.scale(3, 3);
  const graphics = {
    fillStyle(color: number, alpha = 1) {
      context.globalAlpha = alpha;
      context.fillStyle = '#' + color.toString(16).padStart(6, '0').slice(-6);
    },
    fillRect(x: number, y: number, width: number, height: number) {
      context.fillRect(x, y, width, height);
    }
  } as unknown as Parameters<typeof drawFineVoxelCharacter>[0];
  drawFineVoxelCharacter(graphics, 8, 32, {
    id: character.id,
    bodyBase: character.appearance.bodyBase,
    style: character.appearance.style,
    palette: character.appearance.palette
  }, 0, 'down', { emotion: 'neutral' });
  context.restore();
  context.globalAlpha = 1;
}

function copy(language: AppLanguage, key: typeof KEYS[number]): string {
  const index = KEYS.indexOf(key);
  return WORDS[language][index] ?? WORDS.en[index] ?? key;
}
function hex(value: number): string { return '#' + value.toString(16).padStart(6, '0').slice(-6); }
function rgb(value: string): number { return Number.parseInt(value.replace('#', ''), 16); }
function newId(): string {
  const bytes = new Uint8Array(8);
  window.crypto.getRandomValues(bytes);
  return createPlayerCharacterId(bytes);
}

export function mountPlayerCharacterStudio(root: HTMLElement | null, getLanguage: () => AppLanguage): void {
  if (!root) return;
  const container = root;
  container.innerHTML = `
    <section class="player-character-studio" aria-labelledby="player-character-title">
      <header class="player-character-heading"><h4 id="player-character-title" data-copy="title"></h4><span id="player-character-count">0 / 3</span></header>
      <p class="player-character-description" data-copy="description"></p>
      <div id="player-character-cards" class="player-character-cards" aria-live="polite"></div>
      <form id="player-character-form" class="player-character-form">
        <div class="player-character-live-preview">
          <canvas id="player-character-live-canvas" width="48" height="96" aria-label="Live character preview"></canvas>
          <div class="player-character-live-copy">
            <strong id="player-character-preview-label"></strong>
            <small id="player-character-preview-hint"></small>
          </div>
        </div>
        <label class="player-character-field"><span data-copy="name"></span><input name="name" type="text" maxlength="24" required autocomplete="off" /></label>
        <label class="player-character-field"><span data-copy="concept"></span><textarea name="concept" maxlength="1000" rows="2" required></textarea><small data-copy="conceptHint"></small></label>
        <div class="player-character-concept-actions">
          <button id="player-character-concept-draft" class="button button-quiet" type="button" data-copy="draftButton"></button>
          <small data-copy="draftHint"></small>
        </div>
        <label class="player-character-field"><span data-copy="bio"></span><textarea name="bio" maxlength="240" rows="2"></textarea></label>
        <div class="player-character-form-grid player-character-personality-grid">
          <label class="player-character-field"><span data-copy="traits"></span><input name="traits" type="text" maxlength="245" /></label>
          <label class="player-character-field"><span data-copy="hobbies"></span><input name="hobbies" type="text" maxlength="325" /></label>
          <label class="player-character-field"><span data-copy="likes"></span><input name="likes" type="text" maxlength="325" /></label>
          <label class="player-character-field"><span data-copy="dislikes"></span><input name="dislikes" type="text" maxlength="325" /></label>
        </div>
        <label class="player-character-field"><span data-copy="background"></span><textarea name="background" maxlength="240" rows="2"></textarea></label>
        <label class="player-character-field"><span data-copy="greeting"></span><textarea name="greeting" maxlength="160" rows="2"></textarea></label>
        <div class="player-character-form-grid">
          <label class="player-character-field"><span data-copy="body"></span><select name="bodyBase"><option value="standard" data-copy="standard"></option><option value="petite" data-copy="petite"></option><option value="tall" data-copy="tall"></option></select></label>
          <label class="player-character-field"><span data-copy="hair"></span><select name="hair"></select></label>
          <label class="player-character-field"><span data-copy="outfit"></span><select name="outfit"></select></label>
          <label class="player-character-field"><span data-copy="accessory"></span><select name="accessory"></select></label>
          <label class="player-character-field"><span data-copy="eye"></span><select name="eye"></select></label>
          <label class="player-character-field"><span data-copy="head"></span><select name="head"></select></label>
        </div>
        <fieldset class="player-character-colours"><legend data-copy="colours"></legend>
          <label><span data-copy="skin"></span><input name="skin" type="color" value="#f1c6a5" /></label>
          <label><span data-copy="hairColour"></span><input name="hairColour" type="color" value="#654b43" /></label>
          <label><span data-copy="outfitColour"></span><input name="outfitColour" type="color" value="#6a8f7a" /></label>
          <label><span data-copy="trim"></span><input name="trim" type="color" value="#f3d59a" /></label>
          <label><span data-copy="accent"></span><input name="accent" type="color" value="#8b79b5" /></label>
        </fieldset>
        <div class="player-character-form-actions">
          <button id="player-character-save" class="button button-primary" type="submit" data-copy="create"></button>
          <button id="player-character-cancel" class="button button-quiet" type="button" data-copy="cancel" hidden></button>
          <button id="player-character-new" class="button button-quiet" type="button" data-copy="new"></button>
        </div>
        <p id="player-character-status" class="player-character-status" role="status" aria-live="polite"></p>
      </form>
    </section>`;

  const query = <T extends HTMLElement>(selector: string): T => {
    const result = container.querySelector<T>(selector);
    if (!result) throw new Error('Missing Player Character Studio control: ' + selector);
    return result;
  };
  const form = query<HTMLFormElement>('#player-character-form');
  const cards = query<HTMLDivElement>('#player-character-cards');
  const count = query<HTMLSpanElement>('#player-character-count');
  const status = query<HTMLParagraphElement>('#player-character-status');
  const saveButton = query<HTMLButtonElement>('#player-character-save');
  const conceptDraftButton = query<HTMLButtonElement>('#player-character-concept-draft');
  const livePreview = query<HTMLCanvasElement>('#player-character-live-canvas');
  const previewLabel = query<HTMLElement>('#player-character-preview-label');
  const previewHint = query<HTMLElement>('#player-character-preview-hint');
  const cancelButton = query<HTMLButtonElement>('#player-character-cancel');
  let editingId: string | null = null;

  const field = (name: string): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement => {
    const control = form.elements.namedItem(name);
    if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement)) {
      throw new Error('Missing Player Character Studio field: ' + name);
    }
    return control;
  };
  const t = (key: typeof KEYS[number]): string => copy(getLanguage(), key);

  const previewCopy: Record<AppLanguage, { label: string; hint: string }> = {
    en: { label: 'Live preview', hint: 'Changes appear here as you customize your character.' },
    vi: { label: 'Xem trước trực tiếp', hint: 'Ngoại hình sẽ cập nhật ngay khi bạn tùy chỉnh.' },
    ja: { label: 'ライブプレビュー', hint: 'カスタマイズすると、ここにすぐ反映されます。' },
    'zh-CN': { label: '实时预览', hint: '自定义角色时，外观会立即在此更新。' },
    hi: { label: 'लाइव पूर्वावलोकन', hint: 'बदलाव करते ही पात्र यहाँ अपडेट होगा।' },
    ko: { label: '실시간 미리보기', hint: '캐릭터를 꾸미면 모습이 바로 여기에 반영됩니다.' }
  };
  function updateLivePreview(): void {
    try {
      const palette = {
        skin: rgb(field('skin').value),
        hair: rgb(field('hairColour').value),
        outfit: rgb(field('outfitColour').value),
        trim: rgb(field('trim').value),
        accent: rgb(field('accent').value)
      };
      const draft = parsePlayerCharacterDraft(JSON.stringify({
        schemaVersion: 1,
        name: String(field('name').value).trim() || 'Preview',
        concept: String(field('concept').value).trim() || 'Preview character',
        appearance: {
          bodyBase: field('bodyBase').value,
          palette,
          style: {
            hair: Number(field('hair').value),
            outfit: Number(field('outfit').value),
            accessory: Number(field('accessory').value),
            eye: Number(field('eye').value),
            head: Number(field('head').value)
          }
        }
      }));
      const previewCharacter = confirmPlayerCharacterDraft(draft, 'player_character_0000000000000000');
      renderPreview(livePreview, previewCharacter);
      livePreview.setAttribute('aria-label', (String(field('name').value).trim() || 'Preview') + ' live character preview');
    } catch {
      // Keep the last valid preview visible while a player edits an incomplete field.
    }
  }

  function applyConceptDraft(): void {
    try {
      const draft = createPlayerCharacterDraftFromConcept(String(field('concept').value), getLanguage());
      field('name').value = draft.name;
      field('bio').value = draft.bio ?? '';
      field('traits').value = draft.personality?.traits.join(', ') ?? '';
      field('hobbies').value = draft.personality?.hobbies.join(', ') ?? '';
      field('likes').value = draft.personality?.likes.join(', ') ?? '';
      field('dislikes').value = draft.personality?.dislikes.join(', ') ?? '';
      field('background').value = draft.background ?? '';
      field('greeting').value = draft.greeting ?? '';
      field('bodyBase').value = draft.appearance.bodyBase;
      for (const name of ['hair', 'outfit', 'accessory', 'eye', 'head'] as const) {
        field(name).value = String(draft.appearance.style[name]);
      }
      field('skin').value = hex(draft.appearance.palette.skin);
      field('hairColour').value = hex(draft.appearance.palette.hair);
      field('outfitColour').value = hex(draft.appearance.palette.outfit);
      field('trim').value = hex(draft.appearance.palette.trim);
      field('accent').value = hex(draft.appearance.palette.accent);
      updateLivePreview();
      setStatus('draftCreated');
    } catch {
      setStatus('error', true);
    }
  }

  for (const [name, max] of Object.entries({ hair: 16, outfit: 16, accessory: 16, eye: 4, head: 8 })) {
    const select = field(name) as HTMLSelectElement;
    for (let index = 0; index < max; index += 1) {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = String(index + 1);
      select.append(option);
    }
  }

  function applyCopy(): void {
    const translatedPreview = previewCopy[getLanguage()];
    previewLabel.textContent = translatedPreview.label;
    previewHint.textContent = translatedPreview.hint;
    for (const node of container.querySelectorAll<HTMLElement>('[data-copy]')) {
      const key = node.dataset.copy as typeof KEYS[number] | undefined;
      if (key) node.textContent = t(key);
    }
  }
  function readSave() { return readPlayerSave(window.localStorage); }
  function setStatus(key: typeof KEYS[number], error = false): void {
    status.textContent = t(key);
    status.dataset.state = error ? 'error' : 'ready';
  }
  function actionButton(action: string, id: string, label: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = action === 'delete' ? 'player-character-action is-danger' : 'player-character-action';
    button.dataset.action = action;
    button.dataset.id = id;
    button.textContent = label;
    return button;
  }
  function renderCards(): void {
    const save = readSave();
    count.textContent = save.playerCharacters.characters.length + ' / 3';
    cards.replaceChildren();
    if (save.playerCharacters.characters.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'player-character-empty';
      empty.textContent = t('empty');
      cards.append(empty);
    }
    for (const character of save.playerCharacters.characters) {
      const active = save.activePlayerCharacterId === character.id;
      const card = document.createElement('article');
      card.className = 'player-character-card' + (active ? ' is-active' : '');
      const swatch = document.createElement('canvas');
      swatch.className = 'player-character-preview';
      swatch.setAttribute('aria-label', character.name + ' preview');
      renderPreview(swatch, character);
      const details = document.createElement('div');
      details.className = 'player-character-details';
      const name = document.createElement('strong');
      name.textContent = character.name;
      const concept = document.createElement('small');
      concept.textContent = character.concept;
      details.append(name, concept);
      const actions = document.createElement('div');
      actions.className = 'player-character-actions';
      if (active) {
        const activeLabel = document.createElement('span');
        activeLabel.className = 'player-character-active';
        activeLabel.textContent = t('active');
        actions.append(activeLabel);
      } else {
        actions.append(actionButton('use', character.id, t('use')));
      }
      actions.append(actionButton('edit', character.id, t('edit')), actionButton('delete', character.id, t('remove')));
      card.append(swatch, details, actions);
      cards.append(card);
    }
    saveButton.textContent = t(editingId ? 'save' : 'create');
  }
  function resetForm(): void {
    editingId = null;
    form.reset();
    for (const name of ['hair','outfit','accessory','eye','head']) field(name).value = '0';
    cancelButton.hidden = true;
    saveButton.textContent = t('create');
    updateLivePreview();
  }
  function fillForm(character: PlayerCharacter): void {
    editingId = character.id;
    field('name').value = character.name;
    field('concept').value = character.concept;
    field('bio').value = character.bio;
    field('traits').value = character.personality.traits.join(', ');
    field('hobbies').value = character.personality.hobbies.join(', ');
    field('likes').value = character.personality.likes.join(', ');
    field('dislikes').value = character.personality.dislikes.join(', ');
    field('background').value = character.background;
    field('greeting').value = character.greeting;
    field('bodyBase').value = character.appearance.bodyBase;
    for (const name of ['hair','outfit','accessory','eye','head'] as const) {
      field(name).value = String(character.appearance.style[name]);
    }
    field('skin').value = hex(character.appearance.palette.skin);
    field('hairColour').value = hex(character.appearance.palette.hair);
    field('outfitColour').value = hex(character.appearance.palette.outfit);
    field('trim').value = hex(character.appearance.palette.trim);
    field('accent').value = hex(character.appearance.palette.accent);
    updateLivePreview();
    cancelButton.hidden = false;
    saveButton.textContent = t('save');
    field('name').focus();
  }
  function saveCharacter(event: SubmitEvent): void {
    event.preventDefault();
    try {
      const current = readSave();
      const draft = parsePlayerCharacterDraft(JSON.stringify({
        schemaVersion: 1,
        name: field('name').value,
        bio: field('bio').value,
        concept: field('concept').value,
        appearance: {
          bodyBase: field('bodyBase').value,
          palette: {
            skin: rgb(field('skin').value),
            hair: rgb(field('hairColour').value),
            outfit: rgb(field('outfitColour').value),
            trim: rgb(field('trim').value),
            accent: rgb(field('accent').value)
          },
          style: {
            hair: Number(field('hair').value),
            outfit: Number(field('outfit').value),
            accessory: Number(field('accessory').value),
            eye: Number(field('eye').value),
            head: Number(field('head').value)
          }
        },
        personality: {
          traits: field('traits').value.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 6),
          hobbies: field('hobbies').value.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 8),
          likes: field('likes').value.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 8),
          dislikes: field('dislikes').value.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 8)
        },
        background: field('background').value,
        greeting: field('greeting').value
      }));
      const id = editingId ?? newId();
      const character = confirmPlayerCharacterDraft(draft, id);
      const previous = current.playerCharacters.characters;
      if (!editingId && previous.length >= 3) {
        setStatus('limit', true);
        return;
      }
      const characters = previous.filter((entry) => entry.id !== id).concat(character);
      const activeId = current.activePlayerCharacterId ?? id;
      // Player identity and uploaded avatar are separate from a playable character.
      // Never overwrite either while saving or selecting a character.
      updatePlayerSave(window.localStorage, {
        playerCharacters: { schemaVersion: 1, characters },
        activePlayerCharacterId: activeId
      });
      resetForm();
      renderCards();
      setStatus('saved');
    } catch {
      setStatus('error', true);
    }
  }

  cards.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>('button[data-action][data-id]');
    if (!button?.dataset.id || !button.dataset.action) return;
    try {
      const current = readSave();
      const character = current.playerCharacters.characters.find((entry) => entry.id === button.dataset.id);
      if (!character) return;
      if (button.dataset.action === 'edit') {
        fillForm(character);
        return;
      }
      if (button.dataset.action === 'use') {
        updatePlayerSave(window.localStorage, {
          activePlayerCharacterId: character.id
        });
        renderCards();
        setStatus('selected');
        return;
      }
      if (button.dataset.action === 'delete') {
        if (!window.confirm(t('deleteConfirm'))) return;
        const characters = current.playerCharacters.characters.filter((entry) => entry.id !== character.id);
        const removingActive = current.activePlayerCharacterId === character.id;
        updatePlayerSave(window.localStorage, {
          playerCharacters: { schemaVersion: 1, characters },
          activePlayerCharacterId: removingActive ? null : current.activePlayerCharacterId
        });
        if (editingId === character.id) resetForm();
        renderCards();
        setStatus('deleted');
      }
    } catch {
      setStatus('error', true);
    }
  });

  form.addEventListener('submit', saveCharacter);
  conceptDraftButton.addEventListener('click', applyConceptDraft);
  form.addEventListener('input', updateLivePreview);
  form.addEventListener('change', updateLivePreview);
  cancelButton.addEventListener('click', () => {
    resetForm();
    renderCards();
  });
  query<HTMLButtonElement>('#player-character-new').addEventListener('click', () => {
    resetForm();
    field('name').focus();
    renderCards();
  });
  window.addEventListener('astrix:play-language', () => {
    applyCopy();
    renderCards();
    updateLivePreview();
  });
  applyCopy();
  resetForm();
  renderCards();
}
