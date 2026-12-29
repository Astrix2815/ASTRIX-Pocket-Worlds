import { getAstrixArcadeWebClient } from "./auth-client";
import type {
  AstrixArcadeDifficulty,
  AstrixArcadeGame,
  AstrixArcadeWebControl,
  AstrixArcadeWebModal,
  AstrixArcadeWebSession
} from "./astrix-arcade-bridge";
import { getSavedAppLanguage, type AppLanguage } from "./language";

interface ArcadeCopy {
  title: string;
  caption: string;
  start: string;
  resume: string;
  ready: string;
  starting: string;
  resuming: string;
  sending: string;
  signedOut: string;
  noRun: string;
  completed: string;
  abandoned: string;
  submit: string;
  sessionSaved: string;
  footnote: string;
}
const COPY: Readonly<Record<AppLanguage, ArcadeCopy>> = {
  en: {
    title: "Play in Pocket Worlds", caption: "The official ASTRIX Python game engine",
    start: "Start here", resume: "Resume saved run",
    ready: "Start a real ASTRIX Arcade session or resume your saved run.",
    starting: "Creating your official ASTRIX session…", resuming: "Loading your saved session…",
    sending: "Sending action to ASTRIX…", signedOut: "Sign in to Pocket Worlds and link your ASTRIX Discord account first.",
    noRun: "No active Arcade run was found. Start a new challenge.",
    completed: "Challenge completed by ASTRIX.", abandoned: "This run was returned to the Arcade hub. No score was submitted.",
    submit: "Submit", sessionSaved: "Your run is saved by ASTRIX Bot.",
    footnote: "The Python engine validates every puzzle, retry, hint and result. Pocket Worlds never calculates scores or awards AP."
  },
  vi: {
    title: "Chơi ngay trong Pocket Worlds", caption: "Engine Python chính thức của ASTRIX",
    start: "Bắt đầu tại đây", resume: "Tiếp tục phiên đã lưu",
    ready: "Bắt đầu phiên Astral Arcade thật hoặc tiếp tục phiên đang lưu.",
    starting: "Đang tạo phiên chính thức với ASTRIX…", resuming: "Đang tải phiên đã lưu…",
    sending: "Đang gửi thao tác tới ASTRIX…", signedOut: "Hãy đăng nhập Pocket Worlds và liên kết tài khoản Discord ASTRIX trước.",
    noRun: "Không tìm thấy phiên Arcade đang hoạt động. Hãy bắt đầu thử thách mới.",
    completed: "Thử thách đã được ASTRIX xác nhận hoàn tất.", abandoned: "Phiên đã quay về Arcade Hub. Không có điểm nào được gửi.",
    submit: "Gửi đáp án", sessionSaved: "ASTRIX Bot đang lưu tiến trình phiên chơi.",
    footnote: "Engine Python xác thực mọi câu đố, lần thử, gợi ý và kết quả. Pocket Worlds không tự tính điểm hoặc cấp AP."
  },
  ja: {
    title: "Pocket Worldsでプレイ", caption: "公式ASTRIX Pythonゲームエンジン",
    start: "ここで開始", resume: "保存済みセッションを再開",
    ready: "公式ASTRIX Arcadeを開始するか、保存済みセッションを再開します。",
    starting: "ASTRIXセッションを作成しています…", resuming: "保存済みセッションを読み込んでいます…",
    sending: "ASTRIXへ操作を送信しています…", signedOut: "先にPocket Worldsへログインし、ASTRIX Discordアカウントを連携してください。",
    noRun: "進行中のArcadeセッションはありません。新しいチャレンジを開始してください。",
    completed: "ASTRIXがチャレンジ完了を確認しました。", abandoned: "Arcade Hubへ戻りました。スコアは送信されていません。",
    submit: "送信", sessionSaved: "セッションの進行状況はASTRIX Botに保存されます。",
    footnote: "Pythonエンジンがすべての問題、再挑戦、ヒント、結果を検証します。Pocket Worldsはスコア計算やAP付与を行いません。"
  },
  "zh-CN": {
    title: "在 Pocket Worlds 中游玩", caption: "官方 ASTRIX Python 游戏引擎",
    start: "在此开始", resume: "继续已保存的会话",
    ready: "开始真正的 ASTRIX Arcade 会话，或继续已保存的进度。",
    starting: "正在创建 ASTRIX 正式会话…", resuming: "正在载入已保存的会话…",
    sending: "正在向 ASTRIX 发送操作…", signedOut: "请先登录 Pocket Worlds 并关联 ASTRIX Discord 账号。",
    noRun: "没有找到正在进行的 Arcade 会话。请开始新的挑战。",
    completed: "ASTRIX 已确认挑战完成。", abandoned: "已返回 Arcade Hub。未提交分数。",
    submit: "提交", sessionSaved: "会话进度由 ASTRIX Bot 保存。",
    footnote: "Python 引擎负责验证每道谜题、重试、提示和结果。Pocket Worlds 不会自行计算分数或发放 AP。"
  },
  hi: {
    title: "Pocket Worlds में खेलें", caption: "आधिकारिक ASTRIX Python गेम इंजन",
    start: "यहीं शुरू करें", resume: "सहेजा गया रन फिर शुरू करें",
    ready: "असली ASTRIX Arcade session शुरू करें या सहेजी गई प्रगति जारी रखें।",
    starting: "आधिकारिक ASTRIX session बनाया जा रहा है…", resuming: "सहेजा गया session लोड हो रहा है…",
    sending: "कार्रवाई ASTRIX को भेजी जा रही है…", signedOut: "पहले Pocket Worlds में साइन इन करें और ASTRIX Discord खाता लिंक करें।",
    noRun: "कोई सक्रिय Arcade रन नहीं मिला। नया चैलेंज शुरू करें।",
    completed: "ASTRIX ने चैलेंज पूरा होने की पुष्टि की।", abandoned: "Arcade Hub पर लौट आया। कोई स्कोर सबमिट नहीं हुआ।",
    submit: "जमा करें", sessionSaved: "आपका session ASTRIX Bot द्वारा सहेजा जाता है।",
    footnote: "Python इंजन हर पहेली, दोबारा प्रयास, संकेत और परिणाम सत्यापित करता है। Pocket Worlds स्कोर या AP नहीं बनाता।"
  },
  ko: {
    title: "Pocket Worlds에서 플레이", caption: "공식 ASTRIX Python 게임 엔진",
    start: "여기서 시작", resume: "저장된 실행 재개",
    ready: "실제 ASTRIX Arcade 세션을 시작하거나 저장된 진행 상황을 이어가세요.",
    starting: "공식 ASTRIX 세션을 만드는 중…", resuming: "저장된 세션을 불러오는 중…",
    sending: "ASTRIX에 동작을 전송하는 중…", signedOut: "먼저 Pocket Worlds에 로그인하고 ASTRIX Discord 계정을 연결하세요.",
    noRun: "활성 Arcade 세션이 없습니다. 새 도전을 시작하세요.",
    completed: "ASTRIX가 도전 완료를 확인했습니다.", abandoned: "Arcade Hub로 돌아갔습니다. 점수는 제출되지 않았습니다.",
    submit: "제출", sessionSaved: "세션 진행 상황은 ASTRIX Bot에 저장됩니다.",
    footnote: "Python 엔진이 모든 퍼즐, 재시도, 힌트와 결과를 검증합니다. Pocket Worlds는 점수 계산이나 AP 지급을 하지 않습니다."
  }
};

