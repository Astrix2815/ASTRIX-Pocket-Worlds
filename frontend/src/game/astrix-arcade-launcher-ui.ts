import { getAstrixArcadeWebClient, linkDiscordAccount } from './auth-client';
import {
  AstrixArcadeWebApiError,
  type AstrixArcadeControl,
  type AstrixArcadeWebSession
} from './astrix-arcade-web';
import {
  ASTRIX_ARCADE_GAMES,
  type AstrixArcadeDifficulty,
  type AstrixArcadeGame
} from './astrix-arcade-bridge';
import { getSavedAppLanguage, type AppLanguage } from './language';

export const ASTRIX_DISCORD_BOT_PROFILE = 'https://discord.com/users/916666884201189376';
export const ASTRIX_ARCADE_COMMAND = '/arcade';
const DIFFICULTIES: readonly AstrixArcadeDifficulty[] = Object.freeze([
  'initiate', 'adept', 'expert', 'master', 'nightmare', 'impossible'
]);
type ArcadeCopy = {
  title:string; intro:string; game:string; difficulty:string; start:string; resume:string;
  openBot:string; copyCommand:string; copied:string; linkDiscord:string; linking:string;
  note:string; loading:string; noSession:string; encounter:string; completed:string;
  abandoned:string; submit:string; cancel:string; confirm:string; back:string;
  signIn:string; linkRequired:string; activeRun:string; commandFailure:string;
  fallback:string; summary:string; continueText:string; choose:string; correct:string; incorrect:string; attempts:string; score:string; openButton:string;
  games:Record<AstrixArcadeGame,string>;
  difficulties:Record<AstrixArcadeDifficulty,string>;
};
const COPY:Readonly<Record<AppLanguage,ArcadeCopy>>={
 en:{title:'Astral Arcade',intro:'Play the canonical ASTRIX Python Arcade here. The Bot owns every encounter, validation rule, checkpoint and reward.',game:'Game',difficulty:'Difficulty',start:'Start in Pocket Worlds',resume:'Resume active run',openBot:'Open ASTRIX Bot profile',copyCommand:'Copy /arcade command',copied:'Command copied. You can also play in Discord with /arcade.',linkDiscord:'Link Discord account',linking:'Opening Discord account linking…',note:'Your answers are checked by the ASTRIX Python engine. Pocket Worlds never calculates scores or grants AP.',loading:'Connecting to ASTRIX Arcade…',noSession:'No active run. Choose a game and difficulty to begin.',encounter:'Encounter',completed:'Run completed',abandoned:'Run ended',submit:'Submit',cancel:'Cancel',confirm:'Confirm selection',back:'Back to game list',signIn:'Sign in to Pocket Worlds before playing.',linkRequired:'Link your ASTRIX Discord account to play.',activeRun:'You already have an active run. Resuming it…',commandFailure:'Could not copy the command. Type /arcade in Discord.',fallback:'Play in Discord',summary:'ASTRIX result',continueText:"Continue",choose:"Choose",correct:"Correct",incorrect:"Incorrect",attempts:"Attempts",score:"Score",openButton:"Open Astral Arcade",games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'Initiate',adept:'Adept',expert:'Expert',master:'Master',nightmare:'Nightmare',impossible:'Impossible'}},
 vi:{title:'Astral Arcade',intro:'Chơi Astral Arcade Python chính thức của ASTRIX ngay tại đây. Bot quản lý lượt chơi, kiểm tra đáp án, checkpoint và phần thưởng.',game:'Trò chơi',difficulty:'Độ khó',start:'Chơi trong Pocket Worlds',resume:'Tiếp tục lượt đang chơi',openBot:'Mở hồ sơ ASTRIX Bot',copyCommand:'Sao chép lệnh /arcade',copied:'Đã sao chép lệnh. Bạn cũng có thể chơi trong Discord bằng /arcade.',linkDiscord:'Liên kết tài khoản Discord',linking:'Đang mở liên kết tài khoản Discord…',note:'Engine Python ASTRIX kiểm tra mọi câu trả lời. Pocket Worlds không tự tính điểm hoặc cấp AP.',loading:'Đang kết nối ASTRIX Arcade…',noSession:'Chưa có lượt chơi. Chọn trò chơi và độ khó để bắt đầu.',encounter:'Màn',completed:'Đã hoàn thành lượt chơi',abandoned:'Lượt chơi đã kết thúc',submit:'Gửi',cancel:'Hủy',confirm:'Xác nhận lựa chọn',back:'Trở về danh sách trò chơi',signIn:'Hãy đăng nhập Pocket Worlds trước khi chơi.',linkRequired:'Hãy liên kết Discord với tài khoản ASTRIX để chơi.',activeRun:'Bạn đang có một lượt chơi. Đang khôi phục…',commandFailure:'Không thể sao chép lệnh. Hãy nhập /arcade trong Discord.',fallback:'Chơi trong Discord',summary:'Kết quả ASTRIX',continueText:"Tiếp tục",choose:"Chọn",correct:"Đúng",incorrect:"Chưa đúng",attempts:"Lượt thử",score:"Điểm",openButton:"Mở Astral Arcade",games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'Khởi đầu',adept:'Tinh thông',expert:'Chuyên gia',master:'Bậc thầy',nightmare:'Ác mộng',impossible:'Bất khả thi'}},
 ja:{title:'Astral Arcade',intro:'ASTRIXの公式Python Arcadeをここでプレイできます。問題、判定、チェックポイント、報酬はBotが管理します。',game:'ゲーム',difficulty:'難易度',start:'Pocket Worldsで開始',resume:'プレイ中のセッションを再開',openBot:'ASTRIX Botプロフィール',copyCommand:'/arcade コマンドをコピー',copied:'コマンドをコピーしました。Discordで /arcade を使ってプレイすることもできます。',linkDiscord:'Discordアカウントをリンク',linking:'Discordアカウントのリンクを開いています…',note:'回答はASTRIXのPythonエンジンが判定します。Pocket WorldsがスコアやAPを付与することはありません。',loading:'ASTRIX Arcadeに接続中…',noSession:'アクティブなセッションはありません。ゲームと難易度を選んでください。',encounter:'エンカウント',completed:'セッション完了',abandoned:'セッション終了',submit:'送信',cancel:'キャンセル',confirm:'選択を確定',back:'ゲーム一覧に戻る',signIn:'プレイするにはPocket Worldsにログインしてください。',linkRequired:'プレイするにはASTRIX Discordアカウントをリンクしてください。',activeRun:'進行中のセッションがあります。再開しています…',commandFailure:'コピーできませんでした。Discordで /arcade と入力してください。',fallback:'Discordでプレイ',summary:'ASTRIXの結果',continueText:"続ける",choose:"選択",correct:"正解",incorrect:"不正解",attempts:"試行回数",score:"スコア",openButton:"Astral Arcadeを開く",games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'入門',adept:'熟練',expert:'上級',master:'マスター',nightmare:'ナイトメア',impossible:'不可能'}},
 'zh-CN':{title:'Astral Arcade',intro:'在此游玩 ASTRIX 官方 Python Arcade。Bot 负责所有关卡、答案验证、检查点和奖励。',game:'游戏',difficulty:'难度',start:'在 Pocket Worlds 中开始',resume:'继续当前挑战',openBot:'打开 ASTRIX Bot 资料',copyCommand:'复制 /arcade 命令',copied:'命令已复制。你也可以在 Discord 中使用 /arcade 游玩。',linkDiscord:'关联 Discord 账号',linking:'正在打开 Discord 账号关联…',note:'所有答案均由 ASTRIX Python 引擎验证。Pocket Worlds 不会自行计算分数或发放 AP。',loading:'正在连接 ASTRIX Arcade…',noSession:'当前没有进行中的挑战。请选择游戏和难度。',encounter:'关卡',completed:'挑战已完成',abandoned:'挑战已结束',submit:'提交',cancel:'取消',confirm:'确认选择',back:'返回游戏列表',signIn:'请先登录 Pocket Worlds。',linkRequired:'请先将 Discord 账号关联到 ASTRIX 账号。',activeRun:'检测到进行中的挑战，正在恢复…',commandFailure:'无法复制命令。请在 Discord 中输入 /arcade。',fallback:'在 Discord 中游玩',summary:'ASTRIX 结果',continueText:"继续",choose:"选择",correct:"正确",incorrect:"错误",attempts:"尝试次数",score:"分数",openButton:"打开 Astral Arcade",games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'入门',adept:'熟练',expert:'专家',master:'大师',nightmare:'噩梦',impossible:'不可能'}},
 hi:{title:'Astral Arcade',intro:'यहाँ आधिकारिक ASTRIX Python Arcade खेलें। Bot हर encounter, उत्तर जाँच, checkpoint और पुरस्कार नियंत्रित करता है।',game:'गेम',difficulty:'कठिनाई',start:'Pocket Worlds में शुरू करें',resume:'चल रहा गेम फिर शुरू करें',openBot:'ASTRIX Bot प्रोफ़ाइल खोलें',copyCommand:'/arcade कमांड कॉपी करें',copied:'कमांड कॉपी हो गया। Discord में /arcade से भी खेल सकते हैं।',linkDiscord:'Discord खाता लिंक करें',linking:'Discord खाता लिंक खोला जा रहा है…',note:'हर उत्तर ASTRIX Python इंजन जाँचता है। Pocket Worlds स्वयं स्कोर या AP नहीं देता।',loading:'ASTRIX Arcade से जुड़ रहे हैं…',noSession:'कोई सक्रिय गेम नहीं है। शुरू करने के लिए गेम और कठिनाई चुनें।',encounter:'चरण',completed:'गेम पूरा हुआ',abandoned:'गेम समाप्त',submit:'जमा करें',cancel:'रद्द करें',confirm:'चयन की पुष्टि करें',back:'गेम सूची पर लौटें',signIn:'खेलने से पहले Pocket Worlds में साइन इन करें।',linkRequired:'खेलने के लिए अपना ASTRIX Discord खाता लिंक करें।',activeRun:'एक सक्रिय गेम मिला। उसे फिर से खोला जा रहा है…',commandFailure:'कमांड कॉपी नहीं हुआ। Discord में /arcade टाइप करें।',fallback:'Discord में खेलें',summary:'ASTRIX परिणाम',continueText:"जारी रखें",choose:"चुनें",correct:"सही",incorrect:"गलत",attempts:"प्रयास",score:"स्कोर",openButton:"Astral Arcade खोलें",games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'शुरुआती',adept:'कुशल',expert:'विशेषज्ञ',master:'मास्टर',nightmare:'दुःस्वप्न',impossible:'असंभव'}},
 ko:{title:'Astral Arcade',intro:'여기에서 ASTRIX 공식 Python Arcade를 플레이하세요. Bot이 모든 encounter, 답안 검증, 체크포인트와 보상을 관리합니다.',game:'게임',difficulty:'난이도',start:'Pocket Worlds에서 시작',resume:'진행 중인 게임 이어하기',openBot:'ASTRIX Bot 프로필 열기',copyCommand:'/arcade 명령 복사',copied:'명령을 복사했습니다. Discord에서 /arcade로 플레이할 수도 있습니다.',linkDiscord:'Discord 계정 연결',linking:'Discord 계정 연결을 여는 중…',note:'모든 답안은 ASTRIX Python 엔진이 검증합니다. Pocket Worlds는 점수나 AP를 직접 지급하지 않습니다.',loading:'ASTRIX Arcade에 연결하는 중…',noSession:'진행 중인 게임이 없습니다. 게임과 난이도를 선택하세요.',encounter:'단계',completed:'게임 완료',abandoned:'게임 종료',submit:'제출',cancel:'취소',confirm:'선택 확인',back:'게임 목록으로 돌아가기',signIn:'플레이하려면 Pocket Worlds에 로그인하세요.',linkRequired:'플레이하려면 ASTRIX Discord 계정을 연결하세요.',activeRun:'진행 중인 게임을 찾았습니다. 복원하는 중…',commandFailure:'명령을 복사하지 못했습니다. Discord에서 /arcade를 입력하세요.',fallback:'Discord에서 플레이',summary:'ASTRIX 결과',continueText:"계속",choose:"선택",correct:"정답",incorrect:"오답",attempts:"시도 횟수",score:"점수",openButton:"Astral Arcade 열기",games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'입문',adept:'숙련',expert:'전문가',master:'마스터',nightmare:'악몽',impossible:'불가능'}}
};

