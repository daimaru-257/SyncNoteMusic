// Runs in an empty, offline package only.
// At AWAIT_RESTART, force-stop and relaunch com.syncnote.persistqa439 only.
// Keep the QA database and both log segments. The test ends at 439 DONE.
(async()=>{
 if(typeof Android.qaLog!=='function')return;
 const log=s=>Android.qaLog('439 '+s),sleep=n=>new Promise(done=>setTimeout(done,n));
 const check=(ok,s)=>{if(!ok)throw Error(s+' '+$('toast').textContent);log('PASS '+s)};
 const wait=async(f,s)=>{for(let i=0;i<1200;i++){if(f())return;await sleep(100)}throw Error('timeout '+s+' '+sheetType+' '+$('toast').textContent)};
 const choose=name=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===name).click();
 const select=async index=>{
  await wait(()=>!backupJob,'backup settled');backups();requestBackup(index,dates[index]);await wait(()=>sheetType==='restore','read');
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
   check(!Android.qaProtected(),'protection cleared only after replacement');
   localStorage.pair=[Android.qaHash(0),Android.qaHash(1)].join('|');
   Android.qaFailPoint(true);await select(1);confirm(7);
   await wait(()=>retrySlot&&!pendingRestore&&!rollback,'protect with clean snapshot');
   check(!dirty&&Android.qaProtected()&&!dates[2],'failed restore protects clean pair with zero retries');
   localStorage.phase='restart';await sleep(1100);log('AWAIT_RESTART');return
  }
  if(localStorage.phase==='restart'){
   clearTimeout(backupTimer);
   const pair=()=>[Android.qaHash(0),Android.qaHash(1)].join('|');
   check(pair()===localStorage.pair&&Android.qaProtected()&&retrySlot&&!dates[2],'failed restore protection survived process stop');
   backups();check($('content').innerText.includes('기존 백업 보호 중'),'guard visible after restart');closeSheet();
   saveDraft('draft.d5','new after clean failure');
   await wait(()=>dates[2]>0&&!backupJob,'new deferred after restart');
   check(pair()===localStorage.pair&&Android.qaHash(2).length>30,'automatic save preserves both ZIP hashes after restart');
   makeBackup(false,true);choose('취소');check(pair()===localStorage.pair&&Android.qaProtected(),'cancel still protects clean pair');
   makeBackup(false,true);choose('확인');await wait(()=>dates.length===2&&!backupJob,'confirm clean replacement');
   check(!Android.qaProtected(),'clear persisted marker on confirmed replacement');localStorage.phase='guard';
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
   Android.qaReject(false);
   const token=sourceVersion(dk);rawEditor();choose('적용 전 비교');closeSheet();
   check(token<0&&sourceVersion(dk)===token&&readDraft(tk).version===token,'compare preserves emergency source and timing');
   localStorage.phase='emergency';Android.qaReload();return
  }
  if(localStorage.phase==='emergency'){
  check(true,'reloaded');
  rawEditor();choose('시간 찍기');
  check($('content').innerText.includes('1 / 2')&&readDraft(tk).version===sourceVersion(dk)&&sourceVersion(dk)>0,'2 emergency rebind after reload');closeSheet();
  check(!JSON.parse(Android.draftKeys()).includes(dk),'2 checkpoint removed after commit');
  forget(dk);forget(tk);
  rawEditor();choose('적용 전 비교');closeSheet();
  check(readDraft(dk)==null,'compare without edits leaves no raw');
  const savedDoc=doc.raw,savedDelta=delta;
  {
   const seed='[00:01.00]One\n[00:03.00]Two three four',fresh='[00:00.50]Intro\n[00:02.00]One\n[00:08.00]Two three four';
   const reset=()=>{closeSheet();clearDrafts(id);loadLyrics(seed,0)};
   const stamp=(name,at)=>{choose(name);window.receive('stamp',{id,token:pendingStamp.token,at})};
   const refresh=()=>window.receive('lyrics',{id,text:fresh});
   const change=v=>{const f=$('content').querySelector('textarea');f.value=v;f.oninput();return f};
   const original='[00:01.00]One\n[00:03.00]Two\n[00:06.00]Three';
   const changed='[00:00.50]Intro\n[00:02.00]One\n[00:04.00]Two\n[00:09.00]Three';
   const reload=text=>window.receive('lyrics',{id,text});
   const begin=()=>{reset();loadLyrics(original,0)};
   begin();openEditor();reload(changed);await sleep(420);
   check($('editRows').children.length===4&&$('editRows').firstChild.textContent.includes('Intro'),'editor refreshed before timing adjustment');
   choose('+0.1초');check(values()['edit.'+id].raw===changed&&delta===100,'adjustment uses displayed new source');
   begin();openEditor();reload('[00:01.00]One');await sleep(420);check($('editRows').children.length===1,'shorter file removes stale rows');
   begin();editLine(2);change('keep');reload('[00:01.00]One');
   for(const n of ['파형','단어','반복']){choose(n);check(sheetType==='line'&&$('content').querySelector('textarea').value==='keep'&&$('content').querySelector('.sessionWarning'),'stale shortcut blocked '+n)}
   begin();lineLoop(1);reload(changed);await sleep(350);check($('content').textContent.includes('00:04.00')&&$('content').querySelector('select').value==='2','selected loop follows Two');
   choose('구간 재생');const range=JSON.parse(Android.qaLoop());check(range.a===4000&&range.b===9000,'loop request agrees with displayed range');
   begin();lineLoop(1);reload(changed);choose('이 구간으로 연습 설정');check($('content').querySelector('[aria-label="A 시작"]').value==='00:04.00'&&$('content').querySelector('[aria-label="B 끝"]').value==='00:09.00','practice preset updated');
   begin();maskLine(1);reload(changed);choose('이 줄 가리기');check(hiddenLine===2&&doc.rows[hiddenLine].text==='Two','mask follows selected text');
   begin();maskLine(1);reload(changed+'\n[00:11.00]Two');check(sheetType==='lyricsChanged'&&hiddenLine===-1,'repeated chorus needs selection');
   begin();lineLoop(1);reload('[00:01.00]One');check(sheetType==='lyricsChanged','missing loop needs selection');
   begin();reviewPanel(true);reviewState.note.value='keep memo';reload('[00:01.00]First\n[00:03.00]New\n[00:06.00]Third\n[03:00.00]Late');
   check(reviewState.showIssues&&reviewState.note.value==='keep memo'&&$('content').querySelector('.studioScale').textContent.includes('확인 필요 1'),'review recalculated with memo retained');
   check($('content').querySelector('.liveLyric').textContent.includes('First'),'review same row updated');
   reset();rawEditor();const raw=change(seed.replace('One','Draft'));refresh();choose('적용');
   check(doc.raw===fresh&&readDraft(dk)===raw.value&&raw.isConnected&&$('content').querySelector('.sessionWarning'),'raw refresh keeps draft and changed source');
   reset();editLine(1);const field=change('Changed');refresh();choose('이 줄에 적용');
   check(doc.raw===fresh&&field.isConnected&&field.value==='Changed'&&$('content').querySelector('.sessionWarning'),'line cannot update a shifted row');
   reset();wordEditor(1);for(const ms of [3700,4300,5100])stamp('시간 찍기',ms);refresh();choose('단어 시간 적용');
   check(doc.raw===fresh&&sheetType==='words'&&$('content').querySelector('.sessionWarning'),'word timing cannot transfer to changed line');
   reset();saveDraft(dk,seed.replace('One','Old'));loadLyrics(seed.replace('One','Corrected'),0);rawEditor();choose('시간 찍기');
   for(const ms of [1300,3300])stamp('현재 시간 찍기',ms);
   choose('모두 찍고 편집본에 적용');check(doc.raw.includes('Corrected')&&sheetType==='compare','first timing of stale raw requires diff');
   choose('돌아가기');check(doc.raw.includes('Corrected')&&readDraft(tk).stamps.length===2,'return preserves timing and latest text');
   reset();loadLyrics(savedDoc,savedDelta);
  }
  loadLyrics('[00:01.00]One',0);
  rawEditor();choose('시간 찍기');choose('현재 시간 찍기');
  await wait(()=>readDraft(tk)?.stamps.length===1,'stale tap');closeSheet();
  editLine(0);const corrected=$('content').querySelector('textarea');corrected.value='Corrected';corrected.oninput();choose('이 줄에 적용');closeSheet();
  check(doc.raw.includes('Corrected'),'line correction saved');
  continueDraft(tk);choose('모두 찍고 편집본에 적용');
  check(sheetType==='compare'&&doc.raw.includes('Corrected')&&$('content').innerText.includes('Corrected'),'stale timing opens diff before replacing');
  choose('돌아가기');check(sheetType==='tap'&&readDraft(tk).stamps.length===1&&doc.raw.includes('Corrected'),'back keeps correction and timing');
  choose('모두 찍고 편집본에 적용');choose('변경 적용');
  check(doc.raw.includes('One')&&!readDraft(tk),'explicit override works');closeSheet();
  forget('edit.'+id);loadLyrics(savedDoc,savedDelta);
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
  const root=add('4'.repeat(32),'Root');
  Object.assign(root,{file:'Root.flac',folder:'내장 저장소'});
  const readRow=text=>parsePlaylist({name:'Input.m3u8',text});
  check(readRow('/sdcard/Root.flac').ids[0]===root.id,'primary root exact');
  check(readRow('/storage/emulated/0/Second.flac').missed===1,'root does not fall back to a basename');
  root.file='Song.flac';
  check(readRow('/storage/emulated/0/Song.flac').ids[0]===root.id,'root wins over nested names');
  check(readRow('/sdcard/Song.flac').ids[0]===root.id&&readRow('primary:Song.flac').ids[0]===root.id,'sdcard and primary root agree');
  check(readRow('#SYNCNOTE-ID:'+live.id+'\n/sdcard/Song.flac').conflicts.length===1,'root conflict prompts');
  const spaced=add('3'.repeat(32),'Spaced'),percent=add('2'.repeat(32),'Percent');
  Object.assign(spaced,{file:'한 글.flac',folder:'Music/Live Set'});
  Object.assign(percent,{file:'한%20글.flac',folder:'Music/Live%20Set'});
  check(readRow('file:///storage/emulated/0/'+encodeURI('Music/Live Set/한 글.flac')).ids[0]===spaced.id,'URI decoding including Korean');
  check(readRow('Music/Live%20Set/한%20글.flac').ids[0]===percent.id,'literal percent filename');
  check(readRow('file:///sdcard/Music/Live%2520Set/한%2520글.flac').ids[0]===percent.id,'decode once');
  check(readRow('file:///sdcard/%zz').missed===1,'bad URI rejected');
  hiddenSongs.add(live.id);importList({name:'hidden',text:'Music/Live/Song.flac'});
  check($('content').innerText.includes('표시 0곡 · 전체 1곡')&&$('content').innerText.includes('복원'),'hidden confirmation explains visibility');
  choose('확인');check($('toast').textContent.includes('표시 0곡')&&listItems(lists.at(-1)).length===0,'hidden count on completion');
  hiddenSongs.delete(live.id);check(listItems(lists.at(-1)).length===1,'hidden membership retained');
  exportList({name:'Both',ids:[studio.id,live.id]});
  await wait(()=>Android.qaText().includes('Song.flac'),'exported');
  const text=Android.qaText(),rows=text.split(/\r?\n/).filter(x=>x&&!x.startsWith('#'));
  check(rows.join('|')==='Music/Original/Song.flac|Music/Live/Song.flac','two distinct portable paths');
  check(parsePlaylist({name:'paths',text:rows.join('\n')}).ids.join()===[studio.id,live.id].join(),'import without SyncNote tags');
  exportList({name:'PairA',ids:[studio.id]});exportList({name:'PairB',ids:[live.id]});
  await wait(()=>Android.qaPair()!==0,'paired exports');
  check(Android.qaPair()===1,'separate files, restored tokens, reversed completion and cleanup '+Android.qaPair());
  exportList({name:'RootMove',ids:[root.id,live.id]});await wait(()=>Android.qaText().includes('#PLAYLIST:RootMove'),'root move');
  const moved=Android.qaText().replace(/^#SYNCNOTE-ID:.*$/gm,'');
  check(readRow(moved).ids.join()===[root.id,live.id].join(),'root and nested after id change');
  deletedRegistrations.add(root.id);check(readRow(moved).ids.join()===live.id&&readRow(moved).missed===1,'missing root never picks nested');deletedRegistrations.delete(root.id);
  for(const row of ['file:/storage/emulated/0/Music/./Live/Song.flac','file:///sdcard/Music/Live/Song.flac','Music/./Live/./Song.flac'])check(readRow(row).ids[0]===live.id,'path '+row);
  const dup=add('1'.repeat(32),'Twin');Object.assign(dup,{file:'Song.flac',folder:'내장 저장소/내장 저장소/Live'});
  check(readRow('./내장 저장소/Live/Song.flac').ids[0]===dup.id&&!readRow('Live/Song.flac').ids.length,'literal storage folder retained');
  exportList({name:'Nested',ids:[dup.id]});await wait(()=>Android.qaText().includes('#PLAYLIST:Nested'),'literal export');
  check(readRow(Android.qaText().replace(/^#SYNCNOTE-ID:.*$/gm,'')).ids[0]===dup.id,'literal folder portable round trip');
  dup.folder=live.folder;
  const double={name:'ambiguous',text:'Music/Live/Song.flac'};
  importList(double);check(sheetType==='listConflict'&&$('content').textContent.includes('Twin'),'ambiguous file displays candidates');
  [...$('content').querySelectorAll('button')].find(b=>b.textContent.includes('Twin')).click();choose('확인');check(lists.at(-1).ids.join()===dup.id,'manual file selection');
  importList({...double,text:'#SYNCNOTE-ID:'+live.id+'\n'+double.text});choose('기존 곡 정보 사용');choose('확인');check(lists.at(-1).ids.join()===live.id,'existing id choice');
  {
   const card='1234-ABCD',path='/storage/'+card+'/Song.flac',primary='내장 저장소/'+card;
   dup.folder=Android.qaFolder(card+':Song.flac');check(dup.folder===card+'/','Android document root volume retained');
   check(readRow(path).ids[0]===dup.id&&readRow('file://'+path).ids[0]===dup.id,'external root URI matches exact volume');
   exportList({name:'CardRoot',ids:[dup.id]});await wait(()=>Android.qaText().includes('#PLAYLIST:CardRoot'),'export card');
   const movedCard=Android.qaText().replace(/^#SYNCNOTE-ID:.*$/gm,'');
   check(movedCard.toLowerCase().includes(path.toLowerCase())&&readRow(movedCard).ids[0]===dup.id,'card M3U8 round trip without IDs');
   deletedRegistrations.add(dup.id);check(readRow(movedCard).missed===1&&!readRow(movedCard).ids.length,'absent card never picks internal file');
   deletedRegistrations.delete(dup.id);dup.folder=primary;check(readRow(path).missed===1,'card absolute path rejects internal UUID folder');
   const localPath='/storage/emulated/0/'+card+'/Song.flac';
   check(readRow(localPath).ids[0]===dup.id,'internal UUID folder resolved');
   exportList({name:'UUIDfolder',ids:[dup.id]});await wait(()=>Android.qaText().includes('#PLAYLIST:UUIDfolder'),'literal UUID export');
   check(readRow(Android.qaText().replace(/^#SYNCNOTE-ID:.*$/gm,'')).ids[0]===dup.id,'internal UUID round trip');
   dup.folder=card+'/';check(readRow(localPath).missed===1,'internal absolute path rejects external card');
   const candidate=add('9'.repeat(32),'Twin');
   Object.assign(candidate,{album:'Concert',file:'Song.flac',folder:live.folder,artist:dup.artist,duration:dup.duration});
   dup.folder=live.folder;dup.album='Studio';importList(double);
   const text=$('content').textContent;
   check(text.includes('Studio')&&text.includes('Concert'),'album labels distinguish candidates');
   const total=lists.length;choose('이 곡 건너뛰기');
   check(lists.length===total&&$('toast').textContent.includes('직접 건너뛴 곡')&&!$('toast').textContent.includes('폴더'),'manual skip does not suggest missing folder');
   importList({...double,text:double.text+'\nMusic/Original/Song.flac\nMissing.flac'});
   choose('이 곡 건너뛰기');check($('content').textContent.includes('직접 건너뛴 곡 1곡')&&$('content').textContent.includes('연결할 수 없는 1곡'),'skips and misses counted separately');choose('취소');
   candidate.folder='Concert';
   importList({name:'Legacy',text:'#SYNCNOTE-ID:'+'f'.repeat(32)+'\nSecond.flac'});check(sheetType==='listConflict'&&$('content').innerText.includes('파일 이름만'),'legacy orphan basename needs permission');choose('취소');
  }
  dup.folder='Old';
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
   const before=Android.qaDates();makeBackup(false,true);await wait(()=>Android.qaDates()!==before&&!dirty&&!backupJob,'seed backup');dates=JSON.parse(Android.qaDates())
  };
  const fail=async i=>{await select(i);confirm(7);await wait(()=>!pendingRestore&&!rollback&&retrySlot&&dirty,'failed attempt '+i)};
  const hash=n=>Array.from({length:n},(_,i)=>Android.qaHash(i)).join('|');
  await snapshot();saveDraft('draft.d5','second');await snapshot();
  Android.qaFailPoint(true);saveDraft('draft.d5','third');await fail(0);await wait(()=>dates[2]>0,'seed deferred');
  let protectedHash=hash(3);check(protectedHash.split('|').every(x=>x.length>30),'3 initial ZIPs readable');
  const zip=Android.qaZip();makeBackup(true);await wait(()=>Android.qaZip()!==zip,'export cancellation');
  check(Android.qaZip()===zip+1&&hash(3)===protectedHash&&!dates[3],'cancel ZIP preserves recovery and both regular backups');
  saveDraft('draft.d5','queued');backups();choose('지금 백업');await sleep(4350);
  check(sheetType==='backupReplace'&&hash(3)===protectedHash&&!backupJob,'timer blocked during replace with one protected ZIP');
  choose('취소');check(hash(3)===protectedHash&&dirty,'cancel preserves protected files and dirty state');
  saveDraft('draft.d5','fourth');await fail(0);await fail(2);
  const writes=Android.qaWrites();backups();choose('지금 백업');await sleep(80);choose('지금 백업');
  await wait(()=>dates[3]>0&&!backupJob,'first retry');await sleep(440);
  check(Android.qaWrites()===writes+1&&hash(3)===protectedHash,'80 ms double press deduplicated');closeSheet();
  check(hash(3)===protectedHash,'0 then 2 SHA256 preserved');
  protectedHash=hash(4);saveDraft('draft.d5','waiting');backups();choose('지금 백업');await sleep(4350);
  check(sheetType==='backupReplace'&&hash(4)===protectedHash&&!backupJob,'timer blocked with two protected ZIPs');choose('취소');
  protectedHash=hash(4);saveDraft('draft.d5','fifth');await fail(2);await fail(1);await wait(()=>dates[4]>0,'second retry');
  check(hash(4)===protectedHash,'2 then 1 SHA256 preserved');
  protectedHash=hash(5);saveDraft('draft.d5','sixth');await fail(4);makeBackup();
  await wait(()=>retryFull,'retry limit');check(hash(5)===protectedHash,'limit preserves all five originals');
  const z=Android.qaZip();makeBackup(true);await wait(()=>Android.qaZip()!==z,'full zip');
  check(Android.qaZip()===z+1&&hash(5)===protectedHash&&retryFull,'full reserve export does not require rotation');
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