const openButton = document.querySelector<HTMLButtonElement>("#play-astrix-arcade-open");
const gameSelect = document.querySelector<HTMLSelectElement>("#astrix-arcade-game");
const difficultySelect = document.querySelector<HTMLSelectElement>("#astrix-arcade-difficulty");
const startButton = document.querySelector<HTMLButtonElement>("#astrix-arcade-start");
const resumeButton = document.querySelector<HTMLButtonElement>("#astrix-arcade-resume");
const heading = document.querySelector<HTMLElement>("#astrix-arcade-embedded-title");
const caption = document.querySelector<HTMLElement>("#astrix-arcade-embedded-caption");
const engineState = document.querySelector<HTMLElement>("#astrix-arcade-engine-state");
const status = document.querySelector<HTMLElement>("#astrix-arcade-embedded-status");
const sessionPanel = document.querySelector<HTMLElement>("#astrix-arcade-session");
const progress = document.querySelector<HTMLElement>("#astrix-arcade-session-progress");
const sessionDifficulty = document.querySelector<HTMLElement>("#astrix-arcade-session-difficulty");
const sessionTitle = document.querySelector<HTMLElement>("#astrix-arcade-session-title");
const description = document.querySelector<HTMLElement>("#astrix-arcade-session-description");
const controls = document.querySelector<HTMLElement>("#astrix-arcade-session-controls");
const answerForm = document.querySelector<HTMLFormElement>("#astrix-arcade-answer-form");
const answerTitle = document.querySelector<HTMLElement>("#astrix-arcade-answer-title");
const answerFields = document.querySelector<HTMLElement>("#astrix-arcade-answer-fields");
const answerSubmit = document.querySelector<HTMLButtonElement>("#astrix-arcade-answer-submit");
const resultPanel = document.querySelector<HTMLElement>("#astrix-arcade-session-result");
const footnote = document.querySelector<HTMLElement>(".play-astrix-arcade-session-footnote");

