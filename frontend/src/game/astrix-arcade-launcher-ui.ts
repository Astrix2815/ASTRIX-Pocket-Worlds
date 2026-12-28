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
const COPY:Readonly<Record<AppLanguage,{
 title:string;intro:string;game:string;difficulty:string;open:string;copy:string;copied:string;
 note:string;games:Record<AstrixArcadeGame,string>;
 difficulties:Record<AstrixArcadeDifficulty,string>;
}>>={
 en:{title:'Astral Arcade',intro:'Launch the real ASTRIX Bot Arcade. The same Python session engine, anti-repeat rules, daily AP caps and rewards remain authoritative in Discord.',game:'Choose a game',difficulty:'Difficulty',open:'Open ASTRIX Bot profile',copy:'Copy /arcade command',copied:'Command copied. In a server where ASTRIX is installed, run /arcade and choose the same game and difficulty.',note:'This is a safe launcher, not an embedded web game. Your selections here are a reminder only; no session, score or reward is created in Pocket Worlds. ASTRIX Discord validates every encounter and AP award.',games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'Initiate',adept:'Adept',expert:'Expert',master:'Master',nightmare:'Nightmare',impossible:'Impossible'}},
 vi:{title:'Astral Arcade',intro:'Mở Astral Arcade thật của ASTRIX Bot. Engine phiên Python, luật chống lặp, giới hạn AP ngày và phần thưởng vẫn do Discord xác thực.',game:'Chọn trò chơi',difficulty:'Độ khó',open:'Mở hồ sơ ASTRIX Bot',copy:'Sao chép lệnh /arcade',copied:'Đã sao chép lệnh. Trong máy chủ đã thêm ASTRIX, chạy /arcade rồi chọn trò chơi và độ khó tương ứng.',note:'Đây là trình mở chính thức, không phải game web nhúng. Lựa chọn ở đây chỉ để ghi nhớ; Pocket Worlds không tạo phiên, điểm hay phần thưởng. ASTRIX Discord xác thực từng lượt và AP.',games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'Khởi đầu',adept:'Tinh thông',expert:'Chuyên gia',master:'Bậc thầy',nightmare:'Ác mộng',impossible:'Bất khả thi'}},
 ja:{title:'Astral Arcade',intro:'本物のASTRIX Bot Arcadeを起動します。Pythonセッションエンジン、重複防止、日次AP上限、報酬はDiscord側が管理します。',game:'ゲームを選択',difficulty:'難易度',open:'ASTRIX Botプロフィールを開く',copy:'/arcade コマンドをコピー',copied:'コマンドをコピーしました。ASTRIXが導入されたサーバーで /arcade を実行し、同じゲームと難易度を選択してください。',note:'これは安全なランチャーであり、Webゲームではありません。ここでの選択はメモ用です。Pocket Worldsではセッション、スコア、報酬を作成しません。すべてDiscord側で検証されます。',games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'入門',adept:'熟練',expert:'上級',master:'マスター',nightmare:'ナイトメア',impossible:'不可能'}},
 'zh-CN':{title:'Astral Arcade',intro:'启动真正的 ASTRIX Bot Arcade。Python 会话引擎、防重复规则、每日 AP 上限和奖励仍由 Discord 负责。',game:'选择游戏',difficulty:'难度',open:'打开 ASTRIX Bot 资料',copy:'复制 /arcade 命令',copied:'命令已复制。请在已安装 ASTRIX 的服务器中运行 /arcade，并选择相同游戏与难度。',note:'这是安全启动器，不是嵌入式网页游戏。此处选择仅作备忘；Pocket Worlds 不会创建会话、分数或奖励。每个回合和 AP 都由 ASTRIX Discord 验证。',games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'入门',adept:'熟练',expert:'专家',master:'大师',nightmare:'噩梦',impossible:'不可能'}},
 hi:{title:'Astral Arcade',intro:'असली ASTRIX Bot Arcade खोलें। Python session engine, anti-repeat नियम, दैनिक AP सीमा और पुरस्कार Discord द्वारा नियंत्रित हैं।',game:'गेम चुनें',difficulty:'कठिनाई',open:'ASTRIX Bot प्रोफ़ाइल खोलें',copy:'/arcade कमांड कॉपी करें',copied:'कमांड कॉपी हो गया। जहाँ ASTRIX इंस्टॉल है वहाँ /arcade चलाएँ और वही गेम व कठिनाई चुनें।',note:'यह सुरक्षित लॉन्चर है, एम्बेडेड वेब गेम नहीं। यहाँ की पसंद केवल याद रखने के लिए है; Pocket Worlds कोई session, score या reward नहीं बनाता। ASTRIX Discord हर encounter और AP को सत्यापित करता है।',games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'शुरुआती',adept:'कुशल',expert:'विशेषज्ञ',master:'मास्टर',nightmare:'दुःस्वप्न',impossible:'असंभव'}},
 ko:{title:'Astral Arcade',intro:'실제 ASTRIX Bot Arcade를 실행합니다. Python 세션 엔진, 중복 방지 규칙, 일일 AP 한도와 보상은 Discord가 관리합니다.',game:'게임 선택',difficulty:'난이도',open:'ASTRIX Bot 프로필 열기',copy:'/arcade 명령 복사',copied:'명령을 복사했습니다. ASTRIX가 설치된 서버에서 /arcade를 실행하고 같은 게임과 난이도를 선택하세요.',note:'이것은 안전한 실행기이며 웹 게임을 임베드한 것이 아닙니다. 여기서의 선택은 참고용입니다. Pocket Worlds는 세션, 점수 또는 보상을 만들지 않습니다. 모든 진행과 AP는 ASTRIX Discord가 검증합니다.',games:{memory:'Astral Paradox',cipher:'Astral Cipher',expedition:'Geode Fracture Protocol',raid:'Astral Raid'},difficulties:{initiate:'입문',adept:'숙련',expert:'전문가',master:'마스터',nightmare:'악몽',impossible:'불가능'}}
};
function option(value:string,label:string):HTMLOptionElement{const node=document.createElement('option');node.value=value;node.textContent=label;return node;}
const dialog=document.querySelector<HTMLDialogElement>('#play-astrix-arcade-dialog');
const title=document.querySelector<HTMLElement>('#astrix-arcade-title');
const intro=document.querySelector<HTMLElement>('#astrix-arcade-intro');
const gameSelect=document.querySelector<HTMLSelectElement>('#astrix-arcade-game');
const difficultySelect=document.querySelector<HTMLSelectElement>('#astrix-arcade-difficulty');
const openLink=document.querySelector<HTMLAnchorElement>('#astrix-arcade-open-bot');
const copyButton=document.querySelector<HTMLButtonElement>('#astrix-arcade-copy-command');
const note=document.querySelector<HTMLElement>('#astrix-arcade-note');
const status=document.querySelector<HTMLElement>('#astrix-arcade-status');
const close=document.querySelector<HTMLButtonElement>('#astrix-arcade-close');
const gameLabel=document.querySelector<HTMLLabelElement>('#astrix-arcade-game')?.parentElement;
const difficultyLabel=document.querySelector<HTMLLabelElement>('#astrix-arcade-difficulty')?.parentElement;
function render():void{
 const copy=COPY[getSavedAppLanguage()];
 if(title)title.textContent=copy.title;
 if(intro)intro.textContent=copy.intro;
 if(note)note.textContent=copy.note;
 if(gameSelect){
  const current=gameSelect.value as AstrixArcadeGame;
  gameSelect.replaceChildren(...ASTRIX_ARCADE_GAMES.map(game=>option(game.id,copy.games[game.id])));
  if(ASTRIX_ARCADE_GAMES.some(game=>game.id===current))gameSelect.value=current;
 }
 if(difficultySelect){
  const current=difficultySelect.value as AstrixArcadeDifficulty;
  difficultySelect.replaceChildren(...DIFFICULTIES.map(difficulty=>option(difficulty,copy.difficulties[difficulty])));
  if(DIFFICULTIES.includes(current))difficultySelect.value=current;
 }
 if(gameLabel?.firstChild)gameLabel.firstChild.textContent=copy.game;
 if(difficultyLabel?.firstChild)difficultyLabel.firstChild.textContent=copy.difficulty;
 if(openLink)openLink.textContent=copy.open;
 if(copyButton)copyButton.textContent=copy.copy;
}
document.querySelector<HTMLButtonElement>('#play-astrix-arcade-open')?.addEventListener('click',()=>{
 if(dialog&&!dialog.open)dialog.showModal();
 if(status)status.textContent='';
 render();
});
copyButton?.addEventListener('click',async()=>{
 try{
  await navigator.clipboard.writeText(ASTRIX_ARCADE_COMMAND);
  if(status)status.textContent=COPY[getSavedAppLanguage()].copied;
 }catch{
  if(status)status.textContent='Clipboard access is unavailable. Type /arcade in Discord.';
 }
});
close?.addEventListener('click',()=>dialog?.close());
dialog?.addEventListener('click',(event)=>{if(event.target===dialog)dialog.close();});
window.addEventListener('astrix:play-language',()=>{if(dialog?.open)render();});
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change',()=>{if(dialog?.open)render();});
if(openLink)openLink.href=ASTRIX_DISCORD_BOT_PROFILE;
