// Runs in an empty, offline package only.
(async()=>{
 if(typeof Android.qaLog!=='function')return;
 const log=s=>Android.qaLog('436 '+s),sleep=n=>new Promise(done=>setTimeout(done,n));
 const check=(ok,s)=>{if(!ok)throw Error(s+' '+$('toast').textContent);log('PASS '+s)};
 const wait=async(f,s)=>{for(let i=0;i<1200;i++){if(f())return;await sleep(100)}throw Error('timeout '+s+' '+sheetType+' '+$('toast').textContent)};
 const choose=name=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===name).click();
 const select=async index=>{
  backups();requestBackup(index,dates[index]);await wait(()=>sheetType==='restore','read');
  choose('선택 해제')
 };
 const confirm=i=>{$('content').querySelectorAll('.pick')[i].click();choose('선택 항목 복구');choose('확인')};
 try{
  await wait(()=>backupReady&&loaded&&song,'init');
  check(isDemo(song)&&nativeRecords,'offline sample catalog');
  const dk='draft.'+id,tk='tap.'+id;
  if(localStorage.phase==='guard'){
   check(retryFull&&dates[4]>0,'retry limit survives WebView reload');
   makeBackup();await sleep(240);
   check(Array.from({length:5},(_,i)=>Android.qaHash(i)).join('|')===localStorage.hash,'five originals preserved after restart');
   makeBackup(false,true);choose('취소');check(retryFull,'cancel keeps protection');
   makeBackup(false,true);choose('확인');await wait(()=>dates.length===2,'clear retry');
   check(!dirty&&!retryFull,'explicit ordinary backup after confirmation');
  }
  if(localStorage.phase==='lists'){
   rawEditor();choose('시간 찍기');
   check($('content').innerText.includes('1 / 2')&&readDraft(tk).version===sourceVersion(dk),'1 partial restore retains source');
   closeSheet();localStorage.phase='full';await select(0);confirm(5);return
  }
  if(localStorage.phase==='full'){
   rawEditor();choose('시간 찍기');
   check($('content').innerText.includes('1 / 2')&&readDraft(tk).version===sourceVersion(dk),'1 ZIP retains source');closeSheet();
   const before=dates[0];makeBackup(false,true);await wait(()=>dates[0]!==before,'post restore backup');check(true,'1 post restore backup');
   log('DONE');return
  }
  if(!localStorage.phase){
   check(!recordKeys().some(k=>k.startsWith('draft.')),'fresh QA database');
   saveDraft(dk,'One\nTwo');
   Android.qaReject(true);saveDraft(dk,'One\nTwo!');
   saveDraft(dk,'One\nTwo');rawEditor();choose('시간 찍기');choose('현재 시간 찍기');
   await wait(()=>readDraft(tk)?.stamps.length===1,'emergency tap');closeSheet();
   check(JSON.parse(Android.draftKeys()).includes(dk)&&JSON.parse(Android.draftKeys()).includes(tk),'2 both emergency files');
   Android.qaReject(false);localStorage.phase='emergency';Android.qaReload();return
  }
  if(localStorage.phase==='emergency'){
  check(true,'reloaded');
  rawEditor();choose('시간 찍기');
  check($('content').innerText.includes('1 / 2')&&readDraft(tk).version===sourceVersion(dk)&&sourceVersion(dk)>0,'2 emergency rebind after reload');closeSheet();
  check(!JSON.parse(Android.draftKeys()).includes(dk),'2 checkpoint removed after commit');
  forget(dk);forget(tk);
  rawEditor();choose('시간 찍기');choose('현재 시간 찍기');
  await wait(()=>readDraft(tk)?.stamps.length===1,'auto tap');closeSheet();
  rawEditor();choose('시간 찍기');choose('되돌리기');closeSheet();
  check(readDraft(dk)==null&&readDraft(tk)==null,'auto raw and zero timing removed after reopen');
  const priorRaw=doc.raw;
  doc=parseLyrics('[00:01.00]Corrected\n[00:03.00]Two');rawEditor();
  check($('content').querySelector('textarea').value===doc.raw,'editor opens latest correction');closeSheet();doc=parseLyrics(priorRaw);
  saveDraft(dk,'[00:01.00]Other');rawEditor();choose('적용');
  check(sheetType==='raw'&&doc.raw===priorRaw&&$('content').querySelector('.rawWarning'),'different draft requires second confirmation');closeSheet();forget(dk);
  saveDraft(dk,doc.raw);rawEditor();choose('시간 찍기');choose('현재 시간 찍기');
  await wait(()=>readDraft(tk)?.stamps.length===1,'user tap');choose('되돌리기');closeSheet();
  check(readDraft(dk)===doc.raw&&readDraft(tk)==null,'user raw survives undo');forget(dk);
  const alt='c'.repeat(32),base='b'.repeat(32),other='e'.repeat(32),gone='a'.repeat(32),lost='f'.repeat(32);
  const add=(key,title)=>{const t={...song,id:key,title,demo:undefined,file:title+'.flac',temporary:false,missing:false};byID.set(key,t);tracks.push(t);return t};
  const original=add(base,'First'),alias=add(alt,'Alternate'),second=add(other,'Second'),removed=add(gone,'Gone');
  alias.sameAs=base;
  const m3u={name:'QA.m3u8',text:'#EXTM3U\n#SYNCNOTE-ORDER:'+ [base,alt,lost].join(',')+'\n#SYNCNOTE-ID:'+base+'\nFirst.flac\n#SYNCNOTE-ID:'+lost+'\nlost.flac\n'};
  importList(m3u);choose('확인');
  check(lists.at(-1).ids.join()===[base,alt].join(),'3 partial import keeps both registrations');
  const conflict={name:'Changed.m3u8',text:m3u.text.replace('First.flac','Second.flac')};
  const unresolved={...conflict,text:conflict.text.replace("Second.flac","missing.flac")};
  importList(unresolved);check(sheetType==='listConflict'&&$('content').innerText.includes('건너뜁니다'),'8 unknown path warning');choose('취소');
  importList(conflict);check(sheetType==='listConflict','8 conflict prompts');
  choose('파일 경로 사용');choose('확인');check(lists.at(-1).ids.join()===other,'8 choose edited file');
  importList(conflict);choose('기존 곡 정보 사용');choose('확인');check(lists.at(-1).ids.join()===[base,alt].join(),'8 keep existing version');
  const beforeCount=lists.length;
  const temporary=add('8'.repeat(32),'Temporary');
  const stale={name:'stale.m3u8',text:'#SYNCNOTE-ID:'+temporary.id+'\nSecond.flac\n'};
  importList(stale);check(sheetType==='listConflict','stale initial candidates');
  deletedRegistrations.add(temporary.id);refreshCatalogSheet();
  check(sheetType!=='listConflict'&&lists.length===beforeCount,'choice invalidated on removal');
  deletedRegistrations.delete(temporary.id);importList(stale);choose('기존 곡 정보 사용');
  deletedRegistrations.add(temporary.id);choose('확인');
  check(lists.length===beforeCount,'late removal aborts confirmation');
  const live=add('7'.repeat(32),'Live'),studio=add('6'.repeat(32),'Studio');
  Object.assign(live,{file:'Song.flac',folder:'내장 저장소/Music/Live'});
  Object.assign(studio,{file:'Song.flac',folder:'Music/Original'});
  const path=p=>({name:'Paths.m3u8',text:'#SYNCNOTE-ID:'+studio.id+'\n'+p+'/Song.flac\n'});
  for(const p of ['Music/Live','/storage/emulated/0/Music/Live','/sdcard/Music/Live','primary:Music/Live']){
   importList(path(p));check(sheetType==='listConflict','path conflict '+p);choose('파일 경로 사용');choose('확인');
   check(lists.at(-1).ids.join()===live.id,'resolved live '+p)
  }
  check(parsePlaylist(path('Missing')).conflicts[0].pathId===''&&parsePlaylist({name:'unknown',text:'Missing/Second.flac'}).missed===1,'missing path never matches just filename');
  exportList({name:'Both',ids:[studio.id,live.id]});
  await wait(()=>Android.qaText().includes('Song.flac'),'exported');
  const text=Android.qaText(),rows=text.split(/\r?\n/).filter(x=>x&&!x.startsWith('#'));
  check(rows.join('|')==='Music/Original/Song.flac|Music/Live/Song.flac','two distinct portable paths');
  check(parsePlaylist({name:'paths',text:rows.join('\n')}).ids.join()===[studio.id,live.id].join(),'import without SyncNote tags');
  live.folder=studio.folder='';exportList({name:'Both',ids:[studio.id,live.id]});
  check(sheetType==='listExport'&&$('content').innerText.includes('구분'),'missing folders warning');choose('취소');
  marks[gone]=[{at:1500,name:'Target',note:''}];store('marks',marks);findMarks();
  const search=$('content').querySelector('input');search.value='Target';search.oninput();
  check($('content').innerText.includes('Target'),'5 initial mark');completeRemoval(gone,'');
  check(!$('content').innerText.includes('Target')&&search.value==='Target'&&$('content').textContent.includes('0개'),'5 stale search cleared');closeSheet();
  saveList(null,'QA export',[base,other,lost]);const mix=lists.at(-1);exportList(mix);
  check($('content').innerText.includes('2곡'),'4 initial export');completeRemoval(other,'');
  check($('content').innerText.includes('1곡'),'4 revised count');choose('확인');await wait(()=>Android.qaCount()===1,'export');
  check(Android.qaCount()===1,'4 exported one path');
  const snapshot=async()=>{
   const before=Android.qaDates();makeBackup(false,true);await wait(()=>Android.qaDates()!==before&&!dirty,'seed backup');dates=JSON.parse(Android.qaDates())
  };
  const fail=async i=>{await select(i);confirm(7);await wait(()=>!pendingRestore&&!rollback&&retrySlot&&dirty,'failed attempt '+i)};
  const hash=n=>Array.from({length:n},(_,i)=>Android.qaHash(i)).join('|');
  await snapshot();saveDraft('draft.d5','second');await snapshot();
  Android.qaFailPoint(true);saveDraft('draft.d5','third');await fail(0);await wait(()=>dates[2]>0,'seed deferred');
  let protectedHash=hash(3);check(protectedHash.split('|').every(x=>x.length>30),'3 initial ZIPs readable');
  saveDraft('draft.d5','fourth');await fail(0);await fail(2);await wait(()=>dates[3]>0,'first retry');
  check(hash(3)===protectedHash,'0 then 2 SHA256 preserved');
  protectedHash=hash(4);saveDraft('draft.d5','fifth');await fail(2);await fail(1);await wait(()=>dates[4]>0,'second retry');
  check(hash(4)===protectedHash,'2 then 1 SHA256 preserved');
  protectedHash=hash(5);saveDraft('draft.d5','sixth');await fail(4);makeBackup();
  await wait(()=>retryFull,'retry limit');check(hash(5)===protectedHash,'limit preserves all five originals');
  Android.qaFailPoint(false);localStorage.hash=protectedHash;localStorage.phase='guard';Android.qaReload();return
  }
  if(localStorage.phase!=='guard')throw Error('unexpected phase');
  clearTimeout(backupTimer);Android.qaCollision(JSON.stringify(values()));await wait(()=>Android.qaResult()!==0,'collision');
  check(Android.qaResult()===1,'7 real ZIP collision, repeat merge and distinct offsets');
  dates=JSON.parse(Android.qaDates());
  const initial=dates[0];saveDraft('draft.d5','pending');await select(0);window.goBack();
  await wait(()=>dates[0]!==initial||dates[2]>0,'cancel');check(!dates[2]&&!dirty,'6 cancel resumes ordinary backup');
  check(!readDraft(dk)&&doc.raw.length>0,'1 unchanged original');
  const oldKey='draft.d2',oldTap='tap.d2';
  const prior=restoreValues({[oldTap]:{source:oldKey,raw:'Test',stamps:[100],version:sourceVersion(oldKey)}},{},{lists:true});
  check(prior[oldTap].version===generation+1,'1 older unstored source carried on list restore');
  rawEditor();choose('시간 찍기');choose('현재 시간 찍기');
  await wait(()=>readDraft(tk)?.stamps?.length===1,'tap');closeSheet();
  check(readDraft(dk)===doc.raw&&readDraft(tk).version===sourceVersion(dk),'1 linked original');
  clearTimeout(backupTimer);Android.qaHistory(JSON.stringify(values()));await wait(()=>Android.qaReady()!==0,'create history');
  check(Android.qaReady()===1,'1 independent backups');
  dates=JSON.parse(Android.qaDates());const saved=dates.slice(0,2);
  saveDraft('draft.d5','Pending again');
  await select(1);confirm(4);await wait(()=>!pendingRestore&&!rollback&&$('busy').hidden,'rollback');
  check($('toast').textContent.includes('128 MiB')&&Android.qaCountHistory()===36,'1 over limit rolled back');
  await wait(()=>dates[2]>0,'deferred retry');
  check(saved.join()===dates.slice(0,2).join()&&!dirty,'6 retry kept both ZIPs');
  await select(2);choose('모두 선택');choose('선택 항목 복구');check(sheetType==='restoreConfirm','6 deferred copy readable');choose('취소');closeSheet();
  localStorage.phase='lists';await select(1);confirm(7)
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
})();