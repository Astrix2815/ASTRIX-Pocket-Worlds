import { getNexusCoopActivityForTownEvent, NEXUS_COOP_ACTIVITIES, type NexusCoopActivityId } from './nexus-coop-activities';
import { getSavedAppLanguage, type AppLanguage } from './language';

const TEXT:Readonly<Record<AppLanguage,{
 title:string;count:(n:number)=>string;connect:string;activity:string;invite:string;
 copy:string;created:string;failed:string;noInvite:string;note:string;expires:string;
 roomHasGuests:string;notConnected:string;invalidActivity:string;
 names:Record<NexusCoopActivityId,string>;
}>>={
 en:{title:'Co-op Meetups',count:n=>n+' players in this lobby',connect:'Connect to Central Lobby first.',activity:'Choose a group activity',invite:'Create private meetup invite',copy:'Copy meetup details',created:'Private invite created. Share it with up to seven friends.',failed:'Could not create a meetup invite.',noInvite:'Create a private invite to share this activity with friends.',expires:'Invite expires',roomHasGuests:'This room already has guests. Create a new private room before inviting a co-op group so existing players are not disconnected.',notConnected:'Join the online Central Lobby before creating a co-op meetup.',invalidActivity:'Choose a valid group activity.',note:'The server requires two different signed-in players within eight lobby tiles and a fresh movement or activity-specific emote after readiness for every check-in. This is basic action proof, not full task validation; no AP, items, coins or rewards are granted.',names:{'festival-parade':'Festival Parade','garden-tending':'Community Garden','photo-expedition':'Photo Expedition','scavenger-relay':'Scavenger Relay','arcade-party':'Astral Arcade Party','community-cleanup':'Community Cleanup','open-mic':'Riverside Open Mic','book-club':'Companion Book Club'}},
 vi:{title:'Hẹn nhóm Co-op',count:n=>n+' người trong sảnh',connect:'Hãy kết nối Central Lobby trước.',activity:'Chọn hoạt động nhóm',invite:'Tạo lời mời meetup riêng tư',copy:'Sao chép thông tin meetup',created:'Đã tạo lời mời riêng tư. Có thể chia sẻ với tối đa 7 người bạn.',failed:'Không thể tạo lời mời meetup.',noInvite:'Tạo lời mời riêng tư để rủ bạn bè tham gia.',expires:'Lời mời hết hạn',roomHasGuests:'Phòng này đã có khách. Hãy tạo phòng riêng mới trước khi mời nhóm để không ngắt kết nối những người đang ở đây.',notConnected:'Hãy vào Central Lobby trực tuyến trước khi tạo meetup co-op.',invalidActivity:'Hãy chọn một hoạt động nhóm hợp lệ.',note:'Máy chủ yêu cầu hai tài khoản khác nhau cách nhau tối đa tám ô và mỗi lượt xác nhận phải có thao tác di chuyển hoặc biểu cảm đúng loại sau khi sẵn sàng. Đây là bằng chứng thao tác cơ bản, chưa xác minh toàn bộ nhiệm vụ; không trao AP, vật phẩm, xu hay phần thưởng.',names:{'festival-parade':'Diễu hành lễ hội','garden-tending':'Vườn cộng đồng','photo-expedition':'Thám hiểm chụp ảnh','scavenger-relay':'Tiếp sức tìm đồ','arcade-party':'Tiệc Astral Arcade','community-cleanup':'Dọn dẹp cộng đồng','open-mic':'Sân khấu mở ven sông','book-club':'Câu lạc bộ sách bạn bè'}},
 ja:{title:'協力ミートアップ',count:n=>'ロビーのプレイヤー '+n+' 人',connect:'先にCentral Lobbyへ接続してください。',activity:'グループ活動を選択',invite:'プライベート招待を作成',copy:'ミートアップ情報をコピー',created:'招待を作成しました。最大7人の友達に共有できます。',failed:'招待を作成できませんでした。',noInvite:'友達を招待するにはプライベート招待を作成してください。',expires:'招待の有効期限',roomHasGuests:'このルームには参加者がいます。既存プレイヤーを切断しないよう、新しいプライベートルームを作成してから招待してください。',notConnected:'先にオンラインのCentral Lobbyへ参加してください。',invalidActivity:'有効なグループ活動を選択してください。',note:'サーバーは異なる2つのログイン済みアカウントが8タイル以内にいることと、準備完了後に移動または活動別エモートを行ってからチェックインすることを確認します。これは基本的な行動証明であり、タスク全体の完了検証ではありません。AP・アイテム・コイン・報酬は付与されません。',names:{'festival-parade':'フェスティバルパレード','garden-tending':'コミュニティガーデン','photo-expedition':'フォト探検','scavenger-relay':'宝探しリレー','arcade-party':'Astral Arcadeパーティー','community-cleanup':'街の清掃','open-mic':'リバーサイドのオープンマイク','book-club':'仲間の読書会'}},
 'zh-CN':{title:'合作集会',count:n=>'大厅中的玩家：'+n,connect:'请先连接中央大厅。',activity:'选择团体活动',invite:'创建私人集会邀请',copy:'复制集会信息',created:'私人邀请已创建，可分享给最多 7 位好友。',failed:'无法创建集会邀请。',noInvite:'创建私人邀请，与好友相约参加活动。',expires:'邀请到期时间',roomHasGuests:'此房间已有访客。请先创建新的私人房间再邀请合作伙伴，以免中断现有玩家连接。',notConnected:'请先加入在线中央大厅，再创建合作集会。',invalidActivity:'请选择有效的团体活动。',note:'服务器要求两个不同的已登录账号相距不超过八格，并且每次确认前都要在准备就绪后完成一次移动或指定表情。这是基础操作证明，并非完整任务验证；活动不会发放 AP、道具、金币或奖励。',names:{'festival-parade':'节日游行','garden-tending':'社区花园','photo-expedition':'摄影远征','scavenger-relay':'寻宝接力','arcade-party':'Astral Arcade 派对','community-cleanup':'社区清洁','open-mic':'河畔开放麦之夜','book-club':'伙伴读书会'}},
 hi:{title:'को-ऑप मीटअप',count:n=>'इस लॉबी में '+n+' खिलाड़ी',connect:'पहले Central Lobby से जुड़ें।',activity:'समूह गतिविधि चुनें',invite:'निजी मीटअप आमंत्रण बनाएँ',copy:'मीटअप विवरण कॉपी करें',created:'निजी आमंत्रण बन गया। इसे अधिकतम 7 दोस्तों के साथ साझा करें।',failed:'मीटअप आमंत्रण नहीं बन सका।',noInvite:'दोस्तों को बुलाने के लिए निजी आमंत्रण बनाएँ।',expires:'आमंत्रण समाप्ति',roomHasGuests:'इस कमरे में पहले से खिलाड़ी हैं। मौजूदा खिलाड़ियों को डिस्कनेक्ट होने से बचाने के लिए नया निजी कमरा बनाएँ।',notConnected:'को-ऑप मीटअप बनाने से पहले ऑनलाइन Central Lobby से जुड़ें।',invalidActivity:'एक मान्य समूह गतिविधि चुनें।',note:'सर्वर जाँचता है कि दो अलग-अलग साइन-इन खाते आठ टाइल के भीतर हों और हर पुष्टि से पहले तैयार होने के बाद नई चाल या गतिविधि-विशिष्ट इमोट किया गया हो। यह बुनियादी कार्रवाई का प्रमाण है, पूरी गतिविधि का नहीं; कोई AP, आइटम, सिक्के या इनाम नहीं मिलता।',names:{'festival-parade':'फेस्टिवल परेड','garden-tending':'कम्युनिटी गार्डन','photo-expedition':'फोटो अभियान','scavenger-relay':'खोज रिले','arcade-party':'Astral Arcade पार्टी','community-cleanup':'कम्युनिटी सफ़ाई','open-mic':'रिवरसाइड ओपन माइक','book-club':'दोस्तों का पुस्तक क्लब'}},
 ko:{title:'협동 모임',count:n=>'로비 플레이어 '+n+'명',connect:'먼저 Central Lobby에 연결하세요.',activity:'그룹 활동 선택',invite:'비공개 모임 초대 만들기',copy:'모임 정보 복사',created:'비공개 초대를 만들었습니다. 최대 7명의 친구와 공유하세요.',failed:'모임 초대를 만들 수 없습니다.',noInvite:'친구를 초대하려면 비공개 초대를 만드세요.',expires:'초대 만료',roomHasGuests:'이 방에는 이미 다른 플레이어가 있습니다. 기존 플레이어의 연결을 끊지 않도록 새 비공개 방을 만든 뒤 초대하세요.',notConnected:'협동 모임을 만들기 전에 온라인 Central Lobby에 접속하세요.',invalidActivity:'올바른 그룹 활동을 선택하세요.',note:'서버는 서로 다른 로그인 계정 두 개가 8타일 이내에 있고, 각 확인 전에 준비 완료 후 새로운 이동이나 활동별 이모트를 했는지 확인합니다. 이는 기본 행동 증명이지 전체 과제 검증은 아니며 AP, 아이템, 코인 또는 보상은 지급하지 않습니다.',names:{'festival-parade':'축제 퍼레이드','garden-tending':'커뮤니티 정원','photo-expedition':'사진 탐험','scavenger-relay':'수집 릴레이','arcade-party':'Astral Arcade 파티','community-cleanup':'커뮤니티 정화','open-mic':'강변 오픈 마이크','book-club':'친구 독서 모임'}}
};
const SESSION_COPY:Record<AppLanguage,{none:string;start:string;join:string;ready:string;leave:string;cancel:string;waiting:string;active:string;done:string;cancelled:string;participants:(n:number)=>string;objective:(n:number)=>string;check:string;objectCheck:string;checked:string;navigate:string;progress:(n:number,r:number)=>string;readyMark:string;notReady:string;title:string;footnote:string}>={
en:{title:'Shared activity',none:'No shared activity is running in this room.',start:'Start shared activity',join:'Join activity',ready:'I am ready',leave:'Leave activity',cancel:'End activity',waiting:'Waiting for everyone to join and get ready',active:'Activity in progress',done:'All team objectives checked in',cancelled:'Host ended this activity',participants:n=>n+' / 8 participants',objective:n=>'Team objective '+n,check:'Perform the action at the marked station to contribute',objectCheck:'Interact with the marked town object to contribute',checked:'Your action was recorded',navigate:'Go to station',progress:(n,r)=>n+' / '+r+' players',readyMark:'Ready',notReady:'Not ready',footnote:'Contributions are recorded automatically when you move through the marked station or perform its required emote after readiness. A second distinct signed-in player must be within eight tiles. This verifies the action, not the full task object; no AP, items or rewards are granted.'},
vi:{title:'Hoạt động chung',none:'Phòng này chưa có hoạt động chung nào.',start:'Bắt đầu hoạt động chung',join:'Tham gia hoạt động',ready:'Tôi đã sẵn sàng',leave:'Rời hoạt động',cancel:'Kết thúc hoạt động',waiting:'Đang chờ mọi người tham gia và sẵn sàng',active:'Hoạt động đang diễn ra',done:'Đã xác nhận đủ mục tiêu nhóm',cancelled:'Chủ phòng đã kết thúc hoạt động',participants:n=>n+' / 8 người tham gia',objective:n=>'Mục tiêu nhóm '+n,check:'Thực hiện hành động tại trạm để đóng góp',objectCheck:'Tương tác với vật thể được đánh dấu để đóng góp',checked:'Hành động của bạn đã được ghi nhận',navigate:'Đi tới trạm',progress:(n,r)=>n+' / '+r+' người chơi',readyMark:'Sẵn sàng',notReady:'Chưa sẵn sàng',footnote:'Đóng góp được tự động ghi nhận khi bạn đi qua trạm đánh dấu hoặc dùng đúng biểu cảm sau khi sẵn sàng. Cần có một người chơi khác đã đăng nhập trong phạm vi tám ô. Hệ thống xác minh thao tác, chưa xác minh toàn bộ vật thể nhiệm vụ; không trao AP, vật phẩm hay phần thưởng.'},
ja:{title:'共有アクティビティ',none:'このルームでは共有アクティビティは進行していません。',start:'共有アクティビティを開始',join:'アクティビティに参加',ready:'準備完了',leave:'アクティビティから退出',cancel:'アクティビティを終了',waiting:'全員の参加と準備完了を待っています',active:'アクティビティ進行中',done:'チーム目標の確認が完了しました',cancelled:'ホストが終了しました',participants:n=>n+' / 8 人が参加',objective:n=>'チーム目標 '+n,check:'ステーションで指定の行動を行って貢献',objectCheck:'マークされた街のオブジェクトを操作して貢献',checked:'行動が記録されました',navigate:'ステーションへ移動',progress:(n,r)=>n+' / '+r+' 人',readyMark:'準備完了',notReady:'未準備',footnote:'準備完了後にマーカーを通過するか指定エモートを行うと、貢献が自動記録されます。別のログイン済みプレイヤーが8タイル以内にいる必要があります。行動は検証しますが、タスク対象物そのものは検証しません。AP・アイテム・報酬は付与されません。'},
'zh-CN':{title:'共享活动',none:'此房间当前没有进行中的共享活动。',start:'开始共享活动',join:'加入活动',ready:'我已准备好',leave:'退出活动',cancel:'结束活动',waiting:'正在等待所有成员加入并准备就绪',active:'活动进行中',done:'所有团队目标均已确认',cancelled:'房主已结束活动',participants:n=>n+' / 8 名参与者',objective:n=>'团队目标 '+n,check:'在标记站点完成指定动作以作出贡献',objectCheck:'与标记的城镇物件互动以作出贡献',checked:'已记录你的动作',navigate:'前往站点',progress:(n,r)=>n+' / '+r+' 名玩家',readyMark:'已准备',notReady:'未准备',footnote:'准备就绪后，走过标记站点或做出指定表情时，贡献会自动记录。还需要另一名已登录玩家在八格范围内。系统验证玩家动作，但不会验证任务物件本身；不会发放 AP、道具或奖励。'},
hi:{title:'साझा गतिविधि',none:'इस कमरे में अभी कोई साझा गतिविधि नहीं चल रही है।',start:'साझा गतिविधि शुरू करें',join:'गतिविधि में शामिल हों',ready:'मैं तैयार हूँ',leave:'गतिविधि छोड़ें',cancel:'गतिविधि समाप्त करें',waiting:'सभी खिलाड़ियों के जुड़ने और तैयार होने की प्रतीक्षा है',active:'गतिविधि चल रही है',done:'सभी टीम उद्देश्यों की पुष्टि हो गई',cancelled:'होस्ट ने गतिविधि समाप्त कर दी',participants:n=>n+' / 8 खिलाड़ी',objective:n=>'टीम उद्देश्य '+n,check:'योगदान के लिए चिह्नित स्टेशन पर निर्धारित कार्रवाई करें',objectCheck:'योगदान देने के लिए चिह्नित कस्बाई वस्तु के साथ इंटरैक्ट करें',checked:'आपकी कार्रवाई दर्ज हो गई',navigate:'स्टेशन तक जाएँ',progress:(n,r)=>n+' / '+r+' खिलाड़ी',readyMark:'तैयार',notReady:'तैयार नहीं',footnote:'तैयार होने के बाद चिह्नित स्टेशन से गुजरने या आवश्यक इमोट करने पर योगदान अपने आप दर्ज होता है। एक अन्य साइन-इन खिलाड़ी आठ टाइल के भीतर होना चाहिए। यह कार्रवाई की पुष्टि करता है, पूरे कार्य-वस्तु की नहीं; कोई AP, आइटम या इनाम नहीं मिलता।'},
ko:{title:'공동 활동',none:'이 방에서 진행 중인 공동 활동이 없습니다.',start:'공동 활동 시작',join:'활동 참여',ready:'준비 완료',leave:'활동 나가기',cancel:'활동 종료',waiting:'모든 참가자의 참여와 준비를 기다리는 중',active:'활동 진행 중',done:'모든 팀 목표 확인 완료',cancelled:'호스트가 활동을 종료했습니다',participants:n=>n+' / 8명 참가',objective:n=>'팀 목표 '+n,check:'표시된 스테이션에서 지정된 행동을 해 기여하세요',objectCheck:'표시된 마을 오브젝트와 상호작용해 기여하세요',checked:'행동이 기록되었습니다',navigate:'스테이션으로 이동',progress:(n,r)=>n+' / '+r+'명',readyMark:'준비 완료',notReady:'준비 안 됨',footnote:'준비 완료 후 표시된 스테이션을 지나가거나 지정된 이모트를 하면 기여가 자동 기록됩니다. 다른 로그인 플레이어 한 명이 8타일 이내에 있어야 합니다. 행동은 확인하지만 과제 대상물 자체를 검증하지는 않으며 AP, 아이템 또는 보상은 지급되지 않습니다.'}
};
const dialog=document.querySelector<HTMLDialogElement>('#play-coop-dialog');
const title=document.querySelector<HTMLElement>('#coop-title');
const count=document.querySelector<HTMLElement>('#coop-player-count');
const status=document.querySelector<HTMLElement>('#coop-status');
const activitySelect=document.querySelector<HTMLSelectElement>('#coop-activity-select');
const createButton=document.querySelector<HTMLButtonElement>('#coop-create-invite');
const copyButton=document.querySelector<HTMLButtonElement>('#coop-copy-invite');
const invitePreview=document.querySelector<HTMLElement>('#coop-invite-preview');
const closeButton=document.querySelector<HTMLButtonElement>('#coop-close');
const sessionStatus=document.querySelector<HTMLElement>('#coop-session-status');
const sessionTitle=document.querySelector<HTMLElement>('#coop-session-title');
const sessionFootnote=document.querySelector<HTMLElement>('#coop-session-footnote');
const sessionParticipants=document.querySelector<HTMLElement>('#coop-session-participants');
const sessionObjectives=document.querySelector<HTMLElement>('#coop-session-objectives');
const sessionStartButton=document.querySelector<HTMLButtonElement>('#coop-start-session');
const sessionJoinButton=document.querySelector<HTMLButtonElement>('#coop-join-session');
const sessionReadyButton=document.querySelector<HTMLButtonElement>('#coop-ready-session');
const sessionLeaveButton=document.querySelector<HTMLButtonElement>('#coop-leave-session');
const sessionCancelButton=document.querySelector<HTMLButtonElement>('#coop-cancel-session');
let activeSession:import('./lobby-presence').LobbyCoopSession|null=null;
let connected=false;
let playerCount=0;
let selectedActivity:NexusCoopActivityId='festival-parade';
let activeInvite:{code:string;roomId:string;expiresAt:number;activityId:NexusCoopActivityId}|null=null;
function language():AppLanguage{return getSavedAppLanguage();}
function render():void{
 const copy=TEXT[language()];
 if(title)title.textContent=copy.title;
 if(count)count.textContent=copy.count(playerCount);
 if(activitySelect){
  const current=activitySelect.value as NexusCoopActivityId;
  activitySelect.replaceChildren();
  for(const activity of NEXUS_COOP_ACTIVITIES){
   const option=document.createElement('option');option.value=activity.id;
   option.textContent=copy.names[activity.id]+' · 2–8';
   activitySelect.append(option);
  }
  if(NEXUS_COOP_ACTIVITIES.some(item=>item.id===current))activitySelect.value=current;
  selectedActivity=activitySelect.value as NexusCoopActivityId;
 }
 if(createButton){createButton.disabled=!connected;createButton.textContent=copy.invite;}
 if(copyButton){copyButton.disabled=!activeInvite;copyButton.textContent=copy.copy;}
 if(status&&!status.textContent)status.textContent=connected?copy.noInvite:copy.connect;
}
function setStatus(message:string,error=false):void{if(!status)return;status.textContent=message;status.dataset.state=error?'error':'ready';}
function createTextNode<K extends keyof HTMLElementTagNameMap>(tag:K,className:string,value:string):HTMLElementTagNameMap[K]{
 const node=document.createElement(tag);node.className=className;node.textContent=value;return node;
}
function objectiveStationInstruction(station:NonNullable<NonNullable<typeof activeSession>['objectives'][number]['station']>):string{
 const currentLanguage=language();
 const position=(station.x+1)+', '+(station.y+1);
 const action=station.actionType==='move'
  ?({en:'walk through the marker',vi:'di chuyển qua điểm đánh dấu',ja:'マーカーを通過する', 'zh-CN':'走到标记点',hi:'मार्कर तक चलें',ko:'표시 지점까지 이동'} as const)[currentLanguage]
  :({wave:{en:'wave',vi:'vẫy tay',ja:'手を振る','zh-CN':'挥手',hi:'हाथ हिलाएँ',ko:'손 흔들기'},heart:{en:'send a heart',vi:'thả tim',ja:'ハートを送る','zh-CN':'发送爱心',hi:'दिल भेजें',ko:'하트 보내기'},dance:{en:'dance',vi:'nhảy',ja:'踊る','zh-CN':'跳舞',hi:'नृत्य करें',ko:'춤추기'},cheer:{en:'cheer',vi:'cổ vũ',ja:'応援する','zh-CN':'欢呼',hi:'जयकार करें',ko:'응원하기'}} as const)[station.emote??'wave'][currentLanguage];
 const suffix={
  en:'Station '+position+' · '+action,
  vi:'Trạm '+position+' · '+action,
  ja:'ステーション '+position+' · '+action,
  'zh-CN':'站点 '+position+' · '+action,
  hi:'स्टेशन '+position+' · '+action,
  ko:'스테이션 '+position+' · '+action
 } as const;
 return suffix[currentLanguage];
}
function renderSession():void{
 const copy=SESSION_COPY[language()],s=activeSession;
 if(sessionTitle)sessionTitle.textContent=copy.title;
 if(sessionFootnote)sessionFootnote.textContent=copy.footnote;
 if(sessionStatus)sessionStatus.textContent=!s?copy.none:s.state==='waiting'?copy.waiting:s.state==='active'?copy.active:s.state==='completed'?copy.done:copy.cancelled;
 if(sessionParticipants){sessionParticipants.replaceChildren();if(s){
  const summary=document.createElement('p');summary.textContent=copy.participants(s.participants.length);sessionParticipants.append(summary);
  for(const p of s.participants){const row=document.createElement('p');row.textContent=p.displayName+' · '+(p.ready?copy.readyMark:copy.notReady);sessionParticipants.append(row);}
 }}
 if(sessionStartButton){sessionStartButton.textContent=copy.start;sessionStartButton.hidden=!!s&&['waiting','active'].includes(s.state);sessionStartButton.disabled=!connected;}
 if(sessionJoinButton){sessionJoinButton.textContent=copy.join;sessionJoinButton.hidden=!s||s.selfJoined||!['waiting','active'].includes(s.state);}
 if(sessionReadyButton){sessionReadyButton.textContent=copy.ready;sessionReadyButton.hidden=!s||!s.selfJoined||s.selfReady||s.state!=='waiting';}
 if(sessionLeaveButton){sessionLeaveButton.textContent=copy.leave;sessionLeaveButton.hidden=!s||!s.selfJoined||!['waiting','active'].includes(s.state);}
 if(sessionCancelButton){sessionCancelButton.textContent=copy.cancel;sessionCancelButton.hidden=!s||!s.isHost||!['waiting','active'].includes(s.state);}
 if(sessionObjectives){sessionObjectives.replaceChildren();if(s)s.objectives.forEach((o,i)=>{
  const row=document.createElement('div');row.className='play-coop-objective';
  const label=document.createElement('span');label.textContent=copy.objective(i+1)+' · '+copy.progress(o.contributions,o.required);
  row.append(label);
  if(o.station){
   row.append(createTextNode('small','play-coop-objective-station',objectiveStationInstruction(o.station)));
   const navigateButton=document.createElement('button');
   navigateButton.type='button';navigateButton.className='button button-quiet play-coop-navigate-station';
   navigateButton.textContent=copy.navigate;navigateButton.dataset.coopNavigateStation=o.id;
   navigateButton.disabled=!s.selfJoined||s.state!=='active'||o.complete||o.selfContributed;
   navigateButton.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-navigate-station',{
    detail:{x:o.station!.x,y:o.station!.y,radius:o.station!.radius??1,source:'coop',label:'objective station'}
   })));
   row.append(navigateButton);
   const contribution=createTextNode('small','play-coop-objective-contribution',o.selfContributed?copy.checked:o.station?.actionType==='object'?copy.objectCheck:copy.check);
   row.append(contribution);
  }
  sessionObjectives.append(row);
 });}
}

