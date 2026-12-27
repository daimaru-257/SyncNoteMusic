// Runs in an empty, offline package only.
(async()=>{
 if(typeof Android.qaLog!=='function')return;
 const log=s=>Android.qaLog('434 '+s),sleep=n=>new Promise(done=>setTimeout(done,n));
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
  if(localStorage.phase==='lists'){
   rawEditor();choose('시간 찍기');
   check($('content').innerText.includes('1 / 2')&&readDraft(tk).version===sourceVersion(dk),'2 partial restore retains source');
   closeSheet();localStorage.phase='full';await select(0);confirm(5);return
  }
  if(localStorage.phase==='full'){
   rawEditor();choose('시간 찍기');
   check($('content').innerText.includes('1 / 2')&&readDraft(tk).version===sourceVersion(dk),'2 ZIP retains source');closeSheet();
   const before=dates[0];makeBackup(false,true);await wait(()=>dates[0]!==before,'post restore backup');check(true,'1 post restore backup');
   log('DONE');return
  }
  if(recordKeys().some(k=>k.startsWith('draft.')))throw Error('use fresh install');
  for(const name of ['One','Two']){saveList(null,name,[id]);listMenu(lists.at(-1));choose('홈에 고정')}
  pinEditor();$('content').querySelector('[aria-label="One 뒤로"]').click();
  const one=lists.find(l=>l.name==='One'),ref='list:'+one.pinKey;
  check(!!one.pinKey&&prefs.pinSequence.includes(ref),'8 pin baseline');closeSheet();removeList(one);
  check(!prefs.pinSequence.includes(ref)&&!pref('prefs',{}).pinSequence.includes(ref),'8 persisted pin cleanup');
  const old='c'.repeat(32),live='b'.repeat(32),gone='a'.repeat(32),mid='e'.repeat(32);
  for(const [key,title] of [[old,'Zulu'],[live,'Alpha'],[mid,'Middle'],[gone,'Beta']])
   byID.set(key,{...song,id:key,title,demo:undefined,file:key+'.flac',temporary:false,missing:false});
  byID.get(old).sameAs=live;hiddenSongs.add(old);
  saveList(null,'QA',[mid,old]);const mix=lists.at(-1);
  const root=node('section'),previous=collection;collection=[lookup(live),lookup(mid)];
  $('searchbox').hidden=true;suggestedSongs(root,mix,listItems(mix));collection=previous;
  root.querySelector('[aria-label="Alpha 추가"]').click();
  check(mix.ids.includes(live)&&listItems(mix).length===2,'4 suggested song added');
  exportList(mix);await wait(()=>Android.qaCount()>0,'export');check(Android.qaCount()===2,'6 exactly two playlist paths');
  hiddenSongs.delete(old);marks[old]=[{at:1500,name:'Target',note:''}];store('marks',marks);
  findMarks();check($('content').innerText.includes('Target'),'5 alternate bookmark');closeSheet();
  displayed=[lookup(gone),lookup(mid)];selectTracks();choose('전체 선택');completeRemoval(gone,'');
  choose('1곡 관리');choose('좋아요에 추가');
  check(likes.has(mid)&&!likes.has(gone)&&!values().likes.includes(gone),'3 removed song excluded');
  saveDraft(dk,'One\nTwo');rawEditor();choose('시간 찍기');choose('현재 시간 찍기');
  await wait(()=>readDraft(tk)?.stamps?.length===1,'tap');closeSheet();
  clearTimeout(backupTimer);Android.qaHistory(JSON.stringify(values()));await wait(()=>Android.qaReady()!==0,'create history');
  check(Android.qaReady()===1,'1 independent backups');
  dates=JSON.parse(Android.qaDates());const saved=dates.slice(0,2);
  saveDraft('draft.d5','Pending');
  await select(1);confirm(4);await wait(()=>!pendingRestore&&!rollback&&$('busy').hidden,'rollback');
  check($('toast').textContent.includes('128 MiB')&&Android.qaCountHistory()===36,'1 over limit rolled back');
  await wait(()=>dates[2]>0,'deferred retry');
  check(saved.join()===dates.slice(0,2).join()&&!dirty,'7 retry kept both ZIPs');
  await select(2);choose('모두 선택');choose('선택 항목 복구');check(sheetType==='restoreConfirm','7 deferred copy readable');choose('취소');closeSheet();
  localStorage.phase='lists';await select(1);confirm(7)
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
})();