function option(value:string,label:string):HTMLOptionElement {
  const element=document.createElement('option');
  element.value=value;
  element.textContent=label;
  return element;
}
const dialog=document.querySelector<HTMLDialogElement>('#play-astrix-arcade-dialog');
const title=document.querySelector<HTMLElement>('#astrix-arcade-title');
const intro=document.querySelector<HTMLElement>('#astrix-arcade-intro');
const launch=document.querySelector<HTMLElement>('#astrix-arcade-launch');
const gameSelect=document.querySelector<HTMLSelectElement>('#astrix-arcade-game');
const difficultySelect=document.querySelector<HTMLSelectElement>('#astrix-arcade-difficulty');
const startButton=document.querySelector<HTMLButtonElement>('#astrix-arcade-start');
const linkButton=document.querySelector<HTMLButtonElement>('#astrix-arcade-link-discord');
const openButton=document.querySelector<HTMLButtonElement>('#play-astrix-arcade-open');
const openLink=document.querySelector<HTMLAnchorElement>('#astrix-arcade-open-bot');
const copyButton=document.querySelector<HTMLButtonElement>('#astrix-arcade-copy-command');
const sessionPanel=document.querySelector<HTMLElement>('#astrix-arcade-session');
const progress=document.querySelector<HTMLElement>('#astrix-arcade-progress');
const sessionTitle=document.querySelector<HTMLElement>('#astrix-arcade-session-title');
const description=document.querySelector<HTMLElement>('#astrix-arcade-session-description');
const controls=document.querySelector<HTMLElement>('#astrix-arcade-controls');
const modalForm=document.querySelector<HTMLFormElement>('#astrix-arcade-modal-form');
const modalFields=document.querySelector<HTMLElement>('#astrix-arcade-modal-fields');
const modalSubmit=document.querySelector<HTMLButtonElement>('#astrix-arcade-modal-submit');
const modalCancel=document.querySelector<HTMLButtonElement>('#astrix-arcade-modal-cancel');
const summary=document.querySelector<HTMLElement>('#astrix-arcade-summary');
const status=document.querySelector<HTMLElement>('#astrix-arcade-status');
const note=document.querySelector<HTMLElement>('#astrix-arcade-note');
const close=document.querySelector<HTMLButtonElement>('#astrix-arcade-close');
const back=document.querySelector<HTMLButtonElement>('#astrix-arcade-back');

