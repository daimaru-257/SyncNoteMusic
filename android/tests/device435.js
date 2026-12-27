// Runs in an empty, offline package only.
(async()=>{
 if(typeof Android.qaLog!=='function')return;
 const log=s=>Android.qaLog('435 '+s),sleep=n=>new Promise(done=>setTimeout(done,n));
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
   Android.qaReject(true);
   saveDraft(dk,'One\nTwo');rawEditor();choose('시간 찍기');choose('현재 시간 찍기');
   await wait(()=>readDraft(tk)?.stamps.length===1,'emergency tap');closeSheet();
   check(JSON.parse(Android.draftKeys()).includes(dk)&&JSON.parse(Android.draftKeys()).includes(tk),'2 both emergency files');
   Android.qaReject(false);localStorage.phase='emergency';Android.qaReload();return
  }
  check(localStorage.phase==='emergency','reloaded');
  rawEditor();choose('시간 찍기');
  check($('content').innerText.includes('1 / 2')&&readDraft(tk).version===sourceVersion(dk)&&sourceVersion(dk)>0,'2 emergency rebind after reload');closeSheet();
  check(!JSON.parse(Android.draftKeys()).includes(dk),'2 checkpoint removed after commit');
  forget(dk);forget(tk);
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
  marks[gone]=[{at:1500,name:'Target',note:''}];store('marks',marks);findMarks();
  const search=$('content').querySelector('input');search.value='Target';search.oninput();
  check($('content').innerText.includes('Target'),'5 initial mark');completeRemoval(gone,'');
  check(!$('content').innerText.includes('Target')&&search.value==='Target'&&$('content').textContent.includes('0개'),'5 stale search cleared');closeSheet();
  saveList(null,'QA export',[base,other,lost]);const mix=lists.at(-1);exportList(mix);
  check($('content').innerText.includes('2곡'),'4 initial export');completeRemoval(other,'');
  check($('content').innerText.includes('1곡'),'4 revised count');choose('확인');await wait(()=>Android.qaCount()!==0,'export');
  check(Android.qaCount()===1,'4 exported one path');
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