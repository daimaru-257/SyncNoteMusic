async function test(){
 try{
 const check=(v,n)=>ok(v,'427 '+n);
 const repo=Array.from({length:10},(_,i)=>({id:(i+10).toString(16).padStart(32,'0'),file:'t'+i+'.flac',album:'ALB'+i,title:'S'+i,artist:'A'+i,duration:121000,lyrics:false}));
 const [first,t,x,y]=repo,alias={...t,id:repo[6].id,sameAs:t.id},survivor={...alias,sameAs:undefined};
 const events=[],days=['2026-12-26 10:00 '+first.id,'2026-12-25 11:30 '+x.id],relay=window.Android.post;
 window.Android.post=raw=>{
  const msg=JSON.parse(raw);events.push(msg);
  if(msg.op==='dayLog')return window.receive('dayLog',days.slice());
  if(['registrationCleaned','lyricsZip','bulkInfo'].includes(msg.op))return;
  relay(raw)
 };
 const cat=rows=>window.receive('catalog',{tracks:rows,state:{...data}});
 Object.assign(data,{id:first.id,queue:[first.id],playing:true,ready:true});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',returnHere:false});
 const play=(o,extra={})=>{Object.assign(data,{id:o.id,at:500,...extra});window.receive('state',{...data})};
 const home=()=>{closeSheet();chooseView('library');musicGo('home')},sel=s=>$('content').querySelector(s);
 const choose=v=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===v).click();
 const filter=k=>{goTab(0);filterMenu();sel('[data-filter="'+k+'"]').click()};
 const edit={raw:'[00:01.00]Alpha test\n[00:05.00]Beta test',delta:0};
 const receipt={id:t.id,token:'qa427',related:[alias.id]};
 if(localStorage.cold427){
  check(!backupReady,'cold start before catalog');
  window.receive('removed',receipt);
  window.receive('removed',{id:x.id,token:'aborted',related:[]});
  cat([first,survivor,x]);await sleep(350);home();
  check(prefs.pins.length===3&&prefs.pins.every(p=>p.ref===alias.id),'recover all three pins on restart');
  check(prefs.pinSequence.join()===['artist','song','album'].map(k=>k+':'+alias.id).join(),'recover pin order');
  check(!pref('edit.'+t.id,null)&&pref('edit.'+alias.id,null)?.raw===edit.raw,'only removed registration cleaned');
  check(pref('edit.'+x.id,null)?.raw===edit.raw,'interrupted removal keeps live registration edits');
  check(events.filter(m=>m.op==='registrationCleaned').length===2,'acknowledge after catalog');
  window.receive('removed',receipt);
  check(prefs.pins.length===3&&validBackup(values(false)),'idempotent cleanup and valid backup');
  localStorage.removeItem('cold427');log('DONE');return
 }
 cat(repo);await sleep(350);home();goTab(0);
 bulkActions([x,y]);choose('별점과 태그 일괄 변경');sel('select').value='3';sel('input').value='Night';
 play(t);check(sel('select')?.value==='3'&&sel('input')?.value==='Night','batch labels survive skip');
 choose('변경 확인');play(first);choose('확인');
 check(labels[x.id]?.rating===3&&labels[y.id]?.tags.includes('Night')&&!labels[t.id],'confirm updates original targets only');
 bulkActions([x,y]);choose('곡 정보 일괄 편집');const f=sel('input:not([type=checkbox])');f.value='Night';f.dispatchEvent(new Event('input'));play(t);await sleep(250);
 check(f.isConnected&&f.value==='Night','batch metadata stays open');
 choose('변경 적용');play(first);choose('확인');
 check(events.find(m=>m.op==='bulkInfo')?.changes.map(v=>v.id).join()===[x.id,y.id].join(),'metadata applies to selected ids after skip');
 bulkActions([x,y]);choose('곡 정보 일괄 편집');cat([first,t,x]);check(!sheetType,'removed target closes stale form');
 const old={...alias,album:'Other',artist:'Other',credit:'Other'},other={...y,album:'Other',artist:'Other'};
 cat([first,t,old,other]);home();store('edit.'+alias.id,edit);
 for(const k of ['all','linked']){
  filter(k);const selected=displayed.filter(o=>sameRecording(o.id,t.id));
  check(selected.length===1,'one visible recording '+k);
  bulkActions(selected);choose('선택한 곡 가사 검사');await sleep(180);
  check($('content').innerText.includes('정상 · 2줄'),'audit finds saved edit '+k);closeSheet();
  bulkActions(selected);choose('가사 ZIP 내보내기');const send=events.filter(m=>m.op==='lyricsZip').pop();
  check(send.ids.join()===alias.id&&send.edits[alias.id].includes('Beta test'),'ZIP uses saved registration '+k)
 }
 for(const kind of ['album','artist']){
  home();filter('linked');trackMenu(displayed.find(v=>v.id===alias.id));choose(kind==='album'?'앨범으로 이동':'아티스트로 이동');await sleep(160);
  check(inside?.ref===t.id&&inside.detail===kind&&displayed.some(v=>v.id===t.id)&&!displayed.some(v=>v.id===y.id),'correct detail '+kind)
 }
 home();cat([{...first,lyrics:true},t,old]);filter('linked');bulkActions(displayed);choose('보관함에서 제외 · 복원 가능');
 check($('content').innerText.includes('2곡을'),'confirm two exclusions');choose('확인');
 check(!displayed.length&&hiddenSongs.has(t.id)&&hiddenSongs.has(first.id),'both recordings excluded');hideSelection([t,first],false);home();
 check(!hiddenSongs.size&&pref('edit.'+alias.id,null)?.raw===edit.raw,'restore preserves edit');
 cat(repo.filter(r=>r.id!==alias.id));home();play(first,{queue:repo.slice(0,6).map(o=>o.id)});openQueue();$('chooseQueue').click();
 for(const o of [x,y])sel('[data-key="'+o.id+'"] .track').click();
 const query=$('queueSearch');query.value='S3';query.oninput();play(t);
 check(query.isConnected&&query.value==='S3'&&sel('.resultCount').textContent.startsWith('2곡 선택'),'queue selection survives skip and search');
 play(x);check(sel('.resultCount').textContent.startsWith('1곡 선택')&&sel('.picked')?.dataset.key===y.id,'only new current removed from selection');
 play(x,{queue:[x.id,t.id]});check(sel('.resultCount').textContent.startsWith('0곡 선택'),'removed queue item pruned');closeSheet();
 dayPanel();days.unshift('2026-12-26 10:05 '+t.id);play(t,{statsRevision:99});
 check(sel('select').options[0].text.includes('2회')&&$('content').querySelectorAll('.dayEntry').length===2,'daily refresh on next song');
 sel('select').selectedIndex=1;sel('select').onchange();days.unshift('2026-12-26 10:07 '+y.id);play(t,{statsRevision:100});
 check(sel('select').value==='2026-12-25'&&sel('select').options[0].text.includes('3회'),'stats revision preserves day');
 const count=events.filter(m=>m.op==='dayLog').length;play(t);
 check(events.filter(m=>m.op==='dayLog').length===count,'no day reload on time tick');home();
 play(first,{queue:[first.id]});cat([t,alias,first,x]);home();
 for(const kind of ['album','artist','song'])togglePin(t,kind);
 prefs.pinSequence=['artist','song','album'].map(k=>k+':'+t.id);store('prefs',prefs);
 store('edit.'+x.id,edit);store('edit.'+t.id,edit);localStorage.cold427='ready';await sleep(350);log('READY cold427');
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
}
})();