let activeSession:AstrixArcadeWebSession|null=null;
let busy=false;
let currentModalValues:Record<string,HTMLInputElement|HTMLTextAreaElement>={};
export function getArcadeCopy(language:AppLanguage):ArcadeCopy { return COPY[language] ?? COPY.en; }
const copy=()=>getArcadeCopy(getSavedAppLanguage());
const setStatus=(message:string,error=false)=>{
  if(!status)return;
  status.textContent=message;
  status.dataset.state=error?'error':'ready';
};
function setBusy(value:boolean):void {
  busy=value;
  if(startButton)startButton.disabled=value;
  if(gameSelect)gameSelect.disabled=value;
  if(difficultySelect)difficultySelect.disabled=value;
  if(linkButton)linkButton.disabled=value;
  if(copyButton)copyButton.disabled=value;
  if(controls)controls.querySelectorAll<HTMLButtonElement|HTMLSelectElement>('button,select').forEach((node)=>{node.disabled=value||node.dataset.serverDisabled==='true';});
  if(modalSubmit)modalSubmit.disabled=value;
}
function renderLaunch():void {
  if(launch)launch.hidden=false;
  if(sessionPanel)sessionPanel.hidden=true;
  if(modalForm)modalForm.hidden=true;
  if(summary)summary.hidden=true;
  if(startButton)startButton.textContent=activeSession&&!activeSession.finished?copy().resume:copy().start;
  if(linkButton)linkButton.hidden=false;
}
function button(label:string,className:string,onClick:()=>void):HTMLButtonElement {
  const item=document.createElement('button');
  item.type='button';
  item.className=className;
  item.textContent=label;
  item.addEventListener('click',onClick);
  return item;
}
function renderModal(session:AstrixArcadeWebSession):void {
  const modal=session.modal;
  if(!modal||!modalForm||!modalFields)return;
  modalFields.replaceChildren();
  currentModalValues={};
  for(const field of modal.fields){
    const label=document.createElement('label');
    label.className='astrix-arcade-field';
    label.textContent=field.label;
    const control=field.id==='answer'?document.createElement('textarea'):document.createElement('input');
    if(control instanceof HTMLTextAreaElement)control.rows=4;
    else control.type='text';
    control.name=field.id;
    control.required=field.required;
    control.maxLength=field.maxLength;
    control.autocomplete='off';
    label.append(control);
    modalFields.append(label);
    currentModalValues[field.id]=control;
  }
  if(modalSubmit)modalSubmit.textContent=copy().submit;
  if(modalCancel)modalCancel.textContent=copy().cancel;
  modalForm.hidden=false;
}
function submitControl(session:AstrixArcadeWebSession,control:AstrixArcadeControl,values:string[]=[]):void {
  if(busy)return;
  setBusy(true);
  setStatus(copy().loading);
  void getAstrixArcadeWebClient().act({
    runId:session.runId,type:'control',actionId:control.id,values
  }).then(renderSession).catch(handleError).finally(()=>setBusy(false));
}
function renderControls(session:AstrixArcadeWebSession):void {
  if(!controls)return;
  controls.replaceChildren();
  if(modalForm)modalForm.hidden=true;
  for(const control of session.controls){
    if(control.disabled)continue;
    if(control.type==='button'){
      const tone=control.style===1?'primary':control.style===3?'success':control.style===4?'danger':'quiet';
      const item=button(control.label??copy().continueText,'button button-'+tone,()=>submitControl(session,control));
      item.dataset.arcadeAction=control.id;
      item.dataset.serverDisabled='false';
      controls.append(item);
    }else{
      const row=document.createElement('div');
      row.className='astrix-arcade-select-action';
      const select=document.createElement('select');
      select.className='cloud-world-select';
      select.dataset.serverDisabled='false';
      select.setAttribute('aria-label',control.placeholder??copy().choose);
      select.multiple=(control.maxValues??1)>1;
      for(const optionValue of control.options??[]){
        const entry=option(optionValue.value,optionValue.description?optionValue.label+' — '+optionValue.description:optionValue.label);
        entry.selected=Boolean(optionValue.default);
        select.append(entry);
      }
      if(!select.multiple){
        select.addEventListener('change',()=>submitControl(session,control,[select.value]));
      }else{
        const confirm=button(copy().confirm,'button button-primary',()=>{
          const values=Array.from(select.selectedOptions).map((entry)=>entry.value);
          if(values.length<(control.minValues??1)){
            setStatus(copy().confirm,true);
            return;
          }
          submitControl(session,control,values);
        });
        confirm.dataset.serverDisabled='false';
        row.append(select,confirm);
        controls.append(row);
        continue;
      }
      row.append(select);
      controls.append(row);
    }
  }
  if(session.modal)renderModal(session);
}
function renderSession(session:AstrixArcadeWebSession):void {
  activeSession=session;
  if(launch)launch.hidden=true;
  if(sessionPanel)sessionPanel.hidden=false;
  if(sessionTitle)sessionTitle.textContent=session.finished
    ?(session.state==='completed'?copy().completed:copy().abandoned)
    :(session.title??copy().title);
  if(progress)progress.textContent=session.finished
    ?(session.state==='completed'?copy().completed:copy().abandoned)
    :copy().encounter+' '+String((session.progress?.index??0)+1)+' / '+String(session.progress?.total??0);
  if(description)description.textContent=session.finished
    ?(session.resultText??'')
    :(session.description??'');
  if(summary){
    summary.replaceChildren();
    summary.hidden=!session.finished;
    if(session.finished){
      const heading=document.createElement('strong');
      heading.textContent=session.resultTitle??copy().summary;
      summary.append(heading);
      const raw=session.summary??{};
      const values=[
        ['correct_answers',copy().correct],['wrong_answers',copy().incorrect],['attempts',copy().attempts],['score',copy().score]
      ] as const;
      const metrics=values.flatMap(([key,label])=>{
        const value=raw[key];
        return typeof value==='number'&&Number.isFinite(value)
          ?[label+': '+String(value)]:[];
      });
      if(metrics.length){
        const details=document.createElement('p');
        details.textContent=metrics.join(' · ');
        summary.append(details);
      }
    }
  }
  renderControls(session);
  if(linkButton)linkButton.hidden=true;
  const notice=session.notices.at(-1)?.content;
  if(notice)setStatus(notice);
  else setStatus(session.finished?copy().completed:'');
  if(startButton)startButton.textContent=session.finished?copy().start:copy().resume;
}
function handleError(error:unknown):void {
  const message=error instanceof Error?error.message:'ASTRIX Arcade request failed.';
  const code=error instanceof AstrixArcadeWebApiError?error.code:undefined;
  if(code==='DISCORD_ACCOUNT_REQUIRED'){
    if(linkButton)linkButton.hidden=false;
    setStatus(copy().linkRequired,true);
    return;
  }
  if(code==='AUTH_REQUIRED'){
    document.querySelector<HTMLDialogElement>('#account-dialog')?.showModal();
    setStatus(copy().signIn,true);
    return;
  }
  if(code==='ACTIVE_SESSION'){
    setStatus(copy().activeRun);
    void getAstrixArcadeWebClient().getSession().then((session)=>{if(session)renderSession(session);}).catch((reason)=>setStatus(reason instanceof Error?reason.message:message,true));
    return;
  }
  setStatus(message,true);
}
async function loadSession():Promise<void> {
  setBusy(true);
  setStatus(copy().loading);
  try{
    const session=await getAstrixArcadeWebClient().getSession();
    activeSession=session;
    if(session)renderSession(session);
    else{
      renderLaunch();
      setStatus(copy().noSession);
    }
  }catch(error){handleError(error);}
  finally{setBusy(false);}
}
async function startOrResume():Promise<void> {
  if(busy)return;
  if(activeSession&&!activeSession.finished){
    renderSession(activeSession);
    return;
  }
  setBusy(true);
  setStatus(copy().loading);
  try{
    const session=await getAstrixArcadeWebClient().createSession({
      game:(gameSelect?.value??'memory') as AstrixArcadeGame,
      difficulty:(difficultySelect?.value??'adept') as AstrixArcadeDifficulty
    });
    renderSession(session);
  }catch(error){handleError(error);}
  finally{setBusy(false);}
}

