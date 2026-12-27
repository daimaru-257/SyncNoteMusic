(async()=>{
 const log=s=>Android.qaLog(s),sleep=n=>new Promise(r=>setTimeout(r,n));
 const wait=async(f,s)=>{for(let i=0;i<550;i++){if(f())return;await sleep(40)}throw Error('timeout '+s)};
 const verify=(v,key)=>log((v?'PASS ':'BROKEN ')+key);
 const box=$('content'),select=s=>box.querySelector(s),click=n=>[...box.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(n)).click();
 try{
  await wait(()=>backupReady&&loaded&&song,'load');
  if(!isDemo(song)||!nativeRecords)throw Error('empty demo package required');
  const phase=localStorage.labPhase,dk='draft.d0';
  if(!phase){
   Android.qaUpdate();await wait(()=>Android.qaDelay()>0,'update clock');
   const delay=Android.qaDelay();verify(delay>=4900&&delay<7000,'190-01 simulated eligible to install request '+delay+'ms');
   verify(Android.qaSearch(),'361-07 R&B search');
   saveDraft(dk,'Older');const rv=sourceVersion(dk);
   Android.qaReject(true);saveDraft(dk,'Alpha');saveDraft('draft.d1','One');saveDraft('draft.d2','Two');Android.qaReject(false);
   const base=generation;
   if(!Android.readDraftFile(dk)||!store(dk,'Beta'))throw Error('missing checkpoint');
   verify(Android.draftRevision(dk)>rv&&!Android.readDraftFile(dk)&&!Android.checkpointAt(dk,JSON.stringify({text:'Alpha',token:-7}),base),'430-08 stale checkpoint rejected after new revision');
   // Check persisted values as well as the visible settings after a rejected transaction.
   let old=prefs.pauseUnplug,level=soundSettings.level;
   Android.qaReject(true);settings();click('이어폰 분리');soundPanel();click('음량 평준화');Android.qaReject(false);
   verify(prefs.pauseUnplug===old&&soundSettings.level===level&&pref('audioPrefs',{level}).level===level,'430-04 reject settings without changing current state');
   closeSheet();saveList(null,'Local',['d3','d4']);const test=lists.at(-1);
   Android.qaReject(true);const failed=forgetRegistration('d4');Android.qaReject(false);
   const consistent=!failed&&test.ids.length===2&&values().lists.at(-1).ids.length===2;
   const retry=forgetRegistration('d4');verify(consistent&&retry&&test.ids.length===1&&values().lists.at(-1).ids.length===1,'430-05 failed removal and atomic retry');
   localStorage.labPhase='saved';await sleep(950);
   saveDraft('draft.d3','[00:01]Saved');saveDraft('draft.d5','Other');
   store('labels',{d3:{rating:3,tags:['Test']}});store('lists',[{name:'Latest',ids:['d3']}]);
   if(!writeRecords({'edit.d3':{raw:'[00:01]Saved',delta:0}},['draft.d3']))throw Error('commit');
   log('AWAIT_RESTART');return
  }
  if(phase==='saved'){
   const v=values();
   verify(v.labels?.d3?.rating===3&&v.labels.d3.tags[0]==='Test'&&v.lists?.[0]?.name==='Latest'&&v['edit.d3']?.raw==='[00:01]Saved','428-01 committed edits tags lists after stop');
   verify(!readDraft('draft.d3')&&v['edit.d3']?.raw==='[00:01]Saved','428-02 apply removes only draft on restart');
   verify(readDraft(dk)==='Beta'&&readDraft('draft.d1')==='One'&&readDraft('draft.d2')==='Two','430-08 newer revision wins and both emergency files restored');
   clearTimeout(backupTimer);const oldDate=dates[0];makeBackup(false,true);await wait(()=>dates[0]&&dates[0]!==oldDate&&!backupJob,'backup saved');
   store('edit.d3',{raw:'[00:01]Older',delta:0});clearTimeout(backupTimer);
   localStorage.labPhase='recovery';await sleep(850);Android.qaInterrupt(false);await wait(()=>Android.qaRecoveryState()!==0,'guard begin');
   if(Android.qaRecoveryState()!==1)throw Error('cannot stage private recovery');
   log('AWAIT_RESTART');return
  }
  if(phase==='recovery'){
  Android.qaInterrupt(true);await wait(()=>Android.qaRecoveryState()!==0,'guard read');
  verify(Android.qaRecoveryState()===2&&values().lists[0].name==='Latest'&&values()['edit.d3'].delta===0,'430-07 restore journal rollback on cold start');
  clearTimeout(backupTimer);
  const older=values()['edit.d3']?.raw==='[00:01]Older';
  backups();requestBackup(0,dates[0]);await wait(()=>sheetType==='restore','reading archive');
  if(!older)throw Error('local fixture already current');
  localStorage.labPhase='restored';await sleep(500);
  click('선택 해제');click('가사 편집본');click('선택 항목 복구');click('확인');return
  }
  if(phase!=='restored')throw Error(phase);
  verify(values()['edit.d3']?.raw==='[00:01]Saved','428-03 recovered newer edit from ZIP after restart');
  closeSheet();Android.qaStop();await sleep(450);Android.qaRange(300);await sleep(130);Android.qaStart();
  await wait(()=>playing&&readyForProbe(),'playback');
  function readyForProbe(){return Android.qaNow()>=1950}
  const frame=()=>JSON.parse(Android.qaFrames()||'null');await wait(()=>frame()?.[1]>=6615*3,'short loop');
  verify(loopA===2000&&loopB===2300&&Android.qaNow()<2500,'101-06 preset loop survives stop');
  Android.qaRange(0);send('speed',{value:1});await sleep(170);
  send('select',{id:'d0',queue:['d0','d1','d2']});await sleep(450);Android.qaStart();await wait(()=>playing&&Android.qaNow()>0,'restart media');
  for(const rate of [1,1.5]){
   send('speed',{value:rate});await sleep(180);const drift=[];
   for(let n=0;n<8;n++){
    const before=Android.qaNow();
    const ms=await new Promise(resolve=>{reviewPanel();studioStamp(resolve)});
    const after=Android.qaNow();drift.push(Math.max(0,captureLyricTime(before)-ms,ms-captureLyricTime(after)));await sleep(80)
   }
   verify(Math.max(...drift)<=10,'101-05 x'+rate+' sampling outside interval ms '+drift.join(','))
  }
  closeSheet();send('speed',{value:1});send('sleepAfter',{enabled:true});await sleep(250);let stopped=!Android.qaNext();send('timer',{value:5});await wait(()=>Android.qaNext(),'timer primes next');
  verify(stopped&&Android.qaNext(),'300-06 sleep after to timed sleep reprimes');
  send('timer',{value:0});Android.qaStop();log('DONE')
 }catch(e){Android.qaStop();log('FAIL '+e.message+' '+e.stack)}
})();


