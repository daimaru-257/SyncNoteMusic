(async()=>{
 const log=x=>Android.qaLog(x),sleep=n=>new Promise(r=>setTimeout(r,n));
 const check=(v,n)=>log((v?'PASS ':'BROKEN ')+n);
 const wait=async f=>{for(let i=0;i<400;i++){if(f())return;await sleep(50)}throw Error('timeout')};
 const pick=v=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===v).click();
 try{
 await wait(()=>backupReady&&loaded&&song);
 const dk='draft.d0',tk='tap.d0';
 if(localStorage.deep==='migrated'){
  check(!isolatedCount&&lists[0]?.name==='Normal'&&values()['edit.d0']?.raw.length===15559&&!readDraft(dk),'430-09 good list and committed edit on second startup');
  saveDraft(dk,'One\nTwo');Android.qaReject(true);saveDraft(dk,'One\nTwo!');saveDraft(dk,'One\nTwo');
  rawEditor();pick('시간 찍기');pick('현재 시간 찍기');await wait(()=>readDraft(tk)?.stamps?.length===1);closeSheet();Android.qaReject(false);
  localStorage.mark=readDraft(tk).stamps[0];localStorage.deep='timed';await sleep(650);log('AWAIT_RESTART');return
 }
 if(localStorage.deep==='timed'){
  rawEditor();pick('시간 찍기');const viaRaw=$('content').innerText.includes('1 / 2');closeSheet();
  continueDraft(tk);const viaTap=$('content').innerText.includes('1 / 2');closeSheet();
  check(viaRaw&&viaTap&&readDraft(tk).version===sourceVersion(dk)&&String(readDraft(tk).stamps[0])===localStorage.mark,'435-03 timing from raw and direct draft after process stop');
  log('DONE');return
 }
 check(isolatedCount===1&&!recordValue('draft.d2')&&lists[0]?.name==='Normal','430-09 damaged legacy draft isolated with intact list');
 const vtt='WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nR&amp;B Live';
 check(parseLyrics(vtt).rows.some(r=>lyricQuery(rowText(r)).includes(lyricQuery('R&B')))&&Android.qaVtt(vtt),'361-07 current line and Android full-text VTT normalization');
 const raw='[00:01]'+'x'.repeat(15552);
 saveDraft(dk,raw);const g=generation;
 Android.qaReject(true);const denied=!commitEdit(raw,0,{consume:[dk]});Android.qaReject(false);
 const snapshot=()=>JSON.parse(Android.readRecords()).values;
 check(denied&&generation===g&&JSON.parse(snapshot()[dk])===raw,'430-06 rejected exchange preserves 15559 characters');
 const success=commitEdit(raw,0,{consume:[dk]});
 check(success&&generation===g+1&&!snapshot()[dk]&&JSON.parse(snapshot()['edit.d0']).raw===raw,'430-06 one SQLite revision replaces entire draft');
 localStorage.deep='migrated';await sleep(650);log('AWAIT_RESTART')
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
})();