let activeSession: AstrixArcadeWebSession | null = null;
let activeModal: AstrixArcadeWebModal | null = null;
let busy = false;

function copy(): ArcadeCopy { return COPY[getSavedAppLanguage()]; }
function setStatus(message: string, error = false): void {
  if (status) {
    status.textContent = message;
    status.dataset.state = error ? "error" : "ready";
  }
  if (engineState) {
    engineState.textContent = error ? "Attention" : busy ? "Processing" : activeSession?.finished ? "Complete" : activeSession ? "Live" : "Ready";
    engineState.dataset.state = error ? "error" : activeSession?.finished ? "success" : "ready";
  }
}
function setBusy(value: boolean, message?: string): void {
  busy = value;
  if (startButton) startButton.disabled = value;
  if (resumeButton) resumeButton.disabled = value;
  if (answerSubmit) answerSubmit.disabled = value;
  if (message) setStatus(message);
  if (engineState) engineState.textContent = value ? "Processing" : activeSession?.finished ? "Complete" : activeSession ? "Live" : "Ready";
}
function styleButton(button: HTMLButtonElement, style = 2): void {
  button.className = "astrix-arcade-control";
  if (style === 1) button.classList.add("is-primary");
  else if (style === 3) button.classList.add("is-success");
  else if (style === 4) button.classList.add("is-danger");
}
function renderModal(modal: AstrixArcadeWebModal | null | undefined): void {
  activeModal = modal ?? null;
  if (!answerForm || !answerFields) return;
  answerFields.replaceChildren();
  answerForm.hidden = !activeModal;
  if (!activeModal) return;
  if (answerTitle) answerTitle.textContent = activeModal.title || (activeModal.type === "answer" ? "Your answer" : "Cipher Key Lab");
  for (const field of activeModal.fields) {
    const label = document.createElement("label");
    label.className = "play-astrix-arcade-answer-field";
    label.textContent = field.label;
    const input = document.createElement("input");
    input.name = field.id;
    input.type = "text";
    input.maxLength = Math.min(200, Math.max(1, field.maxLength));
    input.required = field.required;
    input.autocomplete = "off";
    input.spellcheck = false;
    if (field.id === "answer") input.placeholder = "Enter the answer only";
    else if (field.id === "key") input.placeholder = "Recovered key";
    else input.placeholder = "2, 3 or 4";
    label.append(input);
    answerFields.append(label);
  }
}
function renderControls(session: AstrixArcadeWebSession): void {
  if (!controls) return;
  controls.replaceChildren();
  for (const control of session.controls ?? []) {
    if (control.type === "button") {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = control.label ?? "Continue";
      button.disabled = control.disabled || busy;
      styleButton(button, control.style);
      button.addEventListener("click", () => void sendControl(session, control, []));
      controls.append(button);
      continue;
    }
    const wrapper = document.createElement("label");
    wrapper.className = "play-astrix-arcade-choice";
    wrapper.append(document.createTextNode(control.placeholder ?? "Choose an option"));
    const select = document.createElement("select");
    select.disabled = control.disabled || busy;
    select.required = (control.minValues ?? 1) > 0;
    for (const option of control.options ?? []) {
      const node = document.createElement("option");
      node.value = option.value;
      node.textContent = option.label;
      node.selected = Boolean(option.default);
      if (option.description) node.title = option.description;
      select.append(node);
    }
    select.addEventListener("change", () => {
      if (!select.value || busy) return;
      void sendControl(session, control, [select.value]);
    });
    wrapper.append(select);
    controls.append(wrapper);
  }
}
function renderSession(session: AstrixArcadeWebSession): void {
  activeSession = session;
  if (sessionPanel) sessionPanel.hidden = false;
  if (sessionDifficulty) sessionDifficulty.textContent = session.difficulty.toUpperCase();
  if (sessionTitle) {
    sessionTitle.textContent = session.finished
      ? (session.state === "abandoned" ? copy().abandoned : (session.resultTitle || copy().completed))
      : (session.title || "ASTRIX Arcade");
  }
  if (progress) {
    const done = session.progress?.completed ?? session.summary?.encounters_completed ?? 0;
    const total = session.progress?.total ?? session.summary?.encounters_total ?? 0;
    progress.textContent = session.finished ? (String(done) + " / " + String(total) + " encounters")
      : ("Encounter " + String(Math.min(done + 1, total)) + " / " + String(total));
  }
  if (description) description.textContent = session.finished ? "" : (session.description ?? "");
  renderControls(session);
  renderModal(session.modal);
  if (resultPanel) {
    resultPanel.hidden = !session.finished;
    resultPanel.textContent = "";
    if (session.finished) {
      if (session.resultText) resultPanel.textContent = session.resultText;
      else if (session.state === "abandoned") resultPanel.textContent = copy().abandoned;
      else {
        const summary = session.summary;
        resultPanel.textContent = summary
          ? ("Correct " + String(summary.correct_answers ?? 0) + "/" + String(summary.encounters_total ?? 0) +
            " · Attempts " + String(summary.attempts ?? 0) + " · Score " + String(summary.performance_score ?? 0))
          : copy().completed;
      }
    }
  }
  if (session.finished) {
    controls?.replaceChildren();
    renderModal(null);
    setStatus(session.state === "abandoned" ? copy().abandoned : copy().completed);
  } else {
    setStatus(copy().sessionSaved);
  }
  const notices = session.notices?.filter((notice) => notice.content) ?? [];
  const lastNotice = notices.length ? notices[notices.length - 1] : null;
  if (lastNotice) setStatus(lastNotice.content);
}
async function sendControl(session: AstrixArcadeWebSession, control: AstrixArcadeWebControl, values: readonly string[]): Promise<void> {
  if (busy) return;
  setBusy(true, copy().sending);
  try {
    const next = await getAstrixArcadeWebClient().control(session.runId, control.id, values);
    renderSession(next);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "ASTRIX Arcade action failed.", true);
  } finally {
    setBusy(false);
    if (activeSession) renderSession(activeSession);
  }
}
async function startSession(): Promise<void> {
  if (busy || !gameSelect || !difficultySelect) return;
  setBusy(true, copy().starting);
  try {
    const session = await getAstrixArcadeWebClient().start(
      gameSelect.value as AstrixArcadeGame,
      difficultySelect.value as AstrixArcadeDifficulty
    );
    renderSession(session);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "ASTRIX Arcade could not start.", true);
    if (error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "AUTH_REQUIRED") {
      document.querySelector<HTMLDialogElement>("#account-dialog")?.showModal();
    }
  } finally {
    setBusy(false);
  }
}
async function resumeSession(): Promise<void> {
  if (busy) return;
  setBusy(true, copy().resuming);
  try {
    const session = await getAstrixArcadeWebClient().resume();
    renderSession(session);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : copy().noRun, true);
  } finally {
    setBusy(false);
  }
}
function renderCopy(): void {
  const c = copy();
  if (heading) heading.textContent = c.title;
  if (caption) caption.textContent = c.caption;
  if (startButton) startButton.textContent = c.start;
  if (resumeButton) resumeButton.textContent = c.resume;
  if (answerSubmit) answerSubmit.textContent = c.submit;
  if (footnote) footnote.textContent = c.footnote;
}
startButton?.addEventListener("click", () => void startSession());
resumeButton?.addEventListener("click", () => void resumeSession());
answerForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!activeSession || !activeModal || busy) return;
  const values: Record<string, string> = {};
  for (const field of activeModal.fields) {
    const input = answerFields?.querySelector<HTMLInputElement>('input[name="' + field.id + '"]');
    if (input) values[field.id] = input.value.slice(0, field.maxLength);
  }
  if (activeModal.type === "answer" && !values.answer?.trim()) return;
  if (activeModal.type === "cipher-key" && !values.key?.trim()) return;
  setBusy(true, copy().sending);
  void getAstrixArcadeWebClient().submitModal(activeSession.runId, values).then(renderSession).catch((error) => {
    setStatus(error instanceof Error ? error.message : "ASTRIX Arcade answer could not be submitted.", true);
  }).finally(() => {
    setBusy(false);
    if (activeSession) renderSession(activeSession);
  });
});
openButton?.addEventListener("click", () => {
  renderCopy();
  if (!activeSession) setStatus(copy().ready);
});
window.addEventListener("astrix:play-language", renderCopy);
document.querySelector<HTMLSelectElement>("#app-language-select")?.addEventListener("change", renderCopy);
renderCopy();
