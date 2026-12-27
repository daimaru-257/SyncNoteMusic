async function test(){
 try{
 const check=(v,n)=>ok(v,'428 '+n);
 const repo=Array.from({length:10},(_,i)=>({id:(i+10).toString(16).padStart(32,'0'),file:'t'+i+'.flac',album:'ALB'+i,title:'S'+i,artist:'A'+i,duration:121000,lyrics:false}));
 const [first,t,x,y]=repo,alias={...t,id:repo[6].id,sameAs:t.id},survivor={...alias,sameAs:undefined};
 const events=[],days=['2026-12-26 10:00 '+first.id,'2026-12-25 11:30 '+x.id],relay=window.Android.post;
 window.Android.post=raw=>{
  const msg=JSON.parse(raw);events.push(msg);
  if(msg.op==='dayLog')return window.receive('dayLog',days.slice());
  if(['registrationCleaned','lyricsZip','bulkInfo','trackInfo','pickArt','artReset','remove','writeList','exportCatalog'].includes(msg.op))return;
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

 const msg=op=>events.filter(m=>m.op===op).pop();
 const field=()=>sel('[aria-label="곡 제목"]');
 const respond=(o,req)=>window.receive('infoChanged',{...o,edited:true,infoRequest:req.infoRequest});
 cat(repo);await sleep(350);home();goTab(0);
 trackInfo(t);field().value='Saved';choose('곡 정보 저장');const req=msg('trackInfo');closeSheet();
 trackInfo(x);field().value='Keep';respond({...t,title:'Saved'},req);
 check(lookup(t.id).title==='Saved'&&sheetType==='info'&&field().value==='Keep','late song response preserves other form');
 choose('표지 선택');const pic=msg('pickArt');closeSheet();trackInfo(x);field().value='Second';
 respond({...x,cover:'new'},pic);check(field()?.value==='Second','late art response preserves reopened form');
 choose('곡 정보 저장');const r1=msg('trackInfo');field().value='Third';respond({...x,title:'Second'},r1);
 check(field()?.value==='Third','edits typed after save remain');
 choose('곡 정보 저장');const r2=msg('trackInfo');respond({...x,title:'Third'},r2);
 check(!sheetType&&r2.infoRequest&&r2.infoRequest!==r1.infoRequest,'matched request closes the right editor');
 const prev={...alias,sameAs:undefined},grade=()=>{bulkActions([t]);choose('별점과 태그 일괄 변경');sel('select').value='2';sel('input').value='Pending';choose('변경 확인')};
 cat([first,t,alias]);home();labelPanel(alias);sel('[aria-label="5점"]').click();choose('저장');
 grade();cat([first,t,prev]);choose('확인');
 check(labels[alias.id].rating===5&&!labels[t.id]&&sheetType==='batchLabels','split during confirmation blocks change');
 check(sel('input').value==='Pending'&&sel('select').value==='2','review retains pending labels');
 choose('변경 확인');cat([first,t,alias]);choose('확인');
 check(!labels[t.id]&&labels[alias.id].rating===5&&sheetType==='batchLabels','merge requires fresh confirmation');
 choose('변경 확인');choose('확인');
 check(labels[t.id].rating===2&&labels[alias.id].rating===2&&labels[t.id].tags.includes('Pending'),'reconfirmed batch updates new group');
 cat(repo);home();saveList(null,'Cleanup',[x.id,y.id,t.id]);const target=lists.at(-1);
 trackMenu(x);choose('앱에서 영구 삭제');choose('확인');editList(target);sel('input').value='Renamed';
 window.receive('removed',{id:x.id,token:'test'});cat(repo.filter(o=>o!==x));choose('변경 저장');
 check(target.name==='Renamed'&&target.ids.join()===[y.id,t.id].join(),'late removal cannot be undone by rename');
 editList(target);sel('[aria-label="아래로"]').click();window.receive('removed',{id:y.id,token:'test2'});cat([first,t]);choose('변경 저장');
 check(target.ids.join()===t.id,'late removal with reorder');
 cat([first,t,prev]);home();store('edit.'+alias.id,edit);
 saveList(null,'Mix',[t.id,alias.id]);exportList(lists.at(-1));const original=msg('writeList');
 cat([first,t,alias]);home();importList({name:'Mix.m3u8',text:original.text});
 check($('content').textContent.includes('1곡을'),'import counts recordings');choose('확인');
 const mix=lists.at(-1);openListPage(mix);await sleep(200);
 check(mix.ids.length===2&&listCount(mix)==='1곡'&&displayed.length===1,'M3U ids retained and counted once');
 check($('shelf').innerText.includes('2:01')&&!$('shelf').innerText.includes('4:02'),'playlist duration excludes duplicate');
 bulkActions(displayed);choose('선택한 곡 가사 검사');await sleep(180);
 check($('content').innerText.includes('1 / 1곡 검사'),'audit once per lyric source');closeSheet();
 bulkActions(displayed);choose('가사 ZIP 내보내기');check(msg('lyricsZip').ids.join()===alias.id,'ZIP single source');
 store('edit.'+t.id,{...edit,raw:'[00:02.00]Other'});bulkActions(displayed);choose('가사 ZIP 내보내기');
 check(msg('lyricsZip').ids.length===2&&Object.keys(msg('lyricsZip').edits).length===2,'ZIP retains distinct versions');
 forget('edit.'+t.id);home();cat([prev,first]);favorite(prev);hideSelection([prev]);choose('확인');
 cat([t,alias,first]);filter('all');favorite(t);
 check(likedRecording(t.id)&&likes.has(t.id),'hidden favorite cannot block star');favorite(t);
 check(!likedRecording(t.id),'star off removes linked favorites');hiddenPanel();choose('모두 복원');home();
 const cover={...t,cover:'1'};cat([first,cover,alias]);filter('linked');
 check(displayed[0].id===alias.id,'lyrics select alias');
 bulkActions(displayed);choose('플레이리스트에 추가');choose('새 목록 만들기');
 check(sel('.designGrid button')&&sel('.listPicture .art').dataset.artId===t.id,'new list uses primary cover fallback');
 sel('.designGrid button').click();sel('input').value='Picture';choose('저장');
 const artList=lists.at(-1);designList(artList);
 check(artList.artId===alias.id&&sel('.designGrid button')&&sel('.listPicture .art'),'art selection keeps registered id');closeSheet();
 for(const k of ['all','linked']){
  filter(k);bulkActions(displayed.filter(o=>sameRecording(o.id,t.id)));choose('선택한 곡 CSV 내보내기');choose('1곡 저장 위치 선택');
  check(msg('exportCatalog').text.trim().endsWith('"표시"'),'CSV status '+k)
 }
 hideSelection([cover]);choose('확인');check(catalogueCSV([cover]).trim().endsWith('"제외"'),'hidden CSV status');hideSelection([cover],false);
 home();openRecentPlays();
 check(sel('.recentCount').textContent.includes('1회'),'history skips deleted registration');
 days.unshift('2026-12-26 10:01 '+first.id);play(first,{statsRevision:51});
 check(sel('.recentCount').textContent.includes('2회'),'repeat refreshes recent history');
 days.unshift('2026-12-26 10:04 '+t.id);play(t,{statsRevision:52});
 check(sheetType==='recentPlays'&&sel('.recentCount').textContent.includes('3회'),'recent history stays open on skip');
 const reads=events.filter(m=>m.op==='dayLog').length;play(t);
 check(events.filter(m=>m.op==='dayLog').length===reads,'unchanged playback does not reload history');
 closeSheet();check(validBackup(values(false)),'backup remains valid');
 log('DONE')
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
}
})();