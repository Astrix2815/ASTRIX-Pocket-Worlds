import { getArcadeCopy } from './astrix-arcade-localization';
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
import { getSavedAppLanguage } from './language';

export const ASTRIX_DISCORD_BOT_PROFILE = 'https://discord.com/users/916666884201189376';
export const ASTRIX_ARCADE_COMMAND = '/arcade';
const DIFFICULTIES: readonly AstrixArcadeDifficulty[] = Object.freeze([
  'initiate', 'adept', 'expert', 'master', 'nightmare', 'impossible'
]);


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
const openArcadeDialog = ():void => {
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
};
openButton?.addEventListener('click',openArcadeDialog);
window.addEventListener('astrix:arcade-open',openArcadeDialog);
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
