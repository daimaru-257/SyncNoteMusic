// Run only in the offline QA package with an empty demo library.
(async()=>{
 if(typeof Android.qaLog!=='function'||typeof Android.qaFailOnce!=='function')return;
 const log=s=>Android.qaLog('433 '+s),sleep=n=>new Promise(done=>setTimeout(done,n));
 const assert=(condition,what)=>{if(!condition)throw Error(what+' / '+$('toast').textContent);log('PASS '+what)};
 const wait=async (f,label)=>{for(let i=0;i<220;i++){if(f())return;await sleep(90)}throw Error('timeout '+label+' '+sheetType+' '+$('toast').textContent)};
 const choose=name=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===name).click();
 const picks=()=>$('content').querySelectorAll('.pick.chosen').length;
 const make=async name=>{
   const prior=dates[0];saveDraft('draft.d4',name);makeBackup(false,true);await wait(()=>dates[0]&&dates[0]!==prior,'backup '+name);
 };
 try{
  await wait(()=>backupReady&&loaded&&song,'init');assert(isDemo(song)&&nativeRecords,'demo only');
  if(readDraft('draft.d4')==='Old'){
   assert(readDraft('draft.d5')==='Restore marker','1 previous ZIP restored after failure');
   backups();requestBackup(0,dates[0]);await wait(()=>sheetType==='restore','promoted');
   choose('선택 항목 복구');choose('확인');
   assert(pendingRestore?.values['draft.d4']==='Current','1 pre-restore point promoted');
   return
  }
  if(readDraft('draft.d4')==='Current'&&localStorage.qaDone==='1'){
   assert(readDraft('draft.d5')==='Current marker','1 return to original state');log('DONE');return
  }
  if(recordKeys().some(k=>k.startsWith('draft.')))throw Error('QA package must start clean');
  const k='line.d4.89';
  Android.commitRecords(generation,JSON.stringify({[k]:JSON.stringify({original:123,start:1200,text:'test',stamp:'00:01.200'}),'edit.d3':'{"raw":"bad","delta":0.5}'}));
  hydrateRecords();draftPanel();assert(isolatedCount===2&&!draftList().includes(k)&&!recordValue('edit.d3'),'8 invalid line and offset isolated');closeSheet();
  const dk='draft.'+id,tk='tap.'+id,raw='First\nFinal';saveDraft(dk,raw);rawEditor();choose('시간 찍기');choose('현재 시간 찍기');await wait(()=>readDraft(tk)?.stamps?.length===1,'stamp');closeSheet();
  const stamp=readDraft(tk).stamps[0];
  detachLyrics(id);const archive=draftList().find(k=>k.startsWith(dk+'.'));
  assert(!!archive&&readDraft(tk).source===archive&&readDraft(tk).version===sourceVersion(archive),'4 archive identity');
  continueDraft(archive);choose('시간 찍기');assert($('content').textContent.includes('1 / 2'),'4 resume archived');closeSheet();
  saveDraft(dk,raw);rawEditor();choose('시간 찍기');assert($('content').textContent.includes('0 / 2'),'4 fresh identical text');closeSheet();
  saveDraft(tk,{...readDraft(tk),stamps:[stamp,stamp+2000]});continueDraft(tk);choose('모두 찍고 편집본에 적용');
  assert(readDraft(dk)===raw&&!readDraft(archive)&&!readDraft(tk),'4 consume only archive');closeSheet();
  const gone='c'.repeat(32),live='b'.repeat(32);
  prefs.readingIds=[gone,live];store('prefs',prefs);completeRemoval(gone,'');
  assert(!values().prefs.readingIds.includes(gone)&&values().prefs.readingIds.includes(live),'6 reading flag cleanup');
  deletedRegistrations.delete(gone);
  byID.set(live,{...song,id:live,title:'Alpha'});byID.set(gone,{...song,id:gone,sameAs:live,title:'Zulu'});hiddenSongs.add(gone);
  saveList(null,'Example',[gone]);const list=lists.at(-1);addMembers(list,[live]);addMembers(list,[live]);
  assert(list.ids.length===2&&listItems(list).length===1&&listItems(list)[0].id===live&&hiddenSongs.has(gone),'7 visible version added once');
  removeList(list);hiddenSongs.delete(gone);byID.delete(gone);byID.delete(live);
  const dataA={prefs,'draft.d1':'음'.repeat(3600000)},dataB={prefs,lists:Array.from({length:86},(_,i)=>({name:'list '+i,ids:['d0'],picture:'/9j/'+'A'.repeat(125000)}))};
  checkSnapshot(dataA);checkSnapshot(dataB);let blocked=false;
  try{checkSnapshot(restoreValues(dataA,dataB,{lists:true}),true)}catch(e){blocked=e.message.includes('20 MiB')}
  assert(blocked,'2 merged size refused');
  saveDraft('draft.d5','Restore marker');await make('Old');await sleep(250);await make('Recent');
  saveDraft('draft.d5','Current marker');saveDraft('draft.d4','Current');const saved=dates.slice();
  const previous=async()=>{backups();requestBackup(1,saved[1]);await wait(()=>sheetType==='restore','previous selection')};
  await previous();choose('선택 해제');$('content').querySelectorAll('.pick')[5].click();choose('선택 항목 복구');
  const nextSong=id==='d0'?'d1':'d0';send('select',{id:nextSong});await wait(()=>id===nextSong&&loaded,'transition');
  assert(sheetType==='restoreConfirm','5 confirm retained on track change');choose('취소');assert(sheetType==='restore'&&picks()===1,'5 retained after cancel');
  choose('선택 항목 복구');window.goBack();assert(sheetType==='restore'&&picks()===1,'5 back retains selection');
  Android.qaFailOnce();choose('선택 항목 복구');choose('확인');
  assert(pendingRestore?.values['draft.d4']==='Old','1 opened previous');
  window.receive('backupFailed',true);window.receive('restorePointFailed','stale');
  assert(!!pendingRestore&&!$('busy').hidden,'3 unrelated failure ignored');
  await wait(()=>!pendingRestore&&!rollback&&$('busy').hidden,'intentional failure');
  assert(Android.qaFailed()&&readDraft('draft.d4')==='Current'&&dates.join()===saved.join(),'1 rollback kept live values');
  backups();requestBackup(0,saved[0]);await wait(()=>sheetType==='restore','recent still available');closeSheet();
  await previous();choose('선택 항목 복구');choose('확인');
  assert(pendingRestore?.values['draft.d4']==='Old','1 original selected again');
  localStorage.qaDone='1';log('RETRY')
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
})();