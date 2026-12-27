// Isolated WebView tests. Only the disposable QA app exposes this bridge.
(async()=>{
 if(typeof Android.qaLog!=='function')return;
 const log=s=>Android.qaLog('4310 '+s),sleep=n=>new Promise(r=>setTimeout(r,n));
 const check=(x,n)=>{if(!x)throw Error(n+' · '+sheetType+' '+$('toast').textContent);log('PASS '+n)};
 const box=$('content'),sel=s=>box.querySelector(s),buttons=()=>[...box.querySelectorAll('button')];
 const press=n=>{const b=buttons().find(x=>x.textContent.trim()===n);if(!b)throw Error('no '+n+' '+sheetType+' '+$('toast').textContent);b.click()};
 const original='[00:01.00]One\n[00:03.00]Two\n[00:06.00]Three';
 const changed='[00:00.50]Intro\n[00:02.00]One\n[00:04.00]Two\n[00:09.00]Three';
 const reload=text=>window.receive('lyrics',{id,text});
 const reset=()=>{closeSheet();forget('edit.'+id);loadLyrics(original,0)};
 const field=()=>sel('.studioField input');
 try{
  for(let i=0;i<400&&!(backupReady&&loaded&&song);i++)await sleep(100);
  check(isDemo(song)&&nativeRecords,'offline initial catalog');
  reset();timelinePanel(1);field().value='corrected';press('원문');check(field().value==='corrected','03 same tab');
  press('발음');field().value='pronunciation';press('번역');field().value='translation';
  press('원문');check(field().value==='corrected','03 original survives');
  press('발음');check(field().value==='pronunciation','03 reading survives');
  press('변경 미리보기');press('돌아가기');press('번역');check(field().value==='translation','03 preview back');
  press('변경 미리보기');press('변경 적용');
  check(doc.raw.includes('corrected||pronunciation||translation')&&values()['edit.'+id].raw===doc.raw,'03 multi-track commit');
  reset();timelinePanel(1);field().value='recover';press('변경 미리보기');reload(changed);press('돌아가기');
  check(sheetType==='timelineCopy'&&sel('textarea').value==='recover'&&doc.raw===changed,'03 stale preview recovery');
  reset();timelinePanel(1);field().value='keep';sel('.linePicker').value='2';sel('.linePicker').onchange();press('계속 편집');
  check(field().value==='keep'&&sel('.linePicker').value==='1','03 cancel row navigation');
  reset();reviewPanel();reviewState.note.value='first memo';press('완성도 검사 0');press('내 표시 0');
  check(reviewState.note.value==='first memo','04 memo survives both tabs');
  for(let n=0;n<3;n++){
   const label='mark '+n;reviewState.note.value=label;press('지금 위치 표시');
   const token=pendingStamp.token;reload(n%2?original:changed);reviewState.note.value='still typing';
   const result={id,token,at:3500+n};window.receive('stamp',result);window.receive('stamp',result);
   const marks=values()['review.'+id];check(marks?.length===n+1&&marks[n].note===label&&reviewState.note.value==='still typing','02 delayed result once '+n)
  }
  press('지금 위치 표시');const last=pendingStamp.token;sel('[aria-label="표시 삭제"]').click();
  check(reviewState.note.value==='still typing','04 delete keeps memo');
  window.receive('stamp',{id,token:last,at:6000});
  check(values()['review.'+id].length===3&&values()['review.'+id][0].note==='mark 1','02 no deleted mark resurrected');
  press('지금 위치 표시');const abandoned=pendingStamp.token;closeSheet();window.receive('stamp',{id,token:abandoned,at:9000});
  check(values()['review.'+id].length===3,'02 cancel on close');
  reset();editTools(1);reload(changed);press('가사 구간 반복');
  check(sel('select').value==='2'&&box.textContent.includes('00:04.00'),'05 loop anchor');
  reset();timelinePanel(1);reload(changed);press('이 화자만 구간 보정');
  check(field().value==='3','05 range correct row');
  press('보정 미리보기');check(!box.textContent.includes('One')&&box.textContent.includes('Two'),'05 range preview excludes previous row');
  reset();editTools(1);reload(changed+'\n[00:12.00]Two');press('가사 구간 반복');
  check(sheetType==='edit','05 ambiguous chorus blocked');
  const sub='1\n00:00:01,000 --> 00:00:02,000\nFirst\n\n2\n00:00:03,000 --> 00:00:05,000\nSecond\n';
  for(const fn of [structure,wordEditor]){
   reset();reload(sub);fn(1);reload(sub.replace('Second','Other'));press('확인');
   check(doc.sub&&doc.raw.includes('Other')&&!values()['edit.'+id],'06 reject stale '+fn.name)
  }
  reset();reload(sub);structure(1);press('확인');check(!doc.sub&&sheetType==='structure','06 current document accepted');
  reset();openEditor();buttons().find(b=>b.textContent.startsWith('검사 ')).click();
  reload(changed+'\n[03:00.00]Late');check(sheetType==='syncReport'&&box.textContent.includes('Late'),'07 report adds error');
  reload(original);check(!box.textContent.includes('Late')&&box.textContent.includes('오류가 없습니다'),'07 report removes error');
  reset();const card='1234-ABCD',suffix='Music/Song.flac',legacy=card+'/'+suffix;
  const add=(c,root)=>{const t={...song,id:c.repeat(32),title:'Candidate '+c,demo:undefined,temporary:false,missing:false,file:'Song.flac',folder:Android.qaFolder(root+suffix)};tracks.push(t);byID.set(t.id,t);return t};
  const local=add('c','primary:'+card+'/'),sd=add('d',card+':');
  const file=(path,hint='e'.repeat(32))=>({name:'old.m3u8',text:'#EXTM3U\n'+(hint?'#SYNCNOTE-ID:'+hint+'\n':'')+path+'\n'});
  importList(file(legacy));check(sheetType==='listConflict'&&box.textContent.includes('Candidate c')&&box.textContent.includes('Candidate d'),'01 two legacy choices');
  buttons().find(b=>b.textContent.includes('Candidate c')).click();press('확인');check(lists.at(-1).ids.join()===local.id,'01 save selected internal');
  for(const [p,t] of [['./'+legacy,local],['/storage/'+legacy,sd],['file:///storage/'+legacy,sd],['/storage/emulated/0/'+legacy,local]]){
   check(parsePlaylist(file(p,'')).ids.join()===t.id,'01 explicit '+p)
  }
  for(const [removed,kept] of [[local,sd],[sd,local]]){
   deletedRegistrations.add(removed.id);
   const x=parsePlaylist(file(legacy));check(x.ambiguous?.candidates.join()===kept.id&&!x.ids.length,'01 sole candidate needs approval '+kept.title);
   deletedRegistrations.delete(removed.id)
  }
  importList(file(legacy));press('이 곡 건너뛰기');check($('toast').textContent.includes('직접 건너뛴'),'01 explicit skip');
  log('DONE')
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
})();