activitySelect?.addEventListener('change',()=>{selectedActivity=activitySelect.value as NexusCoopActivityId;activeInvite=null;if(invitePreview)invitePreview.textContent='';render();});
sessionStartButton?.addEventListener('click',()=>{if(connected&&dialog?.open)window.dispatchEvent(new CustomEvent('astrix:coop-start-session',{detail:{activityId:selectedActivity}}));});
sessionJoinButton?.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-join-session')));
sessionReadyButton?.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-ready-session')));
sessionLeaveButton?.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-leave-session')));
sessionCancelButton?.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-cancel-session')));
createButton?.addEventListener('click',()=>{
 if(!connected||!dialog?.open)return;
 createButton.disabled=true;setStatus(TEXT[language()].noInvite);
 window.dispatchEvent(new CustomEvent('astrix:coop-create-invite',{detail:{activityId:selectedActivity}}));
});
copyButton?.addEventListener('click',async()=>{
 if(!activeInvite)return;
 const text=TEXT[language()];
 const message=[
  'ASTRIX Pocket Worlds · '+text.names[activeInvite.activityId],
  'Room: '+activeInvite.roomId,
  'Private invitation: '+activeInvite.code,
  'Join Central Lobby with this room and invitation code, then select the same activity.',
  text.expires+': '+new Date(activeInvite.expiresAt).toLocaleString()
 ].join('\n');
 try{await navigator.clipboard.writeText(message);setStatus('Meetup details copied. Share them privately.');}
 catch{setStatus('Clipboard access is unavailable. Copy the invitation code from the field below.',true);}
});
document.querySelector<HTMLButtonElement>('#play-coop-open')?.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-open')));
closeButton?.addEventListener('click',()=>dialog?.close());
dialog?.addEventListener('click',(event)=>{if(event.target===dialog)dialog.close();});
window.addEventListener('astrix:coop-open',(event)=>{
 const detail=(event as CustomEvent<{eventId?:unknown}>).detail;
 if(typeof detail?.eventId==='string'){
  const mapped=getNexusCoopActivityForTownEvent(detail.eventId);
  if(mapped&&activitySelect){
   selectedActivity=mapped;
   activitySelect.value=mapped;
  }
 }
 if(dialog&&!dialog.open)dialog.showModal();
 activeInvite=null;
 if(invitePreview)invitePreview.textContent='';
 window.dispatchEvent(new CustomEvent('astrix:coop-refresh'));
 render();
});
window.addEventListener('astrix:coop-lobby-state',(event)=>{
 const detail=(event as CustomEvent<{connected?:unknown;playerCount?:unknown}>).detail;
 connected=detail?.connected===true;
 playerCount=Number.isInteger(detail?.playerCount)?Math.max(0,Math.min(32,detail.playerCount as number)):0;
 if(dialog?.open)render();
});
window.addEventListener('astrix:coop-session-error',(event)=>{
 const message=(event as CustomEvent<unknown>).detail;
 if(typeof message==='string')setStatus(message,true);
});
window.addEventListener('astrix:coop-session-state',(event)=>{
 const detail=(event as CustomEvent<unknown>).detail;
 activeSession=detail&&typeof detail==='object'?(detail as import('./lobby-presence').LobbyCoopSession):null;
 renderSession();
});
window.addEventListener('astrix:coop-invite-result',(event)=>{
 const detail=(event as CustomEvent<{activityId?:unknown;code?:unknown;roomId?:unknown;expiresAt?:unknown;errorCode?:unknown}>).detail;
 if(typeof detail?.errorCode==='string'){
  const copy=TEXT[language()];
  activeInvite=null;
  const message=detail.errorCode==='ROOM_HAS_GUESTS'?copy.roomHasGuests:
   detail.errorCode==='NOT_CONNECTED'?copy.notConnected:
   detail.errorCode==='INVALID_ACTIVITY'?copy.invalidActivity:copy.failed;
  setStatus(message,true);render();return;
 }
 if(typeof detail?.activityId!=='string'||typeof detail.code!=='string'||
    !/^[0-9a-f]{64}$/.test(detail.code)||typeof detail.roomId!=='string'||
    !Number.isFinite(detail.expiresAt))return;
 activeInvite={activityId:detail.activityId as NexusCoopActivityId,code:detail.code,roomId:detail.roomId,expiresAt:detail.expiresAt as number};
 const copy=TEXT[language()];
 if(invitePreview)invitePreview.textContent='Room '+activeInvite.roomId+' · Invite code: '+activeInvite.code+' · '+copy.expires+': '+new Date(activeInvite.expiresAt).toLocaleString();
 setStatus(copy.created);render();
});
window.addEventListener('astrix:play-language',()=>{if(dialog?.open){render();renderSession();}});
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change',()=>{if(dialog?.open){render();renderSession();}});
