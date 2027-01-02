import {
  addNexusPhoto,
  deleteNexusPhoto,
  updateNexusPhoto,
  updateNexusPhotoAlbumVisibility,
  reorderNexusPhotoAlbum,
  createNexusClipStoryboard,
  deleteNexusClipStoryboard,
  createNexusCreatorStudio,
  createNexusLookbook,
  createNexusPhotoAlbum,
  importNexusCloudPhoto,
  linkNexusPhotoCloudBackup,
  serializeNexusCreatorStudio,
  parseNexusCreatorStudio,
  type NexusCreatorStudioState
} from './nexus-creator-studio';
import { getPlayerAssetsClient, getPlayerSaveCloudClient, isOnlineAccountConfigured } from './auth-client';
import { syncNexusWorldSystemAreasToCloud } from './nexus-world-systems-cloud-sync';
import type { PlayerCloudAsset } from './player-assets';
import type { WorldClockState } from '../core/world-clock';
import { getSavedAppLanguage, type AppLanguage } from './language';
import { readPlayerSave, updatePlayerSave } from '../storage/player-save';
import { deleteNexusCreatorMediaBlob, getNexusCreatorMediaBlob, saveNexusCreatorMediaBlob, recordNexusCreatorCanvasClip, NEXUS_CREATOR_CLIP_DURATION_MS } from './nexus-creator-media';

