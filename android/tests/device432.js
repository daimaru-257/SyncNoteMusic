// Isolated QA package only. Append after mobile.js in a fresh offline test application with Android.qaLog. Never use in a production app.

(async()=>{
 const wait=async (fn,label)=>{for(let i=0;i<240;i++){if(fn())return;await new Promise(r=>setTimeout(r,80))}throw Error(label+' timeout '+$('toast').textContent)};
 const log=x=>Android.qaLog('432 '+x),assert=(x,label)=>{if(!x)throw Error(label+' '+$('toast').textContent);log('PASS '+label)};
 const sel=x=>$('content').querySelector(x),choose=v=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===v).click();
 try{
 await wait(()=>backupReady&&loaded&&song,'init');assert(isDemo(song)&&nativeRecords,'native demo');
 if(lists[0]?.name==='Before'){
   assert(pref('draft.d1',null)==='Kept'&&lists[1]?.artId==='d1','restored ZIP + SQLite');
   log('DONE');return
 }
 if(lists.length)throw Error('fixture not empty');
 const orphan='f'.repeat(32),orphanKey='draft.'+orphan;
 assert(checkpoint(orphanKey,'sample')&&Android.readDraftFile(orphanKey),'emergency created');
 completeRemoval(orphan,'');offerDrafts();
 assert(!Android.readDraftFile(orphanKey)&&!JSON.parse(Android.draftKeys()).includes(orphanKey)&&!(orphanKey in values()),'2 emergency removed');
 const reply=Android.commitRecords(generation,JSON.stringify({'tap.d4':'{"raw":"broken"}','edit.d4':'{"raw":"test"}'}));
 hydrateRecords();draftPanel();closeSheet();assert(reply>0&&isolatedCount===1&&!draftList().includes('tap.d4'),'5 isolated');
 assert(values()['edit.d4'].delta===0&&validBackup(values()),'4 legacy accepted');
 const raw='Line one\nLine two',dk='draft.'+id;saveDraft(dk,raw);detachLyrics(id);
 const arch=draftList().find(k=>k.startsWith(dk+'.'));continueDraft(arch);choose('시간 찍기');
 choose('현재 시간 찍기');await wait(()=>readDraft('tap.'+id)?.stamps?.length===1,'first stamp');closeSheet();saveDraft(dk,raw);
 const tk='tap.'+id,progress=readDraft(tk);
 saveDraft(tk,{...progress,stamps:[1000,2000]});continueDraft(tk);choose('모두 찍고 편집본에 적용');
 assert(!readDraft(arch)&&readDraft(dk)===raw&&!readDraft(tk),'3 archived source only');closeSheet();
 saveDraft(dk,raw);rawEditor();choose('시간 찍기');choose('현재 시간 찍기');await wait(()=>readDraft(tk)?.stamps?.length===1,'stamp2');closeSheet();
 saveDraft(dk,'Changed');saveDraft(dk,raw);saveDraft(tk,{...readDraft(tk),stamps:[1000,2000]});continueDraft(tk);choose('모두 찍고 편집본에 적용');
 assert(readDraft(dk)===raw&&!readDraft(tk),'3 newer identical source survives');closeSheet();
 const mid={...lookup('d2'),id:'a'.repeat(32),title:'Middle'},live={...lookup('d3'),id:'b'.repeat(32),title:'Alpha'},gone={...live,id:'c'.repeat(32),sameAs:live.id,title:'Zulu'};
 for(const t of [mid,gone,live]){byID.set(t.id,t);indexTrack(t)}
 hiddenSongs.add(gone.id);
 const temp={name:'Order',ids:[mid.id,gone.id,live.id]};
 editList(temp);const query=sel('input[type=search]');query.value='Alpha';query.oninput();await new Promise(r=>setTimeout(r,350));log('SEARCH '+$('content').textContent+' ORDER '+orderMembers(temp,1).map(k=>k[0]));
 if($('content').textContent.includes('Alpha')&&orderMembers(temp,1)[0]===gone.id)log('PASS 6 hidden title');else log('FAIL 6 hidden title');closeSheet();
 hiddenSongs.delete(gone.id);for(const t of [mid,gone,live])byID.delete(t.id);
 saveList(null,'Before',['d0','d1'],{artId:'d1'});combineLists();choose('Before');choose('목록 복제');
 assert(lists[1]?.artId==='d1','8 cloned art');
 let full=false;try{submitBackup({...values(),'draft.d1':'음'.repeat(7100000)},{})}catch(e){full=e.message.includes('20 MiB')}assert(full,'7 oversized blocked with guidance');saveDraft('draft.d1','Kept');makeBackup(false,true);await wait(()=>dates[0]&&$('toast').textContent.includes('백업을 저장했습니다'),'backup');
 backups();requestBackup(0,dates[0]);const ticket=readingBackup.ticket;requestBackup(1,dates[1]);assert(readingBackup.ticket===ticket,'1 duplicate blocked');
 closeSheet();editList(lists[0]);sel('input').value='New';await new Promise(r=>setTimeout(r,600));assert(sheetType==='editList'&&sel('input').value==='New','1 editor preserved');choose('변경 저장');
 saveDraft('draft.d1','After');backups();requestBackup(0,dates[0]);await wait(()=>sheetType==='restore','restore');
 choose('선택 해제');sel('.pick').click();receive('restoreData',{ticket,values:values(),songs:1});
 assert($('content').querySelectorAll('.pick.chosen').length===1,'1 stale ignored');
 choose('선택 해제');choose('모두 선택');choose('선택 항목 복구');choose('확인');log('RESTORING');
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
})();