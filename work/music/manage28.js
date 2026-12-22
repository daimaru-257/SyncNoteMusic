const task28=new Map();
let seq28=0,tagTracks28=[],initialTag28={},picked28=false,history28=null;
function native28(op,options={}){
 const token=++seq28;
 return new Promise((resolve,reject)=>{
  task28.set(token,{resolve,reject});
  try{send('manage28:'+JSON.stringify({...options,op,token}))}catch(e){task28.delete(token);reject(e)}
 });
}
bridge.addEventListener('message',e=>{
 const m=e.data;if(m?.type!=='manage28')return;
 const task=task28.get(m.token);if(!task)return;
 task28.delete(m.token);if(m.error)task.reject(Error(m.error));else task.resolve(m.result);
});
const tagNames28={title:'곡 제목',artist:'아티스트',album:'앨범',albumArtist:'앨범 아티스트',genre:'장르',number:'트랙 번호'};
function tagValues28(){
 const patch={};
 for(const input of all('#tagFields28 input')){
  const key=input.dataset.prop,v=key==='number'?Number(input.value):input.value.trim();
  if(v!==initialTag28[key]&&!(tagTracks28.length>1&&!v))patch[key]=v;
 }
 return patch;
}
function validateTag28(){
 $('commit28').disabled=!picked28&&!Object.keys(tagValues28()).length;
}
async function openTag28(items){
 if(scanning||dirty||pendingLrc)return toast('먼저 가사 저장과 보관함 작업을 마쳐 주세요.');
 const tracks=items.filter(t=>['mp3','flac','wav','m4a','ogg','opus'].includes(t.format));
 if(!tracks.length)return toast('MP3, FLAC, WAV, M4A, OGG, OPUS 파일을 편집할 수 있습니다.');
 const t=tracks[0],many=tracks.length>1;tagTracks28=tracks;picked28=false;
 try{
  initialTag28=many?{}:await native28('tag',{key:t.id});
  art($('artTag28'),t);
  show('tagTitle28',many?tracks.length+'곡 선택':t.filename);
  show('tagHint28',many?'입력하지 않은 항목은 유지합니다.'+(items.length>tracks.length?' 지원되지 않는 '+(items.length-tracks.length)+'곡 제외':''):t.format.toUpperCase()+' · 원본 파일 편집');
  $('extract28').disabled=!t.cover;
  $('tagFields28').replaceChildren();
  for(const [key,title] of Object.entries(tagNames28)){
   if(many&&['title','number'].includes(key))continue;
   const label=make('label','',title),input=document.createElement('input');
   input.dataset.prop=key;input.maxLength=350;input.value=initialTag28[key]??'';
   input.placeholder=many?'변경하지 않음':'미지정';
   if(key==='number'){input.type='number';input.min=0;input.max=9999;input.step=1}
   label.append(input);$('tagFields28').append(label);
  }
  show('tagState28','');validateTag28();$('tag28').showModal();
 }catch(e){toast(e.message)}
}
async function export28(t){
 try{
  const bytes=await native28('export',{key:t.id});
  if(bytes){if($('tag28').open)show('tagState28','표지를 이미지 파일로 저장했습니다.');else toast('표지를 저장했습니다.')}
 }catch(e){toast(e.message)}
}
async function writeTag28(){
 if(!$('tagFields28').querySelectorAll('input:invalid').length){
  const ids=tagTracks28.map(t=>t.id),fields=tagValues28();
  if(!confirm(ids.length+'개 음원에 변경 사항을 저장할까요? 변경 전 파일은 자동 백업됩니다.'))return;
  $('commit28').disabled=true;$('pickCover28').disabled=true;show('tagState28','백업 후 파일을 검증하고 있습니다…');
  try{
    const result=await native28('write',{ids,art:picked28,...fields});
    if(!result.failed.length){$('tag28').close();toast(result.done.length+'곡을 저장했습니다.')}
    else show('tagState28',result.done.length+'곡 저장 · '+result.failed.length+'곡 제외 · '+result.failed[0]);
  }catch(e){show('tagState28',e.message)}
  finally{$('pickCover28').disabled=false;validateTag28()}
 }else show('tagState28','트랙 번호는 0부터 9999 사이의 정수로 입력하세요.');
}
const settingsKeys28=['system40','packages40','labels35','player34','marks34','hotkeys34','rules34','outputs33','startHome32','style31','albums31','plugins31','hidden31','gain31','theme','likes','playlists','annotations','smartRules.v1','equalizer','profiles26','sound26','customBands','listening','volume','desk28','repeat','shuffle'];
function collectSettings28(){
 return Object.fromEntries(settingsKeys28.map(k=>[k,localStorage.getItem(k)]));
}
function snapshotPrefs28(){return native28('saveSettings',{content:JSON.stringify(collectSettings28())})}
function versions28(selectId,button,versions){
 const rows=versions.map(v=>[v.name,v.date.replace(/(....)(..)(..)-(..)(..)(..)/,'$1.$2.$3   $4:$5:$6')+'  ·  '+(v.size<1048576?Math.ceil(v.size/1024)+' KB':(v.size/1048576).toFixed(1)+' MB')]);
 populate26($(selectId),rows.length?rows:[['','저장된 기록 없음']]);
 $(selectId).disabled=$(button).disabled=!rows.length;
}
async function readHistory28(){
 const t=history28;
 show('archiveStatus28','');
 show('historySong28',t&&!hasDemo(t)?t.title:'개인 보관함에서 곡을 선택하세요.');
 const all=await native28('settingsHistory');
 versions28('prefVersions','restorePrefs28',all);
 const versions=t&&!hasDemo(t)?await native28('versions',{key:t.id}):{lyrics:[],audio:[]};
 versions28('lyricVersions','restoreLrc28',versions.lyrics);
 versions28('audioVersions','restoreAudio28',versions.audio);
}
function selectPanel28(id){
 for(const el of all('.panel28'))el.hidden=el.id!==id;
 for(const el of all('[data-panel28]'))el.setAttribute('aria-pressed',el.dataset.panel28===id);
 if(id==='backup28')readHistory28().catch(e=>show('archiveStatus28',e.message));
}
function openSettings28(id='desktop28',track=nowTrack){
 history28=track;selectPanel28(id);$('prefs28').showModal();
}
async function openOldLyrics28(){
 const t=history28;
 const data=await native28('lyrics',{key:t.id,name:$('lyricVersions').value});
 const file=new File([Uint8Array.from(atob(data),v=>v.charCodeAt(0))],$('lyricVersions').value);
 const parsed=await decodeLyrics(file);
 if(live(t)){if(!confirmReplace())return}
 else if(!await choose(t,false))return;
 $('prefs28').close();if($('prefs').open)$('prefs').close();
 switchTo('edit');replaceLyrics(parsed,file.name);delta=0;dirty=true;drawList();render(true);
 toast('백업한 가사를 열었습니다. 확인 후 새 이름으로 저장할 수 있습니다.');
}
let releasePhase28='updates';
async function runUpdate28(auto=false){
 if($('update28').disabled)return;
 $('update28').disabled=true;
 try{
  show('updateStatus28',releasePhase28==='download'?'실행 파일을 받고 검증하는 중…':'공식 릴리스 확인 중…');
  if(releasePhase28==='applyUpdate'){await native28('applyUpdate');show('updateStatus28','새 버전이 준비되었습니다.');return}
  let r=await native28(releasePhase28);
  if(auto&&r.newer&&desktop28.autoFetch)r=await native28('download');
  releasePhase28=r.ready?'applyUpdate':r.newer?'download':'updates';
  show('update28',r.ready?'새 버전 실행':r.newer?'v'+r.version+' 받기':'다시 확인');
  const message=r.ready?'v'+r.version+' 파일 검증 완료':r.newer?'새 버전 v'+r.version+'이 있습니다.':'사용 중인 버전이 최신입니다.';
  show('updateStatus28',message);if(auto&&r.newer)toast(message+' 설정에서 확인하세요.');
 }catch(e){show('updateStatus28','업데이트를 완료하지 못했습니다. '+e.message)}
 finally{$('update28').disabled=false}
}
let lastDraft28=null;
async function backupDraft28(){
 if(!dirty||!nowTrack||isDemo||!doc.rows.length)return;
 const key=nowTrack.id,content=exportLyrics(doc,delta);
 if(lastDraft28?.key===key&&lastDraft28.content===content)return;
 try{await native28('draft',{key,content});lastDraft28={key,content}}
 catch{toast('수정 중인 가사를 자동 백업할 수 없습니다. LRC 저장을 확인하세요.')}
}
function initManage28(){
 setInterval(()=>{if(!testing)backupDraft28()},15000);
 on('desktopPrefs28',()=>openSettings28());
 for(const el of all('[data-panel28]'))el.onclick=()=>selectPanel28(el.dataset.panel28);
 $('tagFields28').oninput=validateTag28;
 on('pickCover28',async()=>{
  try{
   const image=await native28('picture');if(!image)return;
   picked28=true;const box=$('artTag28');box.className='cover';box.style.backgroundImage='url('+image+')';box.style.backgroundPosition='center';
   validateTag28();show('tagState28','저장하면 선택한 표지를 음원에 삽입합니다.');
  }catch(e){show('tagState28',e.message)}
 });
 on('extract28',()=>export28(tagTracks28[0]));
 on('commit28',writeTag28);
 function backupButton(id,fn){
  on(id,async()=>{
   if(writingBackup28||scanning)return;
   writingBackup28=true;
   try{await fn()}catch(e){show('archiveStatus28',e.message)}
   finally{writingBackup28=false}
  });
 }
 let writingBackup28=false;
 backupButton('savePrefs28',async()=>{
  await snapshotPrefs28();await readHistory28();show('archiveStatus28','현재 설정을 보관했습니다. 같은 내용은 한 번만 저장됩니다.');
 });
 backupButton('restorePrefs28',async()=>{
  if(dirty||pendingLrc)return show('archiveStatus28','먼저 가사를 저장하세요.');
  if(!confirm('선택한 시점으로 설정과 보관함 경로를 복원하고 플레이어를 다시 불러올까요? 현재 설정도 백업합니다.'))return;
  const name=$('prefVersions').value;
  const prefs=JSON.parse(await native28('restoreSettings',{name,content:JSON.stringify(collectSettings28())}));
  for(const k of settingsKeys28)if(Object.hasOwn(prefs,k)){
   if(prefs[k]===null)localStorage.removeItem(k);else localStorage.setItem(k,prefs[k]);
  }
  location.reload();
 });
 backupButton('restoreAudio28',async()=>{
  if(dirty||pendingLrc)return show('archiveStatus28','먼저 가사를 저장하세요.');
  if(!confirm('선택한 백업으로 음원 전체를 복원할까요? 현재 파일도 먼저 백업합니다.'))return;
  const key=history28.id,result=await native28('undoTag',{key,ids:[key],name:$('audioVersions').value});
  if(result.done.length){await readHistory28();show('archiveStatus28','음원을 복원했습니다.')}
  else show('archiveStatus28',result.failed[0]);
 });
 backupButton('restoreLrc28',openOldLyrics28);
 on('update28',()=>runUpdate28());
 if(desktop28.autoCheck)setTimeout(()=>runUpdate28(true),3500);
 setInterval(()=>{if(!testing&&!scanning&&!dirty&&nowTrack)snapshotPrefs28().catch(()=>{})},180000);
}
