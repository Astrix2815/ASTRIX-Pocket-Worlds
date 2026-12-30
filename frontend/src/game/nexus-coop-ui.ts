import { NEXUS_COOP_ACTIVITIES, type NexusCoopActivityId } from './nexus-coop-activities';
import { getSavedAppLanguage, type AppLanguage } from './language';
import type { LobbyCoopSessionSnapshot } from './lobby-presence';

const TEXT:Readonly<Record<AppLanguage,{
 title:string;count:(n:number)=>string;connect:string;activity:string;invite:string;
 copy:string;created:string;failed:string;noInvite:string;note:string;expires:string;
 roomHasGuests:string;notConnected:string;invalidActivity:string;
 names:Record<NexusCoopActivityId,string>;
}>>={
 en:{title:'Co-op Meetups',count:n=>n+' players in this lobby',connect:'Connect to Central Lobby first.',activity:'Choose a group activity',invite:'Create private meetup invite',copy:'Copy meetup details',created:'Private invite created. Share it with up to seven friends.',failed:'Could not create a meetup invite.',noInvite:'Create a private invite to share this activity with friends.',expires:'Invite expires',roomHasGuests:'This room already has guests. Create a new private room before inviting a co-op group so existing players are not disconnected.',notConnected:'Join the online Central Lobby before creating a co-op meetup.',invalidActivity:'Choose a valid group activity.',note:'Private invites create one shared group session. Members can check in together; check-ins are participant confirmations, not verified in-world actions. No rewards are granted.',names:{'festival-parade':'Festival Parade','garden-tending':'Community Garden','photo-expedition':'Photo Expedition','scavenger-relay':'Scavenger Relay','arcade-party':'Astral Arcade Party','community-cleanup':'Community Cleanup'}},
 vi:{title:'Hẹn nhóm Co-op',count:n=>n+' người trong sảnh',connect:'Hãy kết nối Central Lobby trước.',activity:'Chọn hoạt động nhóm',invite:'Tạo lời mời meetup riêng tư',copy:'Sao chép thông tin meetup',created:'Đã tạo lời mời riêng tư. Có thể chia sẻ với tối đa 7 người bạn.',failed:'Không thể tạo lời mời meetup.',noInvite:'Tạo lời mời riêng tư để rủ bạn bè tham gia.',expires:'Lời mời hết hạn',roomHasGuests:'Phòng này đã có khách. Hãy tạo phòng riêng mới trước khi mời nhóm để không ngắt kết nối những người đang ở đây.',notConnected:'Hãy vào Central Lobby trực tuyến trước khi tạo meetup co-op.',invalidActivity:'Hãy chọn một hoạt động nhóm hợp lệ.',note:'Lời mời riêng tạo một phiên nhóm chung. Thành viên có thể cùng xác nhận tham gia; xác nhận này không chứng minh hành động trong thế giới. Không có phần thưởng.',names:{'festival-parade':'Diễu hành lễ hội','garden-tending':'Vườn cộng đồng','photo-expedition':'Thám hiểm chụp ảnh','scavenger-relay':'Tiếp sức tìm đồ','arcade-party':'Tiệc Astral Arcade','community-cleanup':'Dọn dẹp cộng đồng'}},
 ja:{title:'協力ミートアップ',count:n=>'ロビーのプレイヤー '+n+' 人',connect:'先にCentral Lobbyへ接続してください。',activity:'グループ活動を選択',invite:'プライベート招待を作成',copy:'ミートアップ情報をコピー',created:'招待を作成しました。最大7人の友達に共有できます。',failed:'招待を作成できませんでした。',noInvite:'友達を招待するにはプライベート招待を作成してください。',expires:'招待の有効期限',roomHasGuests:'このルームには参加者がいます。既存プレイヤーを切断しないよう、新しいプライベートルームを作成してから招待してください。',notConnected:'先にオンラインのCentral Lobbyへ参加してください。',invalidActivity:'有効なグループ活動を選択してください。',note:'プライベート招待で共有グループセッションを作成します。参加確認はできますが、ゲーム内の行動を検証するものではありません。報酬はありません。',names:{'festival-parade':'フェスティバルパレード','garden-tending':'コミュニティガーデン','photo-expedition':'フォト探検','scavenger-relay':'宝探しリレー','arcade-party':'Astral Arcadeパーティー','community-cleanup':'街の清掃'}},
 'zh-CN':{title:'合作集会',count:n=>'大厅中的玩家：'+n,connect:'请先连接中央大厅。',activity:'选择团体活动',invite:'创建私人集会邀请',copy:'复制集会信息',created:'私人邀请已创建，可分享给最多 7 位好友。',failed:'无法创建集会邀请。',noInvite:'创建私人邀请，与好友相约参加活动。',expires:'邀请到期时间',roomHasGuests:'此房间已有访客。请先创建新的私人房间再邀请合作伙伴，以免中断现有玩家连接。',notConnected:'请先加入在线中央大厅，再创建合作集会。',invalidActivity:'请选择有效的团体活动。',note:'私人邀请会创建共享团队活动。成员可以确认参与，但这不会验证游戏世界内的行动，也不会发放奖励。',names:{'festival-parade':'节日游行','garden-tending':'社区花园','photo-expedition':'摄影远征','scavenger-relay':'寻宝接力','arcade-party':'Astral Arcade 派对','community-cleanup':'社区清洁'}},
 hi:{title:'को-ऑप मीटअप',count:n=>'इस लॉबी में '+n+' खिलाड़ी',connect:'पहले Central Lobby से जुड़ें।',activity:'समूह गतिविधि चुनें',invite:'निजी मीटअप आमंत्रण बनाएँ',copy:'मीटअप विवरण कॉपी करें',created:'निजी आमंत्रण बन गया। इसे अधिकतम 7 दोस्तों के साथ साझा करें।',failed:'मीटअप आमंत्रण नहीं बन सका।',noInvite:'दोस्तों को बुलाने के लिए निजी आमंत्रण बनाएँ।',expires:'आमंत्रण समाप्ति',roomHasGuests:'इस कमरे में पहले से खिलाड़ी हैं। मौजूदा खिलाड़ियों को डिस्कनेक्ट होने से बचाने के लिए नया निजी कमरा बनाएँ।',notConnected:'को-ऑप मीटअप बनाने से पहले ऑनलाइन Central Lobby से जुड़ें।',invalidActivity:'एक मान्य समूह गतिविधि चुनें।',note:'निजी आमंत्रण से साझा समूह सत्र बनता है। सदस्य उपस्थिति की पुष्टि कर सकते हैं, लेकिन यह दुनिया के भीतर की कार्रवाई सत्यापित नहीं करता। कोई पुरस्कार नहीं मिलता।',names:{'festival-parade':'फेस्टिवल परेड','garden-tending':'कम्युनिटी गार्डन','photo-expedition':'फोटो अभियान','scavenger-relay':'खोज रिले','arcade-party':'Astral Arcade पार्टी','community-cleanup':'कम्युनिटी सफ़ाई'}},
 ko:{title:'협동 모임',count:n=>'로비 플레이어 '+n+'명',connect:'먼저 Central Lobby에 연결하세요.',activity:'그룹 활동 선택',invite:'비공개 모임 초대 만들기',copy:'모임 정보 복사',created:'비공개 초대를 만들었습니다. 최대 7명의 친구와 공유하세요.',failed:'모임 초대를 만들 수 없습니다.',noInvite:'친구를 초대하려면 비공개 초대를 만드세요.',expires:'초대 만료',roomHasGuests:'이 방에는 이미 다른 플레이어가 있습니다. 기존 플레이어의 연결을 끊지 않도록 새 비공개 방을 만든 뒤 초대하세요.',notConnected:'협동 모임을 만들기 전에 온라인 Central Lobby에 접속하세요.',invalidActivity:'올바른 그룹 활동을 선택하세요.',note:'비공개 초대로 공유 그룹 세션을 만듭니다. 참여 확인은 가능하지만 게임 내 행동을 검증하지 않으며 보상도 지급되지 않습니다.',names:{'festival-parade':'축제 퍼레이드','garden-tending':'커뮤니티 정원','photo-expedition':'사진 탐험','scavenger-relay':'수집 릴레이','arcade-party':'Astral Arcade 파티','community-cleanup':'커뮤니티 정화'}}
};
const SESSION_COPY: Readonly<Record<AppLanguage, {
  heading:string; empty:string; recruiting:string; active:string; completed:string; cancelled:string;
  participants:(n:number)=>string; start:string; checkIn:string; checkedIn:string; finish:string; cancel:string;
  host:string; waiting:string; offline:string; selfCheckIn:string; noRewards:string; joinInstruction:string;
}>> = {
  en:{heading:'Shared group session',empty:'Your group session will appear here after the private invite is created.',recruiting:'Gathering the group',active:'Group check-in is active',completed:'Group check-in completed',cancelled:'Session cancelled',participants:n=>n+' / 8 participants',start:'Start session',checkIn:'Check in',checkedIn:'You checked in',finish:'Finish session',cancel:'Cancel session',host:'Host',waiting:'Waiting for teammates to check in.',selfCheckIn:'Your check-in confirms participation only. It does not verify an in-world action.',noRewards:'No items, currency or save progress are granted by this check-in.',offline:'Offline',joinInstruction:'Join Central Lobby with this room and invitation code to enter the shared group session.'},
  vi:{heading:'Phiên hoạt động nhóm',empty:'Phiên nhóm sẽ xuất hiện tại đây sau khi tạo lời mời riêng tư.',recruiting:'Đang tập hợp nhóm',active:'Đang xác nhận tham gia',completed:'Nhóm đã xác nhận xong',cancelled:'Phiên đã bị hủy',participants:n=>n+' / 8 thành viên',start:'Bắt đầu phiên',checkIn:'Xác nhận tham gia',checkedIn:'Bạn đã xác nhận',finish:'Kết thúc phiên',cancel:'Hủy phiên',host:'Chủ nhóm',waiting:'Đang chờ các thành viên xác nhận.',selfCheckIn:'Xác nhận này chỉ ghi nhận việc tham gia, không xác minh hành động trong thế giới.',noRewards:'Không nhận vật phẩm, tiền tệ hay tiến độ lưu game từ xác nhận này.',offline:'Ngoại tuyến',joinInstruction:'Vào Central Lobby bằng mã phòng và mã mời này để tham gia phiên nhóm chung.'},
  ja:{heading:'グループセッション',empty:'プライベート招待を作成すると、ここにグループセッションが表示されます。',recruiting:'メンバーを募集中',active:'参加確認中',completed:'グループ参加確認完了',cancelled:'セッションをキャンセルしました',participants:n=>'参加者 '+n+' / 8 人',start:'セッション開始',checkIn:'参加を確認',checkedIn:'参加確認済み',finish:'セッション終了',cancel:'セッションをキャンセル',host:'ホスト',waiting:'仲間の参加確認を待っています。',selfCheckIn:'この確認は参加表明のみで、ゲーム内の行動を検証するものではありません。',noRewards:'この確認でアイテム、通貨、セーブ進行度は付与されません。',offline:'オフライン',joinInstruction:'このルームコードと招待コードでCentral Lobbyに参加し、共有グループセッションに入ってください。'},
  'zh-CN':{heading:'团队活动',empty:'创建私人邀请后，团队活动会显示在这里。',recruiting:'正在组建团队',active:'团队参与确认进行中',completed:'团队参与确认完成',cancelled:'活动已取消',participants:n=>'参与者 '+n+' / 8',start:'开始活动',checkIn:'确认参与',checkedIn:'你已确认参与',finish:'结束活动',cancel:'取消活动',host:'队长',waiting:'正在等待队友确认参与。',selfCheckIn:'此确认仅表示参与，不会验证游戏世界内的实际行动。',noRewards:'此确认不会发放物品、货币或存档进度。',offline:'离线',joinInstruction:'使用此房间码和邀请码加入中央大厅，即可进入共享团队活动。'},
  hi:{heading:'समूह सत्र',empty:'निजी आमंत्रण बनने के बाद आपका समूह सत्र यहाँ दिखेगा।',recruiting:'समूह एकत्र हो रहा है',active:'समूह उपस्थिति पुष्टि सक्रिय है',completed:'समूह पुष्टि पूरी हुई',cancelled:'सत्र रद्द किया गया',participants:n=>n+' / 8 प्रतिभागी',start:'सत्र शुरू करें',checkIn:'उपस्थिति दर्ज करें',checkedIn:'आपकी उपस्थिति दर्ज है',finish:'सत्र समाप्त करें',cancel:'सत्र रद्द करें',host:'मेज़बान',waiting:'साथियों की पुष्टि की प्रतीक्षा है।',selfCheckIn:'यह पुष्टि केवल भागीदारी बताती है; यह दुनिया के भीतर की कार्रवाई सत्यापित नहीं करती।',noRewards:'इस पुष्टि से कोई वस्तु, मुद्रा या सेव प्रगति नहीं मिलती।',offline:'ऑफ़लाइन',joinInstruction:'इस रूम और आमंत्रण कोड से Central Lobby में शामिल होकर साझा समूह सत्र में प्रवेश करें।'},
  ko:{heading:'그룹 세션',empty:'비공개 초대를 만들면 여기에 그룹 세션이 표시됩니다.',recruiting:'그룹 모집 중',active:'그룹 참여 확인 진행 중',completed:'그룹 참여 확인 완료',cancelled:'세션이 취소되었습니다',participants:n=>n+' / 8명 참여',start:'세션 시작',checkIn:'참여 확인',checkedIn:'참여 확인 완료',finish:'세션 종료',cancel:'세션 취소',host:'호스트',waiting:'팀원의 참여 확인을 기다리는 중입니다.',selfCheckIn:'이 확인은 참여 의사만 기록하며 게임 내 행동을 검증하지 않습니다.',noRewards:'이 확인으로 아이템, 재화 또는 저장 진행도를 받지 않습니다.',offline:'오프라인',joinInstruction:'이 방 코드와 초대 코드로 Central Lobby에 입장해 공유 그룹 세션에 참여하세요.'}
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
const sessionPanel=document.createElement('section');
sessionPanel.className='play-coop-session';
sessionPanel.hidden=true;
const sessionHeading=document.createElement('strong');
const sessionStatus=document.createElement('p');
const sessionParticipants=document.createElement('div');
sessionParticipants.className='play-coop-session-participants';
const sessionNote=document.createElement('small');
const sessionActions=document.createElement('div');
sessionActions.className='play-coop-session-actions';
const startSessionButton=document.createElement('button');
const checkInButton=document.createElement('button');
const finishSessionButton=document.createElement('button');
const cancelSessionButton=document.createElement('button');
for(const button of [startSessionButton,checkInButton,finishSessionButton,cancelSessionButton])button.type='button';
sessionActions.append(startSessionButton,checkInButton,finishSessionButton,cancelSessionButton);
sessionPanel.append(sessionHeading,sessionStatus,sessionParticipants,sessionNote,sessionActions);
invitePreview?.after(sessionPanel);
let activeSession:LobbyCoopSessionSnapshot|null=null;
let selfPlayerId:string|null=null;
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
 renderSession();
}
function renderSession():void{
 const copy=SESSION_COPY[language()];
 if(!activeSession){
  sessionPanel.hidden=true;
  return;
 }
 sessionPanel.hidden=false;
 sessionHeading.textContent=copy.heading;
 const stateLabel=activeSession.state==='recruiting'?copy.recruiting:
  activeSession.state==='active'?copy.active:
  activeSession.state==='completed'?copy.completed:copy.cancelled;
 sessionStatus.textContent=stateLabel+' · '+copy.participants(activeSession.participantCount);
 sessionParticipants.replaceChildren();
 for(const participant of activeSession.participants){
  const row=document.createElement('div');
  row.className='play-coop-session-participant';
  const name=document.createElement('span');
  name.textContent=participant.displayName+(participant.playerId===activeSession.hostPlayerId?' · '+copy.host:'');
  const presence=document.createElement('small');
  presence.textContent=participant.checkedIn?'✓ '+copy.checkedIn:participant.connected?copy.waiting:'Offline';
  row.append(name,presence);
  sessionParticipants.append(row);
 }
 sessionNote.textContent=copy.selfCheckIn+' '+copy.noRewards;
 const isHost=Boolean(selfPlayerId&&activeSession.hostPlayerId===selfPlayerId);
 const self=activeSession.participants.find(item=>item.playerId===selfPlayerId);
 startSessionButton.hidden=!(isHost&&activeSession.state==='recruiting');
 startSessionButton.disabled=activeSession.participantCount<2||
  activeSession.participants.filter(item=>item.connected).length<2;
 startSessionButton.textContent=copy.start;
 checkInButton.hidden=!(activeSession.state==='active'&&Boolean(self));
 checkInButton.disabled=!self||self.checkedIn;
 checkInButton.textContent=self?.checkedIn?copy.checkedIn:copy.checkIn;
 finishSessionButton.hidden=!(isHost&&activeSession.state==='active');
 finishSessionButton.disabled=!activeSession.allCheckedIn;
 finishSessionButton.textContent=copy.finish;
 cancelSessionButton.hidden=!(isHost&&(activeSession.state==='recruiting'||activeSession.state==='active'));
 cancelSessionButton.textContent=copy.cancel;
}
function setStatus(message:string,error=false):void{if(!status)return;status.textContent=message;status.dataset.state=error?'error':'ready';}
activitySelect?.addEventListener('change',()=>{selectedActivity=activitySelect.value as NexusCoopActivityId;activeInvite=null;if(invitePreview)invitePreview.textContent='';render();});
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
  SESSION_COPY[language()].joinInstruction,
  text.expires+': '+new Date(activeInvite.expiresAt).toLocaleString()
 ].join('\n');
 try{await navigator.clipboard.writeText(message);setStatus('Meetup details copied. Share them privately.');}
 catch{setStatus('Clipboard access is unavailable. Copy the invitation code from the field below.',true);}
});
document.querySelector<HTMLButtonElement>('#play-coop-open')?.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-open')));
closeButton?.addEventListener('click',()=>dialog?.close());
dialog?.addEventListener('click',(event)=>{if(event.target===dialog)dialog.close();});
window.addEventListener('astrix:coop-open',()=>{
 if(dialog&&!dialog.open)dialog.showModal();
 activeInvite=null;
 if(invitePreview)invitePreview.textContent='';
 window.dispatchEvent(new CustomEvent('astrix:coop-refresh'));
 render();
});
window.addEventListener('astrix:coop-lobby-state',(event)=>{
 const detail=(event as CustomEvent<{connected?:unknown;playerCount?:unknown;selfPlayerId?:unknown}>).detail;
 connected=detail?.connected===true;
 playerCount=Number.isInteger(detail?.playerCount)?Math.max(0,Math.min(32,detail.playerCount as number)):0;
 selfPlayerId=typeof detail?.selfPlayerId==='string'?detail.selfPlayerId:null;
 if(dialog?.open)render();
});
window.addEventListener('astrix:coop-session-state',(event)=>{
 const detail=(event as CustomEvent<{session?:LobbyCoopSessionSnapshot|null}>).detail;
 activeSession=detail?.session??null;
 renderSession();
});
window.addEventListener('astrix:coop-action-status',(event)=>{
 const detail=(event as CustomEvent<{ok?:boolean;code?:string}>).detail;
 if(detail?.ok===false){
  setStatus((detail.code??'COOP_ACTION_FAILED').replace(/_/g,' ').toLowerCase(),true);
 }else if(detail?.ok===true){
  setStatus(SESSION_COPY[language()].waiting);
 }
 renderSession();
});
startSessionButton.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-session-action',{detail:{action:'start'}})));
checkInButton.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-session-action',{detail:{action:'check-in'}})));
finishSessionButton.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-session-action',{detail:{action:'finish'}})));
cancelSessionButton.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('astrix:coop-session-action',{detail:{action:'cancel'}})));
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
window.addEventListener('astrix:play-language',()=>{if(dialog?.open)render();});
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change',()=>{if(dialog?.open)render();});
