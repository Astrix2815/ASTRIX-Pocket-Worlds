import { NEXUS_COOP_ACTIVITIES, type NexusCoopActivityId } from './nexus-coop-activities';
import { getSavedAppLanguage, type AppLanguage } from './language';

const TEXT:Readonly<Record<AppLanguage,{
 title:string;count:(n:number)=>string;connect:string;activity:string;invite:string;
 copy:string;created:string;failed:string;noInvite:string;note:string;expires:string;
 roomHasGuests:string;notConnected:string;invalidActivity:string;
 names:Record<NexusCoopActivityId,string>;
}>>={
 en:{title:'Co-op Meetups',count:n=>n+' players in this lobby',connect:'Connect to Central Lobby first.',activity:'Choose a group activity',invite:'Create private meetup invite',copy:'Copy meetup details',created:'Private invite created. Share it with up to seven friends.',failed:'Could not create a meetup invite.',noInvite:'Create a private invite to share this activity with friends.',expires:'Invite expires',roomHasGuests:'This room already has guests. Create a new private room before inviting a co-op group so existing players are not disconnected.',notConnected:'Join the online Central Lobby before creating a co-op meetup.',invalidActivity:'Choose a valid group activity.',note:'Meetup invitations bring players into the same lobby. Each player should choose the same activity. Shared objectives, synchronized progress and co-op rewards are not implemented yet; no rewards are granted.',names:{'festival-parade':'Festival Parade','garden-tending':'Community Garden','photo-expedition':'Photo Expedition','scavenger-relay':'Scavenger Relay','arcade-party':'Astral Arcade Party','community-cleanup':'Community Cleanup'}},
 vi:{title:'Hẹn nhóm Co-op',count:n=>n+' người trong sảnh',connect:'Hãy kết nối Central Lobby trước.',activity:'Chọn hoạt động nhóm',invite:'Tạo lời mời meetup riêng tư',copy:'Sao chép thông tin meetup',created:'Đã tạo lời mời riêng tư. Có thể chia sẻ với tối đa 7 người bạn.',failed:'Không thể tạo lời mời meetup.',noInvite:'Tạo lời mời riêng tư để rủ bạn bè tham gia.',expires:'Lời mời hết hạn',roomHasGuests:'Phòng này đã có khách. Hãy tạo phòng riêng mới trước khi mời nhóm để không ngắt kết nối những người đang ở đây.',notConnected:'Hãy vào Central Lobby trực tuyến trước khi tạo meetup co-op.',invalidActivity:'Hãy chọn một hoạt động nhóm hợp lệ.',note:'Lời mời đưa người chơi vào cùng sảnh. Mỗi người cần tự chọn cùng hoạt động. Mục tiêu đồng bộ, tiến độ chung và phần thưởng co-op chưa được triển khai; hiện không phát thưởng.',names:{'festival-parade':'Diễu hành lễ hội','garden-tending':'Vườn cộng đồng','photo-expedition':'Thám hiểm chụp ảnh','scavenger-relay':'Tiếp sức tìm đồ','arcade-party':'Tiệc Astral Arcade','community-cleanup':'Dọn dẹp cộng đồng'}},
 ja:{title:'協力ミートアップ',count:n=>'ロビーのプレイヤー '+n+' 人',connect:'先にCentral Lobbyへ接続してください。',activity:'グループ活動を選択',invite:'プライベート招待を作成',copy:'ミートアップ情報をコピー',created:'招待を作成しました。最大7人の友達に共有できます。',failed:'招待を作成できませんでした。',noInvite:'友達を招待するにはプライベート招待を作成してください。',expires:'招待の有効期限',roomHasGuests:'このルームには参加者がいます。既存プレイヤーを切断しないよう、新しいプライベートルームを作成してから招待してください。',notConnected:'先にオンラインのCentral Lobbyへ参加してください。',invalidActivity:'有効なグループ活動を選択してください。',note:'招待で同じロビーに集まれます。各プレイヤーが同じ活動を選ぶ必要があります。共有目標、同期進行、協力報酬はまだ実装されておらず、報酬はありません。',names:{'festival-parade':'フェスティバルパレード','garden-tending':'コミュニティガーデン','photo-expedition':'フォト探検','scavenger-relay':'宝探しリレー','arcade-party':'Astral Arcadeパーティー','community-cleanup':'街の清掃'}},
 'zh-CN':{title:'合作集会',count:n=>'大厅中的玩家：'+n,connect:'请先连接中央大厅。',activity:'选择团体活动',invite:'创建私人集会邀请',copy:'复制集会信息',created:'私人邀请已创建，可分享给最多 7 位好友。',failed:'无法创建集会邀请。',noInvite:'创建私人邀请，与好友相约参加活动。',expires:'邀请到期时间',roomHasGuests:'此房间已有访客。请先创建新的私人房间再邀请合作伙伴，以免中断现有玩家连接。',notConnected:'请先加入在线中央大厅，再创建合作集会。',invalidActivity:'请选择有效的团体活动。',note:'邀请会让玩家进入同一大厅。每位玩家都需要自行选择相同活动。共享目标、同步进度和合作奖励尚未实现，目前不会发放奖励。',names:{'festival-parade':'节日游行','garden-tending':'社区花园','photo-expedition':'摄影远征','scavenger-relay':'寻宝接力','arcade-party':'Astral Arcade 派对','community-cleanup':'社区清洁'}},
 hi:{title:'को-ऑप मीटअप',count:n=>'इस लॉबी में '+n+' खिलाड़ी',connect:'पहले Central Lobby से जुड़ें।',activity:'समूह गतिविधि चुनें',invite:'निजी मीटअप आमंत्रण बनाएँ',copy:'मीटअप विवरण कॉपी करें',created:'निजी आमंत्रण बन गया। इसे अधिकतम 7 दोस्तों के साथ साझा करें।',failed:'मीटअप आमंत्रण नहीं बन सका।',noInvite:'दोस्तों को बुलाने के लिए निजी आमंत्रण बनाएँ।',expires:'आमंत्रण समाप्ति',roomHasGuests:'इस कमरे में पहले से खिलाड़ी हैं। मौजूदा खिलाड़ियों को डिस्कनेक्ट होने से बचाने के लिए नया निजी कमरा बनाएँ।',notConnected:'को-ऑप मीटअप बनाने से पहले ऑनलाइन Central Lobby से जुड़ें।',invalidActivity:'एक मान्य समूह गतिविधि चुनें।',note:'आमंत्रण खिलाड़ियों को एक लॉबी में लाता है। सभी को वही गतिविधि चुननी होगी। साझा उद्देश्य, सिंक प्रगति और को-ऑप पुरस्कार अभी लागू नहीं हैं; कोई पुरस्कार नहीं मिलता।',names:{'festival-parade':'फेस्टिवल परेड','garden-tending':'कम्युनिटी गार्डन','photo-expedition':'फोटो अभियान','scavenger-relay':'खोज रिले','arcade-party':'Astral Arcade पार्टी','community-cleanup':'कम्युनिटी सफ़ाई'}},
 ko:{title:'협동 모임',count:n=>'로비 플레이어 '+n+'명',connect:'먼저 Central Lobby에 연결하세요.',activity:'그룹 활동 선택',invite:'비공개 모임 초대 만들기',copy:'모임 정보 복사',created:'비공개 초대를 만들었습니다. 최대 7명의 친구와 공유하세요.',failed:'모임 초대를 만들 수 없습니다.',noInvite:'친구를 초대하려면 비공개 초대를 만드세요.',expires:'초대 만료',roomHasGuests:'이 방에는 이미 다른 플레이어가 있습니다. 기존 플레이어의 연결을 끊지 않도록 새 비공개 방을 만든 뒤 초대하세요.',notConnected:'협동 모임을 만들기 전에 온라인 Central Lobby에 접속하세요.',invalidActivity:'올바른 그룹 활동을 선택하세요.',note:'초대를 통해 같은 로비에 모일 수 있습니다. 모든 플레이어가 같은 활동을 직접 선택해야 합니다. 공유 목표, 동기화 진행도, 협동 보상은 아직 구현되지 않았으며 보상은 지급되지 않습니다.',names:{'festival-parade':'축제 퍼레이드','garden-tending':'커뮤니티 정원','photo-expedition':'사진 탐험','scavenger-relay':'수집 릴레이','arcade-party':'Astral Arcade 파티','community-cleanup':'커뮤니티 정화'}}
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
  'Join Central Lobby with this room and invitation code, then select the same activity.',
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
 const detail=(event as CustomEvent<{connected?:unknown;playerCount?:unknown}>).detail;
 connected=detail?.connected===true;
 playerCount=Number.isInteger(detail?.playerCount)?Math.max(0,Math.min(32,detail.playerCount as number)):0;
 if(dialog?.open)render();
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
window.addEventListener('astrix:play-language',()=>{if(dialog?.open)render();});
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change',()=>{if(dialog?.open)render();});