const STORAGE_KEY = 'astrix:nexus-creator-studio:v1';
const COPY: Readonly<Record<AppLanguage, {
  title:string; location:string; shotTitle:string; caption:string; saveMemory:string;
  clipTitle:string; makeClip:string; lookbookTitle:string; makeLookbook:string;
  photos:string; clips:string; looks:string; privateNote:string; empty:string;
  saved:string; error:string; placeholder:string; recordClip:string; recording:string; clipSaved:string;
  cloudBackup:string; cloudUploading:string; cloudBackedUp:(id:string)=>string; cloudBackupMissing:string;
  cloudBrowse:string; cloudLoading:string; cloudImport:string; cloudImported:string; cloudAlreadyImported:string;
  cloudImportedCaption:string; cloudAlbumTitle:string; cloudEmpty:string;
}>> = {
  en:{title:'Creator Studio',location:'Current scene',shotTitle:'Memory title',caption:'Caption / moment',saveMemory:'Capture & save photo',recordClip:'Record 8-second clip',recording:'Recording an 8-second silent clip…',clipSaved:'Your private video clip was saved on this device.',clipTitle:'Short-clip storyboard',makeClip:'Create storyboard',lookbookTitle:'Fashion lookbook',makeLookbook:'Create lookbook',photos:'Memory notes',clips:'Storyboards',looks:'Lookbooks',privateNote:'Photos and silent clips stay in this device’s IndexedDB; captions and storyboard metadata are in Player Save v8. You can manually back up a photo to your private cloud image library; WebM videos remain local. Nothing uploads automatically.',empty:'Nothing created yet.',saved:'Saved in your private Creator Studio.',error:'Could not save this creator record.',placeholder:'Describe the moment…',cloudBackup:'Back up photo privately',cloudUploading:'Uploading photo…',cloudBackedUp:id=>'Private cloud copy saved · '+id,cloudBackupMissing:'The local photo file is not available on this device.',cloudBrowse:'Open private cloud library',cloudLoading:'Loading your private photos…',cloudImport:'Import to Studio',cloudImported:'Cloud photo imported into Creator Studio.',cloudAlreadyImported:'Already in this Studio',cloudImportedCaption:'Imported from your private cloud photo library',cloudAlbumTitle:'Cloud photo memories',cloudEmpty:'No ready cloud photos were found.'},
  vi:{title:'Xưởng sáng tạo',location:'Khung cảnh hiện tại',shotTitle:'Tên kỷ niệm',caption:'Chú thích / khoảnh khắc',saveMemory:'Chụp và lưu ảnh',recordClip:'Quay clip 8 giây',recording:'Đang quay clip không âm thanh trong 8 giây…',clipSaved:'Clip riêng tư đã được lưu trên thiết bị này.',clipTitle:'Kịch bản clip ngắn',makeClip:'Tạo storyboard',lookbookTitle:'Lookbook thời trang',makeLookbook:'Tạo lookbook',photos:'Ghi chú khoảnh khắc',clips:'Storyboard',looks:'Lookbook',privateNote:'Ảnh và clip không âm thanh vẫn lưu trong IndexedDB trên thiết bị này; chú thích và storyboard lưu trong Player Save v8. Bạn có thể chủ động sao lưu ảnh vào thư viện ảnh cloud riêng tư của tài khoản; video WebM vẫn lưu cục bộ. Không có nội dung nào tự động tải lên.',empty:'Chưa có nội dung.',saved:'Đã lưu vào Creator Studio riêng tư.',error:'Không thể lưu nội dung sáng tạo này.',placeholder:'Mô tả khoảnh khắc…',cloudBackup:'Sao lưu ảnh lên cloud riêng tư',cloudUploading:'Đang tải ảnh lên…',cloudBackedUp:id=>'Đã sao lưu vào cloud riêng tư · '+id,cloudBackupMissing:'Không tìm thấy file ảnh cục bộ trên thiết bị này.',cloudBrowse:'Mở thư viện ảnh cloud riêng tư',cloudLoading:'Đang tải ảnh riêng tư…',cloudImport:'Nhập vào Studio',cloudImported:'Đã nhập ảnh cloud vào Creator Studio.',cloudAlreadyImported:'Ảnh đã có trong Studio',cloudImportedCaption:'Đã nhập từ thư viện ảnh cloud riêng tư',cloudAlbumTitle:'Kỷ niệm từ cloud',cloudEmpty:'Không tìm thấy ảnh cloud sẵn sàng.'},
  ja:{title:'クリエイタースタジオ',location:'現在のシーン',shotTitle:'思い出のタイトル',caption:'キャプション / 瞬間',saveMemory:'写真を撮影して保存',recordClip:'8秒の動画を録画',recording:'音声なしの動画を8秒間録画しています…',clipSaved:'プライベート動画をこの端末に保存しました。',clipTitle:'ショート動画ストーリーボード',makeClip:'絵コンテを作成',lookbookTitle:'ファッションルックブック',makeLookbook:'ルックブックを作成',photos:'思い出メモ',clips:'絵コンテ',looks:'ルックブック',privateNote:'写真と無音クリップはこの端末のIndexedDBに保存され、キャプションと絵コンテ情報はPlayer Save v8に保存されます。写真は操作して自分専用のクラウド画像ライブラリにバックアップできます。WebM動画はローカルに残り、自動アップロードはされません。',empty:'まだ作成されていません。',saved:'プライベートスタジオに保存しました。',error:'保存できませんでした。',placeholder:'この瞬間を説明…',cloudBackup:'写真を非公開クラウドに保存',cloudUploading:'写真をアップロード中…',cloudBackedUp:id=>'非公開クラウドに保存済み · '+id,cloudBackupMissing:'この端末にローカル写真ファイルがありません。',cloudBrowse:'非公開クラウドライブラリを開く',cloudLoading:'写真を読み込み中…',cloudImport:'スタジオに取り込む',cloudImported:'クラウド写真をCreator Studioに取り込みました。',cloudAlreadyImported:'このスタジオに取り込み済み',cloudImportedCaption:'非公開クラウド写真ライブラリから取り込みました',cloudAlbumTitle:'クラウドの思い出',cloudEmpty:'利用可能なクラウド写真はありません。'},
  'zh-CN':{title:'创作者工作室',location:'当前场景',shotTitle:'回忆标题',caption:'说明 / 瞬间',saveMemory:'拍摄并保存照片',recordClip:'录制8秒短片',recording:'正在录制8秒无声短片…',clipSaved:'私人短片已保存在此设备上。',clipTitle:'短片分镜',makeClip:'创建分镜',lookbookTitle:'时尚造型册',makeLookbook:'创建造型册',photos:'回忆记录',clips:'分镜',looks:'造型册',privateNote:'照片和无声短片保存在本设备的IndexedDB中，说明文字和分镜信息保存在Player Save v8中。你可以手动将照片备份到个人私有云图片库；WebM视频仍保存在本地。不会自动上传任何内容。',empty:'还没有创作内容。',saved:'已保存到私人创作者工作室。',error:'无法保存此创作记录。',placeholder:'描述这个瞬间…',cloudBackup:'备份照片到私人云端',cloudUploading:'正在上传照片…',cloudBackedUp:id=>'已保存私人云端副本 · '+id,cloudBackupMissing:'此设备上找不到本地照片文件。',cloudBrowse:'打开私人云端图库',cloudLoading:'正在加载私人照片…',cloudImport:'导入工作室',cloudImported:'已将云端照片导入创作者工作室。',cloudAlreadyImported:'已存在于工作室',cloudImportedCaption:'从个人私有云照片库导入',cloudAlbumTitle:'云端回忆',cloudEmpty:'没有找到可用的云端照片。'},
  hi:{title:'क्रिएटर स्टूडियो',location:'वर्तमान दृश्य',shotTitle:'याद का शीर्षक',caption:'कैप्शन / पल',saveMemory:'फ़ोटो लें और सहेजें',recordClip:'8 सेकंड की क्लिप रिकॉर्ड करें',recording:'8 सेकंड की मूक क्लिप रिकॉर्ड हो रही है…',clipSaved:'आपकी निजी वीडियो क्लिप इस डिवाइस पर सहेजी गई।',clipTitle:'शॉर्ट-क्लिप स्टोरीबोर्ड',makeClip:'स्टोरीबोर्ड बनाएँ',lookbookTitle:'फ़ैशन लुकबुक',makeLookbook:'लुकबुक बनाएँ',photos:'याद नोट',clips:'स्टोरीबोर्ड',looks:'लुकबुक',privateNote:'फ़ोटो और मूक क्लिप इस डिवाइस के IndexedDB में रहती हैं; कैप्शन और स्टोरीबोर्ड जानकारी Player Save v8 में रहती है। आप फ़ोटो को अपनी निजी क्लाउड इमेज लाइब्रेरी में हाथ से बैकअप कर सकते हैं; WebM वीडियो स्थानीय रहते हैं। कुछ भी अपने-आप अपलोड नहीं होता।',empty:'अभी कुछ नहीं बनाया गया।',saved:'निजी Creator Studio में सहेजा गया।',error:'रिकॉर्ड सहेजा नहीं जा सका।',placeholder:'इस पल का वर्णन करें…',cloudBackup:'निजी क्लाउड में फ़ोटो बैकअप करें',cloudUploading:'फ़ोटो अपलोड हो रही है…',cloudBackedUp:id=>'निजी क्लाउड कॉपी सहेजी गई · '+id,cloudBackupMissing:'इस डिवाइस पर स्थानीय फ़ोटो फ़ाइल उपलब्ध नहीं है।',cloudBrowse:'निजी क्लाउड लाइब्रेरी खोलें',cloudLoading:'निजी फ़ोटो लोड हो रही हैं…',cloudImport:'स्टूडियो में आयात करें',cloudImported:'क्लाउड फ़ोटो Creator Studio में आयात हुई।',cloudAlreadyImported:'इस स्टूडियो में पहले से मौजूद',cloudImportedCaption:'निजी क्लाउड फ़ोटो लाइब्रेरी से आयातित',cloudAlbumTitle:'क्लाउड की यादें',cloudEmpty:'कोई तैयार क्लाउड फ़ोटो नहीं मिली।'},
  ko:{title:'크리에이터 스튜디오',location:'현재 장면',shotTitle:'추억 제목',caption:'캡션 / 순간',saveMemory:'사진 촬영 및 저장',recordClip:'8초 클립 녹화',recording:'8초 무음 클립을 녹화하는 중…',clipSaved:'비공개 영상 클립을 이 기기에 저장했습니다.',clipTitle:'숏클립 스토리보드',makeClip:'스토리보드 만들기',lookbookTitle:'패션 룩북',makeLookbook:'룩북 만들기',photos:'추억 메모',clips:'스토리보드',looks:'룩북',privateNote:'사진과 무음 클립은 이 기기의 IndexedDB에 저장되고 캡션과 스토리보드 정보는 Player Save v8에 저장됩니다. 사진은 계정의 비공개 클라우드 이미지 라이브러리에 직접 백업할 수 있으며 WebM 영상은 로컬에 남습니다. 자동 업로드는 없습니다.',empty:'아직 만든 항목이 없습니다.',saved:'비공개 크리에이터 스튜디오에 저장했습니다.',error:'기록을 저장하지 못했습니다.',placeholder:'이 순간을 설명하세요…',cloudBackup:'사진을 비공개 클라우드에 백업',cloudUploading:'사진 업로드 중…',cloudBackedUp:id=>'비공개 클라우드 사본 저장됨 · '+id,cloudBackupMissing:'이 기기에서 로컬 사진 파일을 찾을 수 없습니다.',cloudBrowse:'비공개 클라우드 라이브러리 열기',cloudLoading:'비공개 사진 불러오는 중…',cloudImport:'스튜디오로 가져오기',cloudImported:'클라우드 사진을 Creator Studio로 가져왔습니다.',cloudAlreadyImported:'이미 이 스튜디오에 있음',cloudImportedCaption:'비공개 클라우드 사진 라이브러리에서 가져옴',cloudAlbumTitle:'클라우드 추억',cloudEmpty:'가져올 수 있는 클라우드 사진이 없습니다.'}
};
const CREATOR_CLOUD_SYNC_COPY: Readonly<Record<AppLanguage, {
  action: string; syncing: string; synced(version: number): string; unavailable: string; failed: string;
}>> = {
  en: { action: 'Sync Studio metadata to cloud', syncing: 'Syncing Creator Studio metadata…', synced: (version) => 'Creator Studio metadata synced · cloud version ' + version + '.', unavailable: 'Sign in to Pocket Worlds to sync Creator Studio metadata.', failed: 'Could not sync Creator Studio metadata:' },
  vi: { action: 'Đồng bộ dữ liệu Studio lên cloud', syncing: 'Đang đồng bộ metadata Creator Studio…', synced: (version) => 'Đã đồng bộ metadata Creator Studio · phiên bản cloud ' + version + '.', unavailable: 'Hãy đăng nhập Pocket Worlds để đồng bộ Creator Studio.', failed: 'Không thể đồng bộ Creator Studio:' },
  ja: { action: 'スタジオ情報をクラウドに同期', syncing: 'Creator Studioのメタデータを同期しています…', synced: (version) => 'Creator Studioのメタデータを同期しました · クラウド版 ' + version + '。', unavailable: 'Creator Studioを同期するにはPocket Worldsにサインインしてください。', failed: 'Creator Studioを同期できませんでした:' },
  'zh-CN': { action: '将工作室资料同步到云端', syncing: '正在同步创作者工作室资料…', synced: (version) => '创作者工作室资料已同步 · 云端版本 ' + version + '。', unavailable: '请先登录 Pocket Worlds，再同步创作者工作室资料。', failed: '无法同步创作者工作室资料：' },
  hi: { action: 'Studio मेटाडेटा क्लाउड पर सिंक करें', syncing: 'Creator Studio मेटाडेटा सिंक हो रहा है…', synced: (version) => 'Creator Studio मेटाडेटा सिंक हुआ · क्लाउड संस्करण ' + version + '.', unavailable: 'Creator Studio सिंक करने से पहले Pocket Worlds में साइन इन करें।', failed: 'Creator Studio सिंक नहीं हो सका:' },
  ko: { action: '스튜디오 메타데이터를 클라우드에 동기화', syncing: '크리에이터 스튜디오 메타데이터를 동기화하는 중…', synced: (version) => '크리에이터 스튜디오 메타데이터 동기화 완료 · 클라우드 버전 ' + version + '.', unavailable: '크리에이터 스튜디오를 동기화하려면 Pocket Worlds에 로그인하세요.', failed: '크리에이터 스튜디오를 동기화하지 못했습니다:' }
};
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
const recordClipButton=document.querySelector<HTMLButtonElement>('#creator-record-clip');
const lookbookButton=document.querySelector<HTMLButtonElement>('#creator-save-lookbook');
const closeButton=document.querySelector<HTMLButtonElement>('#creator-close');
const memoriesRoot=document.querySelector<HTMLElement>('#creator-memories');
const albumsRoot=document.querySelector<HTMLElement>('#creator-albums');
const mediaObjectUrls=new Set<string>();
let galleryRenderVersion=0;
const clipObjectUrls=new Set<string>();
let clipRenderVersion=0;
const clipsRoot=document.querySelector<HTMLElement>('#creator-storyboards');
const lookbooksRoot=document.querySelector<HTMLElement>('#creator-lookbooks');
let cloudAssets:PlayerCloudAsset[]|null=null;
let cloudLibraryLoading=false;
let cloudSaveSyncBusy=false;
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
async function renderPhotoGallery(copy:typeof COPY[AppLanguage]):Promise<void>{
  const version=++galleryRenderVersion;
  for(const url of mediaObjectUrls)URL.revokeObjectURL(url);
  mediaObjectUrls.clear();
  if(!memoriesRoot)return;
  memoriesRoot.replaceChildren(makeNode('strong','creator-list-heading',copy.photos));
  const syncCopy=CREATOR_CLOUD_SYNC_COPY[getSavedAppLanguage()];
  const cloudSaveButton=makeNode('button','button button-quiet',cloudSaveSyncBusy?syncCopy.syncing:syncCopy.action);
  cloudSaveButton.id='creator-cloud-sync-save';
  cloudSaveButton.type='button';
  cloudSaveButton.title=isOnlineAccountConfigured()?syncCopy.action:syncCopy.unavailable;
  cloudSaveButton.disabled=!isOnlineAccountConfigured()||cloudSaveSyncBusy;
  cloudSaveButton.addEventListener('click',async()=>{
    if(cloudSaveSyncBusy)return;
    if(!isOnlineAccountConfigured()){showStatus(syncCopy.unavailable,true);return;}
    cloudSaveSyncBusy=true;
    cloudSaveButton.disabled=true;
    cloudSaveButton.textContent=syncCopy.syncing;
    showStatus(syncCopy.syncing);
    try{
      const result=await syncNexusWorldSystemAreasToCloud(
        getPlayerSaveCloudClient(),
        readPlayerSave(window.localStorage),
        ['creator-studio']
      );
      showStatus(syncCopy.synced(result.version));
    }catch(error){
      showStatus(syncCopy.failed+' '+(error instanceof Error?error.message:'Unknown error'),true);
    }finally{
      cloudSaveSyncBusy=false;
      void renderPhotoGallery(COPY[getSavedAppLanguage()]);
    }
  });
  const cloudBrowse=makeNode('button','button button-quiet',cloudLibraryLoading?copy.cloudLoading:copy.cloudBrowse);
  cloudBrowse.type='button';cloudBrowse.disabled=!isOnlineAccountConfigured()||cloudLibraryLoading;
  cloudBrowse.addEventListener('click',async()=>{
    cloudLibraryLoading=true;cloudBrowse.disabled=true;cloudBrowse.textContent=copy.cloudLoading;
    try{
      cloudAssets=(await getPlayerAssetsClient().list()).filter(asset=>asset.status==='ready');
      showStatus(cloudAssets.length?copy.cloudBrowse:copy.cloudEmpty);
    }catch(error){showStatus(error instanceof Error?error.message:copy.error,true);}
    finally{
      cloudLibraryLoading=false;
      if(version===galleryRenderVersion)void renderPhotoGallery(COPY[getSavedAppLanguage()]);
    }
  });
  memoriesRoot.append(cloudSaveButton,cloudBrowse);
  if(cloudAssets){
    if(!cloudAssets.length)memoriesRoot.append(makeNode('small','creator-list-empty',copy.cloudEmpty));
    for(const asset of [...cloudAssets].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,40)){
      const row=document.createElement('article');row.className='creator-cloud-photo-row';
      const meta=makeNode('small','creator-photo-meta',asset.width+' × '+asset.height+' · '+Math.ceil(asset.byteSize/1024)+' KB · '+new Date(asset.createdAt).toLocaleString());
      const photoId='cloud-'+asset.id.replaceAll('-','');
      const alreadyImported=state.photos.some(photo=>photo.id===photoId);
      const importButton=makeNode('button','button button-quiet',alreadyImported?copy.cloudAlreadyImported:copy.cloudImport);
      importButton.type='button';importButton.disabled=alreadyImported;
      importButton.addEventListener('click',async()=>{
        if(state.photos.some(photo=>photo.id===photoId)){importButton.disabled=true;importButton.textContent=copy.cloudAlreadyImported;return;}
        importButton.disabled=true;importButton.textContent=copy.cloudLoading;let stored=false;
        try{
          const imported=importNexusCloudPhoto(
            state,asset,worldId,sceneId,new Date().toISOString(),
            copy.cloudImportedCaption,copy.cloudAlbumTitle
          );
          if(imported.alreadyImported){importButton.textContent=copy.cloudAlreadyImported;return;}
          const blob=await getPlayerAssetsClient().download(asset.id);
          await saveNexusCreatorMediaBlob(imported.photoId,blob);stored=true;
          persist(imported.state,copy.cloudImported);
        }catch(error){
          if(stored)await deleteNexusCreatorMediaBlob(photoId).catch(()=>{});
          importButton.disabled=false;importButton.textContent=copy.cloudImport;
          showStatus(error instanceof Error?error.message:copy.error,true);
        }
      });
      row.append(meta,importButton);memoriesRoot.append(row);
    }
  }
  if(!state.photos.length)memoriesRoot.append(makeNode('small','creator-list-empty',copy.empty));
  for(const photo of [...state.photos].reverse().slice(0,24)){
    const row=document.createElement('article');row.className='creator-photo-card';row.dataset.photoId=photo.id;
    const preview=document.createElement('img');preview.className='creator-photo-preview';preview.alt=photo.caption||'Nexus City memory';preview.loading='lazy';
    const copyColumn=document.createElement('div');copyColumn.className='creator-photo-copy';
    const caption=document.createElement('textarea');caption.className='creator-photo-caption';caption.maxLength=240;caption.value=photo.caption;caption.setAttribute('aria-label','Photo caption');
    const audience=document.createElement('select');audience.className='creator-photo-audience';audience.setAttribute('aria-label','Photo visibility');
    for(const [value,label] of [['private','Private'],['friends','Friends'],['public','Public']]){const option=document.createElement('option');option.value=value;option.textContent=label;audience.append(option);}
    audience.value=photo.visibility;
    const actions=document.createElement('div');actions.className='creator-photo-actions';
    const save=makeNode('button','button button-quiet','Save changes');save.type='button';save.dataset.action='save-photo';
    const remove=makeNode('button','button button-quiet','Delete');remove.type='button';remove.dataset.action='delete-photo';
    const alreadyBackedUp=!!photo.cloudAssetId;
    const cloudBackup=makeNode('button','button button-quiet',
      alreadyBackedUp?copy.cloudBackedUp(photo.cloudAssetId!.slice(0,8)):copy.cloudBackup);
    cloudBackup.type='button';
    cloudBackup.disabled=alreadyBackedUp||!isOnlineAccountConfigured();
    cloudBackup.title=alreadyBackedUp
      ?'This photo already has a private cloud copy.'
      :cloudBackup.disabled
        ?'Sign in and configure private cloud image storage to back up photos.'
        :'Upload a private copy to your account cloud image library.';
    const meta=makeNode('small','creator-photo-meta',new Date(photo.capturedAt).toLocaleString()+' · '+photo.sceneId+
      (photo.cloudAssetId?' · '+copy.cloudBackedUp(photo.cloudAssetId.slice(0,8)):''));
    cloudBackup.addEventListener('click',async()=>{
      cloudBackup.disabled=true;cloudBackup.textContent=copy.cloudUploading;
      try{
        const blob=await getNexusCreatorMediaBlob(photo.id);
        if(!blob)throw new Error(copy.cloudBackupMissing);
        const uploaded=await getPlayerAssetsClient().upload(blob);
        const backedUpAt=new Date().toISOString();
        const next=linkNexusPhotoCloudBackup(state,photo.id,uploaded.id,backedUpAt);
        // Persist the cloud UUID in Player Save v8 before presenting success.
        saveState(next);
        state=next;
        showStatus(copy.cloudBackedUp(uploaded.id.slice(0,8)));
        render();
      }catch(error){
        cloudBackup.disabled=!isOnlineAccountConfigured();
        cloudBackup.textContent=copy.cloudBackup;
        showStatus(error instanceof Error?error.message:copy.error,true);
      }
    });
    actions.append(save,remove,cloudBackup);copyColumn.append(caption,audience,actions);
    copyColumn.append(meta);row.append(preview,copyColumn);memoriesRoot.append(row);
    void getNexusCreatorMediaBlob(photo.id).then(async localBlob=>{
      if(localBlob)return localBlob;
      // A Player Save may be restored on a different device where IndexedDB
      // has no local bytes. Rehydrate only photos the owner explicitly backed
      // up; never upload or fetch arbitrary local-only media automatically.
      if(!photo.cloudAssetId||!isOnlineAccountConfigured())return null;
      const cloudBlob=await getPlayerAssetsClient().download(photo.cloudAssetId);
      await saveNexusCreatorMediaBlob(photo.id,cloudBlob);
      return cloudBlob;
    }).then(blob=>{
      if(version!==galleryRenderVersion||!row.isConnected||!blob)return;
      const url=URL.createObjectURL(blob);mediaObjectUrls.add(url);preview.src=url;
    }).catch(()=>{});
  }
  if(!albumsRoot)return;
  albumsRoot.replaceChildren(makeNode('strong','creator-list-heading','Albums'));
  if(!state.albums.length)albumsRoot.append(makeNode('small','creator-list-empty',copy.empty));
  for(const album of [...state.albums].reverse()){
    const card=document.createElement('article');card.className='creator-album-card';
    const heading=document.createElement('div');heading.className='creator-album-heading';
    heading.append(makeNode('strong','',album.title));
    const visibility=document.createElement('select');visibility.dataset.albumId=album.id;visibility.className='creator-photo-audience';visibility.setAttribute('aria-label','Album visibility');
    for(const [value,label] of [['private','Private'],['friends','Friends'],['public','Public']]){const option=document.createElement('option');option.value=value;option.textContent=label;visibility.append(option);}
    visibility.value=album.visibility;heading.append(visibility);card.append(heading);
    const order=document.createElement('div');order.className='creator-album-order';
    album.assetIds.forEach((photoId,index)=>{
      const photo=state.photos.find(item=>item.id===photoId);if(!photo)return;
      const item=makeNode('span','',photo.caption||photoId);item.title=photoId;
      const up=makeNode('button','button button-quiet','↑');up.type='button';up.dataset.action='album-move';up.dataset.albumId=album.id;up.dataset.photoId=photoId;up.dataset.direction='-1';up.disabled=index===0;
      const down=makeNode('button','button button-quiet','↓');down.type='button';down.dataset.action='album-move';down.dataset.albumId=album.id;down.dataset.photoId=photoId;down.dataset.direction='1';down.disabled=index===album.assetIds.length-1;
      const entry=document.createElement('div');entry.className='creator-album-order-item';entry.append(item,up,down);order.append(entry);
    });
    card.append(order);albumsRoot.append(card);
  }
}
async function renderClipGallery(copy:typeof COPY[AppLanguage]):Promise<void>{
  const version=++clipRenderVersion;
  for(const url of clipObjectUrls)URL.revokeObjectURL(url);
  clipObjectUrls.clear();
  if(!clipsRoot)return;
  clipsRoot.replaceChildren(makeNode('strong','creator-list-heading',copy.clips));
  if(!state.clips.length){clipsRoot.append(makeNode('small','creator-list-empty',copy.empty));return;}
  for(const clip of [...state.clips].reverse().slice(0,12)){
    const card=document.createElement('article');card.className='creator-clip-card';
    card.append(makeNode('strong','',clip.title));
    const meta=makeNode('small','creator-photo-meta',clip.durationSeconds+'s · '+clip.sceneIds.length+' scene(s) · private');
    const preview=document.createElement('video');preview.className='creator-clip-preview';preview.controls=true;preview.muted=true;preview.playsInline=true;preview.preload='metadata';preview.hidden=true;
    const actions=document.createElement('div');actions.className='creator-photo-actions';
    const remove=makeNode('button','button button-quiet','Delete clip');remove.type='button';remove.dataset.action='delete-clip';remove.dataset.clipId=clip.id;
    actions.append(remove);
    card.append(preview,meta,actions);clipsRoot.append(card);
    void getNexusCreatorMediaBlob(clip.id).then(blob=>{
      if(version!==clipRenderVersion||!card.isConnected)return;
      if(!blob){meta.textContent+=' · storyboard only on this device';return;}
      const url=URL.createObjectURL(blob);clipObjectUrls.add(url);preview.src=url;preview.hidden=false;
      const download=document.createElement('a');download.className='button button-quiet';download.textContent='Download video';download.href=url;
      download.download=clip.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.webm';
      actions.prepend(download);
      meta.textContent+=' · local video';
    }).catch(()=>{if(version===clipRenderVersion&&card.isConnected)meta.textContent+=' · preview unavailable';});
  }
}
function render():void{
  if(!dialog)return;
  const copy=COPY[getSavedAppLanguage()];
  if(locationLabel)locationLabel.textContent=copy.location+' · '+sceneId;
  void renderPhotoGallery(copy);
  void renderClipGallery(copy);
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
async function captureGameCanvas():Promise<Blob>{
  const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas canvas');
  if(!canvas||canvas.width<1||canvas.height<1)throw new Error('The game canvas is not ready. Return to the world and try again.');
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',0.9));
  if(!blob||blob.size<1024)throw new Error('Could not capture the current frame. Move back into the world and try again.');
  if(blob.size>12*1024*1024)throw new Error('This screenshot is too large to store on this device.');
  return blob;
}
memoryButton?.addEventListener('click',async()=>{
  const copy=COPY[getSavedAppLanguage()];
  const caption=(captionInput?.value??'').trim();
  const title=(titleInput?.value??'').trim().slice(0,64);
  if(!caption){showStatus(copy.placeholder,true);return;}
  memoryButton.disabled=true;
  const photoId=newId('memory');
  try{
    const blob=await captureGameCanvas();
    await saveNexusCreatorMediaBlob(photoId,blob);
    const photo={id:photoId,worldId,sceneId,capturedAt,poseId:'standing',outfitId:'current-look',caption:((title?title+' · ':'')+caption).slice(0,240),visibility:'private' as const};
    const withPhoto=addNexusPhoto(state,photo);
    const next=createNexusPhotoAlbum(withPhoto,{id:newId('album'),title:title||'Nexus memories',assetIds:[photoId],createdAt:capturedAt,visibility:'private'});
    persist(next,copy.saved);
    if(captionInput)captionInput.value='';
    if(titleInput)titleInput.value='';
  }catch(error){
    await deleteNexusCreatorMediaBlob(photoId).catch(()=>{});
    showStatus(error instanceof Error?error.message:copy.error,true);
  }finally{memoryButton.disabled=false;}
});
memoriesRoot?.addEventListener('click',async(event)=>{
  const target=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-action]'):null;
  const row=target?.closest<HTMLElement>('[data-photo-id]');const photoId=row?.dataset.photoId;const action=target?.dataset.action;
  if(!photoId||!action)return;
  try{
    if(action==='save-photo'){
      const caption=row?.querySelector<HTMLTextAreaElement>('.creator-photo-caption')?.value??'';
      const visibility=row?.querySelector<HTMLSelectElement>('.creator-photo-audience')?.value;
      const next=updateNexusPhoto(state,photoId,{caption,visibility:visibility as 'private'|'friends'|'public'});
      persist(next,COPY[getSavedAppLanguage()].saved);
    }else if(action==='delete-photo'){
      if(!window.confirm('Delete this photo and remove it from its albums?'))return;
      const next=deleteNexusPhoto(state,photoId);persist(next,COPY[getSavedAppLanguage()].saved);
      await deleteNexusCreatorMediaBlob(photoId);
    }
  }catch(error){showStatus(error instanceof Error?error.message:COPY[getSavedAppLanguage()].error,true);}
});
albumsRoot?.addEventListener('change',(event)=>{
  const select=event.target instanceof HTMLSelectElement?event.target:null;
  const albumId=select?.dataset.albumId;if(!albumId||!select)return;
  try{persist(updateNexusPhotoAlbumVisibility(state,albumId,select.value as 'private'|'friends'|'public'),COPY[getSavedAppLanguage()].saved);}
  catch(error){showStatus(error instanceof Error?error.message:COPY[getSavedAppLanguage()].error,true);}
});
albumsRoot?.addEventListener('click',(event)=>{
  const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-action="album-move"]'):null;
  if(!button)return;
  const album=state.albums.find(item=>item.id===button.dataset.albumId);const photoId=button.dataset.photoId;
  if(!album||!photoId)return;
  const ids=[...album.assetIds];const index=ids.indexOf(photoId);const nextIndex=index+Number(button.dataset.direction);
  if(index<0||nextIndex<0||nextIndex>=ids.length)return;
  [ids[index],ids[nextIndex]]=[ids[nextIndex],ids[index]];
  try{persist(reorderNexusPhotoAlbum(state,album.id,ids),COPY[getSavedAppLanguage()].saved);}
  catch(error){showStatus(error instanceof Error?error.message:COPY[getSavedAppLanguage()].error,true);}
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
recordClipButton?.addEventListener('click',async()=>{
  const copy=COPY[getSavedAppLanguage()];
  const title=(clipInput?.value??'').trim().slice(0,64)||'Nexus City moment';
  const clipId=newId('clip');
  recordClipButton.disabled=true;
  showStatus(copy.recording);
  try{
    const blob=await recordNexusCreatorCanvasClip(NEXUS_CREATOR_CLIP_DURATION_MS);
    await saveNexusCreatorMediaBlob(clipId,blob);
    const next=createNexusClipStoryboard(state,{
      id:clipId,title,templateId:'nexus-city-live-capture',sceneIds:[sceneId],
      soundCueIds:[],durationSeconds:NEXUS_CREATOR_CLIP_DURATION_MS/1000,
      visibility:'private',createdAt:capturedAt
    });
    persist(next,copy.clipSaved);
    if(clipInput)clipInput.value='';
  }catch(error){
    await deleteNexusCreatorMediaBlob(clipId).catch(()=>{});
    showStatus(error instanceof Error?error.message:copy.error,true);
  }finally{recordClipButton.disabled=false;}
});
clipsRoot?.addEventListener('click',async(event)=>{
  const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-action="delete-clip"]'):null;
  const clipId=button?.dataset.clipId;
  if(!clipId)return;
  if(!window.confirm('Delete this clip and its local video file?'))return;
  try{
    await deleteNexusCreatorMediaBlob(clipId);
    persist(deleteNexusClipStoryboard(state,clipId),COPY[getSavedAppLanguage()].saved);
  }catch(error){showStatus(error instanceof Error?error.message:COPY[getSavedAppLanguage()].error,true);}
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
  clock={schemaVersion:2,worldTimeMs:detail.worldTimeMs as number,realMsRemainder:0,paused:false,serverSyncAt:null};
});
window.addEventListener('astrix:creator-studio-open',(event)=>{
  const detail=(event as CustomEvent<{worldId?:unknown;sceneId?:unknown;worldTimeMs?:unknown}>).detail;
  if(typeof detail?.worldId==='string'&&/^[a-z0-9_-]{2,64}$/i.test(detail.worldId))worldId=detail.worldId;
  if(typeof detail?.sceneId==='string'&&/^[a-z0-9_-]{2,64}$/i.test(detail.sceneId))sceneId=detail.sceneId;
  if(Number.isSafeInteger(detail?.worldTimeMs)) clock={schemaVersion:2,worldTimeMs:detail.worldTimeMs as number,realMsRemainder:0,paused:false,serverSyncAt:null};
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
