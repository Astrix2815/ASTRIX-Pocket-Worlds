import {
  addNexusPhoto,
  createNexusClipStoryboard,
  createNexusCreatorStudio,
  createNexusLookbook,
  createNexusPhotoAlbum,
  serializeNexusCreatorStudio,
  parseNexusCreatorStudio,
  type NexusCreatorStudioState
} from './nexus-creator-studio';
import type { WorldClockState } from '../core/world-clock';
import { getSavedAppLanguage, type AppLanguage } from './language';
import { readPlayerSave, updatePlayerSave } from '../storage/player-save';

const STORAGE_KEY = 'astrix:nexus-creator-studio:v1';
const COPY: Readonly<Record<AppLanguage, {
  title:string; location:string; shotTitle:string; caption:string; saveMemory:string;
  clipTitle:string; makeClip:string; lookbookTitle:string; makeLookbook:string;
  photos:string; clips:string; looks:string; privateNote:string; empty:string;
  saved:string; error:string; placeholder:string;
}>> = {
  en:{title:'Creator Studio',location:'Current scene',shotTitle:'Memory title',caption:'Caption / moment',saveMemory:'Save private memory note',clipTitle:'Short-clip storyboard',makeClip:'Create storyboard',lookbookTitle:'Fashion lookbook',makeLookbook:'Create lookbook',photos:'Memory notes',clips:'Storyboards',looks:'Lookbooks',privateNote:'These are private creator records saved on this device. Photo entries are shot notes, not image files; storyboards are plans, not rendered videos. No public sharing or cloud upload occurs.',empty:'Nothing created yet.',saved:'Saved in your private Creator Studio.',error:'Could not save this creator record.',placeholder:'Describe the moment…'},
  vi:{title:'Xưởng sáng tạo',location:'Khung cảnh hiện tại',shotTitle:'Tên kỷ niệm',caption:'Chú thích / khoảnh khắc',saveMemory:'Lưu ghi chú kỷ niệm riêng tư',clipTitle:'Kịch bản clip ngắn',makeClip:'Tạo storyboard',lookbookTitle:'Lookbook thời trang',makeLookbook:'Tạo lookbook',photos:'Ghi chú khoảnh khắc',clips:'Storyboard',looks:'Lookbook',privateNote:'Đây là hồ sơ sáng tạo riêng tư lưu trên thiết bị. Mục ảnh chỉ là ghi chú khung hình, không phải tệp ảnh; storyboard là bản kế hoạch, không phải video đã render. Không có chia sẻ công khai hay tải lên cloud.',empty:'Chưa có nội dung.',saved:'Đã lưu vào Creator Studio riêng tư.',error:'Không thể lưu nội dung sáng tạo này.',placeholder:'Mô tả khoảnh khắc…'},
  ja:{title:'クリエイタースタジオ',location:'現在のシーン',shotTitle:'思い出のタイトル',caption:'キャプション / 瞬間',saveMemory:'プライベートメモを保存',clipTitle:'ショート動画ストーリーボード',makeClip:'絵コンテを作成',lookbookTitle:'ファッションルックブック',makeLookbook:'ルックブックを作成',photos:'思い出メモ',clips:'絵コンテ',looks:'ルックブック',privateNote:'記録はこの端末にのみ保存されます。写真項目は撮影メモで画像ファイルではありません。絵コンテは動画ではありません。公開共有やクラウドへのアップロードは行いません。',empty:'まだ作成されていません。',saved:'プライベートスタジオに保存しました。',error:'保存できませんでした。',placeholder:'この瞬間を説明…'},
  'zh-CN':{title:'创作者工作室',location:'当前场景',shotTitle:'回忆标题',caption:'说明 / 瞬间',saveMemory:'保存私人回忆记录',clipTitle:'短片分镜',makeClip:'创建分镜',lookbookTitle:'时尚造型册',makeLookbook:'创建造型册',photos:'回忆记录',clips:'分镜',looks:'造型册',privateNote:'这些是保存在本设备上的私人创作记录。照片条目只是拍摄笔记，并非图片文件；分镜只是计划，并非渲染视频。不会公开分享或上传云端。',empty:'还没有创作内容。',saved:'已保存到私人创作者工作室。',error:'无法保存此创作记录。',placeholder:'描述这个瞬间…'},
  hi:{title:'क्रिएटर स्टूडियो',location:'वर्तमान दृश्य',shotTitle:'याद का शीर्षक',caption:'कैप्शन / पल',saveMemory:'निजी याद नोट सहेजें',clipTitle:'शॉर्ट-क्लिप स्टोरीबोर्ड',makeClip:'स्टोरीबोर्ड बनाएँ',lookbookTitle:'फ़ैशन लुकबुक',makeLookbook:'लुकबुक बनाएँ',photos:'याद नोट',clips:'स्टोरीबोर्ड',looks:'लुकबुक',privateNote:'ये निजी रिकॉर्ड इसी डिवाइस पर सहेजे जाते हैं। फोटो प्रविष्टियाँ केवल शॉट नोट हैं, छवि फ़ाइलें नहीं; स्टोरीबोर्ड वीडियो रेंडर नहीं करता। सार्वजनिक साझा या क्लाउड अपलोड नहीं होता।',empty:'अभी कुछ नहीं बनाया गया।',saved:'निजी Creator Studio में सहेजा गया।',error:'रिकॉर्ड सहेजा नहीं जा सका।',placeholder:'इस पल का वर्णन करें…'},
  ko:{title:'크리에이터 스튜디오',location:'현재 장면',shotTitle:'추억 제목',caption:'캡션 / 순간',saveMemory:'비공개 추억 메모 저장',clipTitle:'숏클립 스토리보드',makeClip:'스토리보드 만들기',lookbookTitle:'패션 룩북',makeLookbook:'룩북 만들기',photos:'추억 메모',clips:'스토리보드',looks:'룩북',privateNote:'기록은 이 기기에 비공개로 저장됩니다. 사진 항목은 촬영 메모이며 이미지 파일이 아닙니다. 스토리보드는 계획일 뿐 렌더링된 영상이 아닙니다. 공개 공유나 클라우드 업로드는 없습니다.',empty:'아직 만든 항목이 없습니다.',saved:'비공개 크리에이터 스튜디오에 저장했습니다.',error:'기록을 저장하지 못했습니다.',placeholder:'이 순간을 설명하세요…'}
};
function isRecord(value:unknown):value is Record<string,unknown>{return Boolean(value)&&typeof value==='object'&&!Array.isArray(value);}
function newId(prefix:string):string{return prefix+'-'+crypto.randomUUID().replaceAll('-','').slice(0,18);}
function emptyState():NexusCreatorStudioState{return createNexusCreatorStudio();}
function loadState():NexusCreatorStudioState{
  const save=readPlayerSave(window.localStorage);
  const canonical=save.worldSystems.creatorStudio;
  const hasUnifiedRecords=canonical.photos.length>0||canonical.albums.length>0||
    canonical.clips.length>0||canonical.lookbooks.length>0;
  if(hasUnifiedRecords)return canonical;
  try{
    const raw=window.localStorage.getItem(STORAGE_KEY);
    if(!raw||raw.length>256*1024)return canonical;
    const restored=parseNexusCreatorStudio(JSON.parse(raw));
    updatePlayerSave(window.localStorage,{
      worldSystems:{...save.worldSystems,creatorStudio:restored}
    });
    window.localStorage.removeItem(STORAGE_KEY);
    return restored;
  }catch{return canonical;}
}
function saveState(state:NexusCreatorStudioState):void{
  serializeNexusCreatorStudio(state);
  const save=readPlayerSave(window.localStorage);
  updatePlayerSave(window.localStorage,{
    worldSystems:{...save.worldSystems,creatorStudio:state}
  });
  try{window.localStorage.removeItem(STORAGE_KEY);}catch{/* The v8 envelope already contains Creator Studio. */}
}
function makeNode<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,label:string):HTMLElementTagNameMap[K]{
  const node=document.createElement(tag);node.className=cls;node.textContent=label;return node;
}
const dialog=document.querySelector<HTMLDialogElement>('#play-creator-dialog');
const locationLabel=document.querySelector<HTMLElement>('#creator-location');
const status=document.querySelector<HTMLElement>('#creator-status');
const titleInput=document.querySelector<HTMLInputElement>('#creator-memory-title');
const captionInput=document.querySelector<HTMLTextAreaElement>('#creator-memory-caption');
const clipInput=document.querySelector<HTMLInputElement>('#creator-clip-title');
const lookbookInput=document.querySelector<HTMLInputElement>('#creator-lookbook-title');
const memoryButton=document.querySelector<HTMLButtonElement>('#creator-save-memory');
const clipButton=document.querySelector<HTMLButtonElement>('#creator-save-clip');
const lookbookButton=document.querySelector<HTMLButtonElement>('#creator-save-lookbook');
const closeButton=document.querySelector<HTMLButtonElement>('#creator-close');
const memoriesRoot=document.querySelector<HTMLElement>('#creator-memories');
const clipsRoot=document.querySelector<HTMLElement>('#creator-storyboards');
const lookbooksRoot=document.querySelector<HTMLElement>('#creator-lookbooks');
let state=emptyState();
let worldId='astrix-multiverse-lobby';
let sceneId='city-building-artisan-guild-12';
let capturedAt=new Date().toISOString();
let clock:WorldClockState|null=null;
function renderList(root:HTMLElement|null,label:string,items:readonly {id:string;title:string;meta:string}[],empty:string):void{
  if(!root)return;
  root.replaceChildren(makeNode('strong','creator-list-heading',label));
  if(!items.length){root.append(makeNode('small','creator-list-empty',empty));return;}
  for(const item of items.slice(-12).reverse()){
    const row=document.createElement('article');row.className='creator-list-row';
    row.append(makeNode('strong','',item.title),makeNode('small','',item.meta));
    root.append(row);
  }
}
function render():void{
  if(!dialog)return;
  const copy=COPY[getSavedAppLanguage()];
  if(locationLabel)locationLabel.textContent=copy.location+' · '+sceneId;
  renderList(memoriesRoot,copy.photos,state.photos.map((photo)=>({id:photo.id,title:photo.caption||photo.id,meta:photo.capturedAt+' · shot note'})),copy.empty);
  renderList(clipsRoot,copy.clips,state.clips.map((clip)=>({id:clip.id,title:clip.title,meta:clip.durationSeconds+'s · '+clip.sceneIds.length+' scene(s)'})),copy.empty);
  renderList(lookbooksRoot,copy.looks,state.lookbooks.map((book)=>({id:book.id,title:book.title,meta:book.outfitId+' · '+book.poseIds.length+' poses'})),copy.empty);
  const headings=dialog.querySelectorAll<HTMLElement>('[data-creator-copy]');
  headings.forEach((element)=>{const key=element.dataset.creatorCopy as keyof typeof copy|undefined;if(key&&typeof copy[key]==='string')element.textContent=copy[key] as string;});
  if(captionInput)captionInput.placeholder=copy.placeholder;
  if(status&&!status.textContent)status.textContent=copy.privateNote;
}
function showStatus(message:string,error=false):void{
  if(!status)return;status.textContent=message;status.dataset.state=error?'error':'ready';
}
function persist(next:NexusCreatorStudioState,message:string):void{
  try{saveState(next);state=next;showStatus(message);render();}
  catch(error){showStatus(error instanceof Error?error.message:COPY[getSavedAppLanguage()].error,true);}
}
memoryButton?.addEventListener('click',()=>{
  const copy=COPY[getSavedAppLanguage()];
  const caption=(captionInput?.value??'').trim();
  const title=(titleInput?.value??'').trim().slice(0,64);
  if(!caption){showStatus(copy.placeholder,true);return;}
  try{
    const photoId=newId('memory');
    const photo= {id:photoId,worldId,sceneId,capturedAt,poseId:'standing',outfitId:'current-look',caption:((title?title+' · ':'')+caption).slice(0,240),visibility:'private' as const};
    const withPhoto=addNexusPhoto(state,photo);
    const album=createNexusPhotoAlbum(withPhoto,{
      id:newId('album'),title:title||'Nexus memories',assetIds:[photoId],createdAt:capturedAt,visibility:'private'
    });
    persist(album,copy.saved);
    if(captionInput)captionInput.value='';
  }catch(error){showStatus(error instanceof Error?error.message:copy.error,true);}
});
clipButton?.addEventListener('click',()=>{
  const copy=COPY[getSavedAppLanguage()];
  const title=(clipInput?.value??'').trim();
  if(!title){showStatus(copy.error,true);return;}
  try{
    const next=createNexusClipStoryboard(state,{
      id:newId('clip'),title,templateId:'nexus-city-montage',sceneIds:[sceneId],
      soundCueIds:['ambient-city'],durationSeconds:15,visibility:'private',createdAt:capturedAt
    });
    persist(next,copy.saved);if(clipInput)clipInput.value='';
  }catch(error){showStatus(error instanceof Error?error.message:copy.error,true);}
});
lookbookButton?.addEventListener('click',()=>{
  const copy=COPY[getSavedAppLanguage()];
  const title=(lookbookInput?.value??'').trim();
  if(!title){showStatus(copy.error,true);return;}
  try{
    const next=createNexusLookbook(state,{
      id:newId('lookbook'),title,outfitId:'current-look',poseIds:['front','side','walking'],
      sceneId,tags:['nexus-city','private'],createdAt:capturedAt
    });
    persist(next,copy.saved);if(lookbookInput)lookbookInput.value='';
  }catch(error){showStatus(error instanceof Error?error.message:copy.error,true);}
});
closeButton?.addEventListener('click',()=>dialog?.close());
dialog?.addEventListener('click',(event)=>{if(event.target===dialog)dialog.close();});
window.addEventListener('astrix:world-clock',(event)=>{
  const detail=(event as CustomEvent<{worldTimeMs?:unknown}>).detail;
  if(!Number.isSafeInteger(detail?.worldTimeMs))return;
  clock={schemaVersion:1,worldTimeMs:detail.worldTimeMs as number,realMsRemainder:0,paused:false};
});
window.addEventListener('astrix:creator-studio-open',(event)=>{
  const detail=(event as CustomEvent<{worldId?:unknown;sceneId?:unknown;worldTimeMs?:unknown}>).detail;
  if(typeof detail?.worldId==='string'&&/^[a-z0-9_-]{2,64}$/i.test(detail.worldId))worldId=detail.worldId;
  if(typeof detail?.sceneId==='string'&&/^[a-z0-9_-]{2,64}$/i.test(detail.sceneId))sceneId=detail.sceneId;
  if(Number.isSafeInteger(detail?.worldTimeMs)) clock={schemaVersion:1,worldTimeMs:detail.worldTimeMs as number,realMsRemainder:0,paused:false};
  capturedAt=clock?new Date(clock.worldTimeMs).toISOString():new Date().toISOString();
  state=loadState();
  if(dialog&&!dialog.open)dialog.showModal();
  if(status)status.textContent='';
  render();
});
window.addEventListener('astrix:play-state',(event)=>{
  const detail=(event as CustomEvent<{active?:unknown}>).detail;
  if(detail?.active===false&&dialog?.open)dialog.close();
});
window.addEventListener('astrix:play-language',render);
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change',render);
