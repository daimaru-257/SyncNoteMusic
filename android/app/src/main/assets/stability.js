'use strict';
// Invalidate on a new catalog, metadata changes and rating changes.
// Cache ordering, never query results or mutable playlist membership.
let shelfCache=null;
function indexTrack(t){
 t.search=normalizeTerm([t.title,t.artist,credited(t),t.album,t.genre||'',t.file||'',t.folder||''].join(' '));
 shelfCache=null;
}
function shelfIndex(all,demos,sort){
 if(!shelfCache||shelfCache.all!==all||shelfCache.demos!==demos||shelfCache.sort!==sort){
  const personal=[],samples=[];
  let hasPersonal=false;
  for(const t of all){
   if(isDemo(t))samples.push(t);
   else{hasPersonal=true;if(inShelf(t))personal.push(t)}
  }
  const demo=demos||!hasPersonal;
  const source=demo?samples:personal;
  shelfCache={all,demos,sort,personal,demo,source,ordered:sort?sortLibrary(source.slice(),sort):source};
 }
 return shelfCache;
}
function repairPairs(all,protectedIDs){
 const sources=new Map(),lost=new Map();
 for(const t of all){
  if(isDemo(t)||!(t.duration>0&&t.bytes>0))continue;
  const key=t.bytes+'/'+t.duration,map=t.missing?lost:sources;
  map.set(key,map.has(key)?null:t);
 }
 const pairs=[];
 for(const [k,t] of lost){
  const x=sources.get(k);
  if(t&&x&&!x.custom&&!x.edited&&!x.manual&&!protectedIDs.has(x.id))pairs.push([t,x]);
 }
 return pairs;
}
function protectedSongs(){
 const keys=new Set([id,...hiddenSongs,...libraryView.orders.flatMap(x=>x.ids),...likes,...Object.keys(marks),...Object.keys(labels),...Object.keys(lyricStyles),...Object.keys(trims),...lists.flatMap(l=>l.ids)]);
 for(const k of [...recordKeys(),...transientDrafts.keys()])if(k.includes('.'))keys.add(k.split('.')[1]);
 return keys;
}
function repairPreview(){
 const pairs=repairPairs(tracks,protectedSongs());
 const box=sheet('연결 후보 검토','repair');
 box.append(node('p','','길이와 파일 크기가 양쪽에서 하나씩 일치하는 후보입니다. 같은 음원인지 파일명을 확인한 뒤 선택하세요. 기존 곡의 목록과 편집본은 유지하고 새 항목을 합칩니다. 기존 가사가 비어 있으면 후보의 연결 가사를 가져옵니다.'));
 if(!pairs.length){box.append(node('p','','일치하는 후보가 없습니다. 이동한 폴더를 추가하거나 곡별로 직접 연결하세요.'));return}
 const chosen=new Set(),controls=group(box),apply=btn('',()=>{
  const links=pairs.filter(([t])=>chosen.has(t.id)).map(([t,x])=>({id:t.id,from:x.id}));
  confirmSheet(links.length+'곡의 연결을 변경하고 각 후보를 보관함에서 합칩니다. 원본 파일은 유지됩니다. 계속할까요?',()=>{
   const skip=protectedSongs();
   if(links.some(p=>skip.has(p.from)))return toast('사용 중인 곡이 바뀌었습니다. 후보를 다시 확인하세요.');
   closeSheet();send('repair',{links});
  });
 });
 const rows=[];
 const update=()=>{apply.disabled=!chosen.size;apply.textContent=chosen.size+'곡 연결';for(const [k,b] of rows){b.classList.toggle('on',chosen.has(k));b.setAttribute('aria-pressed',chosen.has(k));b.firstElementChild.textContent=chosen.has(k)?'✓':'○'}};
 controls.append(btn('전체 선택',()=>{for(const [t] of pairs)chosen.add(t.id);update()}),btn('해제',()=>{chosen.clear();update()}),apply);
 pageActions(box,pairs,([t,x])=>{
  const b=btn('',()=>{if(chosen.has(t.id))chosen.delete(t.id);else chosen.add(t.id);update()},null,'action repairPair');
  b.append(node('b','','○'),desc(t.file||t.title,'→ '+(x.folder?x.folder+'/':'')+(x.file||x.title)));box.append(b);rows.push([t.id,b]);
  b.firstElementChild.textContent=chosen.has(t.id)?'✓':'○';b.setAttribute('aria-pressed',chosen.has(t.id));
 });
 update();
}
// A native atomic checkpoint supplements WebView's asynchronous storage.
let pendingDraft=null;
function checkpoint(key,value){
 if(value!==null&&window.Android.checkpointAt){
  try{return Android.checkpointAt(key,JSON.stringify(value),generation)}catch{return false}
 }
 try{return window.Android.checkpoint?.(key,value===null?'':JSON.stringify(value))??true}
 catch{return false}
}
function draftList(){
 const all=new Set([...recordKeys(),...transientDrafts.keys()]);
 return [...all].filter(k=>/^(draft|tap|line|words)\./.test(k)&&lookup(k.split('.')[1]));
}
function offerDrafts(){
 function recover(saved,legacy){
  if(!saved||!dataKey.test(saved.key)||!validBackup({prefs,[saved.key]:saved.value}))return;
  // A pre-4.3.1 emergency copy has no revision. Never overwrite a
  // different committed draft with it, even when copying between versions.
  let k=saved.key;
  if(deletedRegistrations.has(k.split('.')[1]))return;
  if(legacy&&nativeRecords){
   const existing=readDraft(k);
   if(existing!=null&&JSON.stringify(existing)===JSON.stringify(saved.value)){checkpoint(k,null);return}
   if(existing!=null||recordValue('edit.'+k.split('.')[1])!=null)k=newDraftKey(k.split('.')[0],k.split('.')[1])
  }
  if(!store(k,saved.value))transientDrafts.set(k,saved.value);
  else checkpoint(saved.key,null)
 }
 try{
  // Read the whole group before changing stamps. File order is arbitrary.
  const pending=new Map();
  for(const key of JSON.parse(window.Android.draftKeys?.()||'[]')){
   try{
    const file=JSON.parse(Android.readDraftFile(key)||'null');
    if(file?.key===key&&dataKey.test(key)&&!deletedRegistrations.has(key.split('.')[1]))pending.set(key,file)
   }catch{}
  }
  const pairs=new Map();
  for(const k of new Set([...recordKeys(),...pending.keys()])){
   if(!k.startsWith('tap.'))continue;
   const tap=pending.has(k)?pending.get(k).value:readDraft(k);
   if(!(tap?.version<0)||!lyricRecord(k,tap)||!tap.source)continue;
   const source=pending.get(tap.source)?.value;
   if(source?.token!==tap.version||tap.raw!==source.text)continue;
   if(!pairs.has(tap.source))pairs.set(tap.source,[]);
   pairs.get(tap.source).push([k,tap])
  }
  for(const [key,{value}] of pending){
   if(!key.startsWith('draft.')||typeof value?.text!=='string'||!Number.isSafeInteger(value.token)||value.token>=0)continue;
   const group=pairs.get(key)||[],changes={[key]:value.text};
   for(const [k,tap] of group)changes[k]={...tap,version:generation+1};
   // A recovered source and all of its taps must receive the same stamp,
   // even when the text is byte-for-byte identical to an older record.
   if(writeRecords(changes,[],true,group.length?[key]:[])){
    for(const k of Object.keys(changes))releaseDraft(k)
   }else{
    emergencyVersions.set(key,value.token);transientDrafts.set(key,value.text);
    for(const [k,tap] of group)transientDrafts.set(k,tap)
   }
   for(const k of Object.keys(changes))pending.delete(k)
  }
  for(const file of pending.values())recover(file,false);
  recover(JSON.parse(window.Android.lastDraft?.()||'null'),true)
 }catch{}
 const n=draftList().length;
 if(n)toast('이어 쓸 초안 '+n+'개 · 설정에서 편집을 계속할 수 있습니다.');
}
// A storage suffix is an immutable record ID, never a row number. Old numeric
// suffixes remain valid. Rebuild the index from source time and exact text,
// so insertion, deletion, undo and file reload do not move or overwrite data.
function newDraftKey(kind,track=id){
 let key;
 do{key=kind+'.'+track+'.'+Array.from(crypto.getRandomValues(new Uint32Array(2)),x=>String(x).padStart(10,'0')).join('')}
 while(transientDrafts.has(key)||recordValue(key)!==null);
 return key;
}
function rowDraftIndex(kind){
 const records=new Map(),positions=new Map(),groups=new Map(),shift=doc.adjust+delta;
 const signature=(t,s)=>JSON.stringify([t,s]);
 const keys=draftList().filter(k=>k.startsWith(kind+'.'+id+'.'));
 if(!keys.length)return {records,positions};
 doc.rows.forEach((row,i)=>{
  const sig=signature(row.start,row.text);
  if(!groups.has(sig))groups.set(sig,[]);
  groups.get(sig).push(i)
 });
 for(const key of keys){
  const d=readDraft(key);if(!d||typeof d.original!=='string')continue;
  const start=kind==='words'?d.start-(d.shift??shift):d.start;
  const group=groups.get(signature(start,d.original));
  if(!group||group.length!==(d.copies??1))continue;
  const i=group[d.occurrence??0];if(i==null)continue;
  const row=doc.rows[i];
  if(d.format&&d.format!==draftFormat())continue;
  let stamps;
  if(kind==='words'){
   if(doc.sub||!Array.isArray(d.stamps))continue;
   const limit=wordLimit(doc,i,delta,lengthMs),diff=shift-(d.shift??shift);
   stamps=d.stamps.map(t=>t+diff);
   if(stamps.length>wordUnits(row).length||stamps.some((t,n)=>!Number.isSafeInteger(t)||t<0||t<start+shift||t>=limit||n&&t<=stamps[n-1]))continue;
  }
  const entry={key,d,stamps,i};
  positions.set(key,entry);
  if(!records.has(i)||(d.updated||0)>(records.get(i).d.updated||0))records.set(i,entry)
 }
 return {records,positions};
}
function draftFormat(){return doc.sub?(doc.vtt?'vtt':'srt'):'lrc'}
function rowSession(kind,i,requested){
 const index=rowDraftIndex(kind),entry=requested?index.positions.get(requested):index.records.get(i);
 const row=doc.rows[i],key=entry?.key||newDraftKey(kind);
 let copies=0,occurrence=0;
 doc.rows.forEach((r,n)=>{
  if(r.start===row.start&&r.text===row.text){copies++;if(n<i)occurrence++}
 });
 const anchor={original:row.text,format:draftFormat(),copies,occurrence,shift:doc.adjust+delta};
 return {key,draft:entry?.d,stamps:entry?.stamps||[],save:fields=>saveDraft(key,{...anchor,...fields,updated:Date.now()})}
}
function lineKey(i){return rowDraftIndex('line').records.get(i)?.key}
function continueDraft(key){
 const [kind,track]=key.split('.'),t=lookup(track);
 if(!t)return;
 if(id!==track||!loaded){
  if(playing&&id!==track)return toast('재생을 멈추고 다시 선택하세요.');
  if(t.missing)return reconnect(t);
  pendingDraft=key;closeSheet();
  if(id!==track)send('select',{id:track});else send('read',{id:track});
  return;
 }
 const d=readDraft(key);
 if(d==null)return toast('저장된 초안이 없습니다.');
 if(kind==='draft')return rawEditor(undefined,key);
 if(kind==='tap')return tapEditor(d.raw,d.source??null,key);
 const match=rowDraftIndex(kind).positions.get(key);
 if(match)return kind==='line'?editLine(match.i,key):wordEditor(match.i,key);
 const box=sheet('원본과 달라진 초안');
 box.append(node('p','','원본 줄이나 시각이 달라졌습니다. 기존 편집본을 유지합니다. 필요한 내용을 복사하세요.'));
 const field=node('textarea');field.readOnly=true;field.value=kind==='line'?d.stamp+' '+d.text:d.original+'\n'+d.stamps.map(t=>clock(t,true)).join(' ');
 box.append(field);action(box,'초안 목록','left',draftPanel);
}
function draftPanel(){
 const box=sheet('편집 초안','drafts'),keys=draftList();
 box.append(node('p','',keys.length?'곡을 선택하면 저장한 위치에서 이어 씁니다. 적용하기 전까지 기존 가사는 유지됩니다.':'이어 쓸 초안이 없습니다.'));
 pageActions(box,keys,key=>{
  const [type,track]=key.split('.'),d=readDraft(key);
  if(!lyricRecord(key,d))return;
  const hint=type==='tap'?' · '+d.stamps.length+'줄 · '+d.raw.trim().split('\n')[0].slice(0,32):
    type==='line'||type==='words'?' · '+(Number.isSafeInteger(d.start)?clock(d.start,true):'이전 초안')+' · '+(d.original||d.text||'').slice(0,28):key.split('.').length===3?' · 이전 파일 · '+d.trim().split('\n')[0].slice(0,32):'';
  action(box,lookup(track).title+' · '+({draft:'원문',tap:'줄 시간 찍기',line:'줄 편집',words:'단어 시간 찍기'})[type]+hint,'pen',()=>continueDraft(key));
  action(box,'이 초안 삭제','trash',()=>confirmSheet('이 초안만 삭제할까요?',()=>{forget(key);draftPanel()}));
 });
}
const helpEvents={
 draft_error:['초안 복구본','여유 공간을 확보하고 편집 중인 가사를 내보내세요.'],
 playback_error:['재생','곡의 파일 연결과 형식을 확인하세요.'],
 playback_timeout:['재생 준비 시간 초과','저장장치를 다시 연결한 뒤 재생하세요.'],
 playback_retry:['재생 엔진 재연결','재시도 후에도 멈추면 다른 음원으로 확인하세요.'],
 playback_io:['음원 읽기','기기 저장소 또는 SD 카드의 접근 권한을 확인하세요.'],
 playback_format:['음원 형식','파일이 손상됐거나 지원되지 않는 형식입니다. 다른 파일로 확인하세요.'],
 scan_error:['보관함 갱신','폴더를 다시 선택해 접근 권한을 갱신하세요.'],
 scan_partial:['폴더 일부 읽기','연결이 끊긴 곡과 저장장치를 확인하세요.'],
 import_partial:['음원 추가','읽지 못한 파일의 형식과 접근 권한을 확인하세요.'],
 repair_failed:['파일 다시 연결','폴더를 새로고침한 뒤 남은 곡을 다시 선택하세요.'],
 backup_error:['백업 저장','저장 공간을 확보하고 다시 백업하세요.'],
 backup_invalid:['백업 열기','SyncNote에서 내보낸 ZIP 파일을 선택하세요.'],
 restore_error:['백업 복구','이전 백업을 선택해 다시 시도하세요.'],
 export_error:['파일 내보내기','쓰기 가능한 다른 위치를 선택하세요.'],
 update_network:['업데이트 조회','인터넷 연결을 확인한 뒤 지금 확인을 누르세요.'],
 update_download:['업데이트 다운로드','연결과 여유 공간을 확인하고 이어받기를 누르세요.'],
 update_verify:['업데이트 검증','정식 릴리스에서 다시 다운로드하세요.'],
 update_install:['업데이트 설치','앱 업데이트에서 최근 사유와 설치 권한을 확인하세요.'],
 storage_change:['저장장치 변경','보관함을 새로고침해 연결 상태를 확인할 수 있습니다.'],
 operation_error:['앱 작업','바로 앞의 기록을 확인하고 같은 작업을 다시 시도하세요.']
};
function updateSummary(u,playing){
 const phase={check:'새 버전 확인 중',daily:'새 버전 확인 중',verify:'파일과 서명 검증 중',install:'설치 확인 중',apply:'설치 요청 중'};
 if(phase[u.busy])return phase[u.busy];
 if(u.ready){
  if(u.defer)return '자동 설치 보류 · 안내 확인';
  if(!u.auto)return '설치 준비 완료';
  if(!u.permission)return '설치 권한 필요';
  if(playing||u.playbackBusy)return '재생 종료 대기 중';
  return '홈으로 나가면 자동 설치 시도';
 }
 if(!u.busy&&u.autoFetch&&u.held)return '자동 다운로드 중지됨';
 if(!u.busy&&u.waitWifi)return 'Wi-Fi 연결 대기 중';
 if(u.bytes&&u.size>0)return (u.busy==='download'?(u.autoTransfer?'자동 다운로드 ':'다운로드 '):'이어받기 ')+Math.floor(100*u.bytes/u.size)+'%';
 return u.busy==='download'?'다운로드 시작 중':'업데이트 가능';
}
function updateWait(u,playing){
 if(!u.ready||u.busy)return '';
 if(u.defer)return '자동 설치가 보류됐습니다. 지금 설치를 눌러 직접 확인하세요.';
 if(!u.auto)return '직접 설치 대기 중입니다.';
 if(!u.permission)return '설치 권한 대기 중입니다. 지금 설치에서 이 출처를 허용하세요.';
 if(playing||u.playbackBusy)return '재생 중입니다. 재생을 멈추고 앱을 나가면 5초 후 설치를 시도합니다.';
 return '앱 종료 대기 중입니다. 홈으로 나가면 5초 후 설치를 시도합니다. 돌아오면 취소됩니다.';
}