if(openLink)openLink.href=ASTRIX_DISCORD_BOT_PROFILE;
openButton?.addEventListener('click',()=>{
  if(dialog&&!dialog.open)dialog.showModal();
  if(openButton)openButton.textContent=copy().openButton;
  if(title)title.textContent=copy().title;
  if(intro)intro.textContent=copy().intro;
  if(note)note.textContent=copy().note;
  if(gameSelect){
    const selected=gameSelect.value as AstrixArcadeGame;
    gameSelect.replaceChildren(...ASTRIX_ARCADE_GAMES.map(game=>option(game.id,copy().games[game.id])));
    if(ASTRIX_ARCADE_GAMES.some(game=>game.id===selected))gameSelect.value=selected;
  }
  if(difficultySelect){
    const selected=difficultySelect.value as AstrixArcadeDifficulty;
    difficultySelect.replaceChildren(...DIFFICULTIES.map(value=>option(value,copy().difficulties[value])));
    if(DIFFICULTIES.includes(selected))difficultySelect.value=selected;
  }
  const gameLabel=gameSelect?.parentElement;
  const difficultyLabel=difficultySelect?.parentElement;
  if(gameLabel?.firstChild)gameLabel.firstChild.textContent=copy().game;
  if(difficultyLabel?.firstChild)difficultyLabel.firstChild.textContent=copy().difficulty;
  if(startButton)startButton.textContent=copy().start;
  if(linkButton)linkButton.textContent=copy().linkDiscord;
  if(openLink)openLink.textContent=copy().openBot;
  if(copyButton)copyButton.textContent=copy().copyCommand;
  void loadSession();
});
startButton?.addEventListener('click',()=>void startOrResume());
back?.addEventListener('click',()=>{
  if(activeSession?.finished)activeSession=null;
  renderLaunch();
  setStatus(activeSession?copy().activeRun:copy().noSession);
});
linkButton?.addEventListener('click',async()=>{
  if(busy)return;
  setBusy(true);setStatus(copy().linking);
  try{await linkDiscordAccount();}
  catch(error){setStatus(error instanceof Error?error.message:copy().linkRequired,true);}
  finally{setBusy(false);}
});
copyButton?.addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(ASTRIX_ARCADE_COMMAND);setStatus(copy().copied);}
  catch{setStatus(copy().commandFailure,true);}
});
modalForm?.addEventListener('submit',(event)=>{
  event.preventDefault();
  if(!activeSession||!modalForm||busy)return;
  const values:Record<string,string>={};
  for(const [key,field] of Object.entries(currentModalValues)){
    const value=field.value.trim();
    if(field.required&&!value){field.focus();return;}
    values[key]=value;
  }
  setBusy(true);setStatus(copy().loading);
  void getAstrixArcadeWebClient().act({runId:activeSession.runId,type:'modal-submit',values})
    .then(renderSession).catch(handleError).finally(()=>setBusy(false));
});
modalCancel?.addEventListener('click',()=>{
  if(modalForm)modalForm.hidden=true;
  if(activeSession)renderControls(activeSession);
});
close?.addEventListener('click',()=>dialog?.close());
dialog?.addEventListener('click',(event)=>{if(event.target===dialog)dialog.close();});
window.addEventListener('astrix:play-language',()=>{
  if(dialog?.open){
    if(title)title.textContent=copy().title;
    if(intro)intro.textContent=copy().intro;
    if(note)note.textContent=copy().note;
    if(linkButton)linkButton.textContent=copy().linkDiscord;
  }
});
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change',()=>{
  if(openButton)openButton.textContent=copy().openButton;
  if(dialog?.open){
    if(title)title.textContent=copy().title;
    if(intro)intro.textContent=copy().intro;
    if(note)note.textContent=copy().note;
  }
});
