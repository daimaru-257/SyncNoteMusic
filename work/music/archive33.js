// IndexedDB keeps working copies out of the shared settings quota.
let connection33;
function db33(){
 if(!connection33)connection33=new Promise((resolve,reject)=>{
  const req=indexedDB.open('SyncNoteStudio33',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('versions',{keyPath:'id'}).createIndex('song','song');
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 }).catch(e=>{connection33=null;throw e});
 return connection33;
}
async function record33(op,key){
 const db=await db33();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('versions',op==='get'||op==='list'?'readonly':'readwrite'),store=tx.objectStore('versions');
  const req=op==='list'?store.index('song').getAll(key):store[op](key);
  tx.oncomplete=()=>resolve(req.result);
  tx.onabort=()=>reject(tx.error);
 });
}
const draftKey33=l=>'draft:'+l.track.id;
function openArchive33(l){
 $('title33').value='';show('autosave33','변경 시 자동 저장');
 l.recovering=true;
 l.archiveReady=record33('get',draftKey33(l)).then(async saved=>{
  if(l!==lab30)return;
  if(saved){
   if(!testing&&confirm('저장하지 않은 스튜디오 작업이 있습니다. '+new Date(saved.date).toLocaleString()+' 버전을 복구할까요?\n취소하면 작업 보관함에 사본을 보관합니다.')){
    if(l.rows===l.initial&&!l.editing)restore33(saved);
    else await preserve33(saved);
   }else await preserve33(saved);
  }
  l.recovering=false;
  if(labPending30())schedule33(l);
 }).catch(()=>{if(l===lab30)tip30('임시본에 접근할 수 없습니다. 파일로 자주 내보내세요.')});
}
async function preserve33(saved){
 await record33('put',{...saved,id:crypto.randomUUID(),name:'복구본 · '+new Date(saved.date).toLocaleString()});
 await record33('delete',saved.id);
}
function capture33(l){
 const rows=l.rows.slice();
 if(l.editing){
  const input=document.activeElement,el=input?.closest('#grid30 .row30'),i=el?Array.prototype.indexOf.call($('grid30').children,el):-1;
  if(i>=0)rows[i]={...rows[i],text:field33(el.lastChild.value,...Array.from(el.querySelectorAll('input:not([type=checkbox])'),x=>x.value.trim()))};
 }
 return {id:draftKey33(l),song:l.track.id,date:Date.now(),name:'작업 중 · 임시본',rows,plain:$('text30').value};
}
function schedule33(l){
 clearTimeout(l.saveTimer);
 if(l.recovering)return;
 l.saveTimer=setTimeout(()=>auto33(l),550);
}
async function auto33(l){
 if(l!==lab30||l.recovering)return;
 clearTimeout(l.saveTimer);
 try{
  const dirty=labPending30();
  if(dirty)await record33('put',capture33(l));else await record33('delete',draftKey33(l));
  if(l===lab30)show('autosave33',dirty?'임시 저장 · '+new Date().toLocaleTimeString():'변경 시 자동 저장');
 }catch{if(l===lab30)tip30('임시 저장 실패 · 디스크 공간을 확인하세요.')}
}
function finishArchive33(l,apply){
 clearTimeout(l.saveTimer);
 if(!l.recovering)record33('delete',draftKey33(l)).catch(()=>toast('이전 임시본을 지우지 못했습니다.'));
 l.choice=null;
 for(const id of ['versions33','sample33','pins33','audit33'])$(id).replaceChildren();
}
function restore33(v){
 const l=lab30;
 l.selected.clear();l.anchor=0;
 $('text30').value=v.plain??l.initialText;
 change30(v.rows.slice());tab30(0);seek30(v.rows[0]?.start||0);
 tip30(v.name+'을 불러왔습니다. 편집 적용 전까지 원본은 그대로 유지됩니다.');
}
function selectVersion33(v){
 const l=lab30;l.choice=v;
 for(const b of $('versions33').children)b.classList.toggle('current33',b.dataset.id===v?.id);
 show('name33',v?.name||'미리보기');
 const box=$('sample33');box.replaceChildren();
 for(const id of ['compare33','load33','remove33'])$(id).disabled=!v;
 if(!v){box.append(make('p','','현재 편집본에 이름을 붙여 보관하거나 다른 가사 파일을 추가해 주세요.'));return}
 for(const r of v.rows){
  const el=make('div','bar30','');
  el.append(elementButton('',clock(r.start,true),()=>listen33(r.start)),make('span','',plain(r.text)||'♪'));box.append(el);
 }
 if(!v.rows.length)box.append(make('p','',v.plain||'빈 가사'));
 box.scrollTop=0;
}
async function listArchive33(l,id){
 const n=l.request33=(l.request33||0)+1;
 try{
  await l.archiveReady;
  const all=await record33('list',l.track.id);
  if(l!==lab30||n!==l.request33)return;
  const box=$('versions33');box.replaceChildren();
  const versions=all.filter(v=>v.id!==draftKey33(l)).sort((a,b)=>b.date-a.date);
  for(const v of versions){
   const b=elementButton('',v.name,()=>selectVersion33(v));
   b.dataset.id=v.id;b.append(make('small','',v.rows.length+'줄 · '+new Date(v.date).toLocaleString()));box.append(b);
  }
  if(!versions.length)box.append(make('p','','보관한 가사가 없습니다.'));
  selectVersion33(versions.find(v=>v.id===(id||l.choice?.id))||versions[0]);
 }catch{if(l===lab30)tip30('저장한 버전을 읽지 못했습니다.')}
}
async function keep33(l,v){
 const id=crypto.randomUUID();
 await record33('put',{...v,id,song:l.track.id,date:Date.now()});
 if(l!==lab30)return;
 $('title33').value='';await listArchive33(l,id);tip30('이 곡의 가사를 새 버전으로 보관했습니다.');
}
function initArchive33(){
 $('text30').addEventListener('input',()=>schedule33(lab30));
 window.addEventListener('pagehide',()=>{if(lab30)auto33(lab30)});
 on('save33',async()=>{
  const l=lab30,name=$('title33').value.trim();
  if(!name)return tip30('가사 버전 이름을 입력해 주세요.');
  if(!l.rows.length&&!$('text30').value.trim())return tip30('보관할 가사가 없습니다.');
  try{await keep33(l,{...capture33(l),name})}catch{tip30('저장하지 못했습니다. 디스크 공간을 확인하세요.')}
 });
 on('import33',()=>$('other33').click());
 $('other33').onchange=async e=>{
  const l=lab30,f=e.target.files[0];e.target.value='';if(!f)return;
  try{
   const d=await decodeLyrics(f);if(l!==lab30)return;
   if(d.notes.length&&!confirm('읽지 못했거나 순서가 다른 줄이 있습니다. 읽은 가사만 추가할까요?'))return;
   await keep33(l,{name:f.name,rows:rows30(d),plain:d.rows.map(r=>plain(r.text)).join('\n')});
  }catch(err){tip30(err.message)}
 };
 on('load33',()=>{if(lab30.choice)restore33(lab30.choice)});
 on('compare33',()=>{const l=lab30;if(!l.choice)return;l.ref=l.choice.rows;l.refName=l.choice.name;tab30(2)});
 on('remove33',async()=>{
  const l=lab30,v=l.choice;
  if(!v||!confirm('보관한 “'+v.name+'” 버전을 삭제할까요? 원본 파일은 유지됩니다.'))return;
  try{await record33('delete',v.id);if(l===lab30)await listArchive33(l)}catch{tip30('이 버전을 삭제하지 못했습니다.')}
 });
}
