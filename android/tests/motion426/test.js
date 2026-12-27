async function test(){
 try{
 const $=id=>document.getElementById(id),tap=k=>$(k).click(),rect=el=>el.getBoundingClientRect();
 const report=s=>log('MEASURE '+s);
 const ptr=(el,ev,x=10,y=10)=>el.dispatchEvent(new PointerEvent('pointer'+ev,{pointerId:5,isPrimary:true,button:0,clientX:x,clientY:y,bubbles:true}));
 const after=()=>sleep(480);
 const shelf=$('shelf'),q=s=>shelf.querySelector(s),all=s=>[...shelf.querySelectorAll(s)],phone=innerWidth<=700;
 const hero=()=>q('.features .musicTile'),recent=()=>q('.recentAlbums .musicTile'),rail=()=>q('.features .musicRail');
 const post=window.Android.post,stats={};
 tracks[0].album=tracks[1].album='여름의 끝';tracks[1].artist=tracks[0].artist;
 tracks[2].album='여름의 끝';
 for(const [i,t] of tracks.entries()){stats['last.'+t.id]=100000-i*1000;stats['count.'+t.id]=7-i}
 window.Android.post=raw=>JSON.parse(raw).op==='statistics'?window.receive('statistics',stats):post(raw);
 window.receive('catalog',{tracks,state:{...data}});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'normal',gestures:true});
 applyPrefs();closeSheet();chooseView('library');musicGo('home');window.receive('statistics',stats);await after();
 const tile=rect(hero()),square=rect(recent().querySelector('.art')),gap=rect(all('.features .musicTile')[1]).left-tile.right;
 report(innerWidth+'x'+innerHeight+' featured='+[tile.x,tile.y,tile.width,tile.height]+' gap='+gap+' recent='+[square.x,square.y,square.width,square.height]);
 ok($('musicHeading').textContent==='홈'&&$('musicHeading').offsetWidth,'visible home title');
 ok($('musicQuick').querySelector('.art')&&$('musicQuick').querySelector('.add'),'local artwork import shortcut');
 ok(rect($('musicQuick')).right<rect($('musicMore')).left,'separate toolbar targets');
 ok(phone?parseFloat(getComputedStyle($('musicHeading')).fontSize)>28:rect($('musicHeading')).right<=rect($('musicNav')).left,'adaptive top bar');
 ok(!phone||Math.abs(tile.left/innerWidth-.049)<.003,'outer margin');
 ok(!phone||Math.abs(tile.width/innerWidth-.6176)<.003,'phone hero width');
 ok(Math.abs(tile.width/tile.height-.75)<.005,'3 by 4 card ratio');
 ok(!phone||Math.abs(gap/innerWidth-.0296)<.003,'phone spacing');
 ok(all('.features .musicTile').filter(x=>rect(x).right<innerWidth+1).length===(phone?1:3),'adaptive complete cards');
 ok(rect(hero().querySelector('.desc')).bottom<=tile.bottom+1&&rect(hero().querySelector('.eyebrow')).top>tile.top+tile.height/2,'caption inside lower half');
 ok(getComputedStyle(hero().querySelector('.art'),'::after').filter.includes('blur'),'artwork blur');
 document.body.classList.add('economy');ok(getComputedStyle(hero().querySelector('.art'),'::after').filter==='none','economy skips blur');document.body.classList.remove('economy');
 document.body.classList.add('contrast');ok(getComputedStyle(hero().querySelector('.art'),'::after').filter==='none','contrast skips blur');document.body.classList.remove('contrast');
 ok(rail().scrollWidth>rail().clientWidth&&getComputedStyle(rail()).scrollSnapType.includes('mandatory'),'scroll and snap');
 ok(shelf.scrollWidth<=shelf.clientWidth+1,'no page horizontal overflow');
 ok(all('.features .musicTile').length===6&&new Set(all('.features .musicTile .art').map(x=>x.dataset.artId)).size===6,'distinct tracks');
 ok(!all('.features .musicTile .art').slice(0,5).some(x=>x.dataset.artId==='d1'),'album diversity first');
 ok(all('.recentAlbums .musicTile').length===5,'same album grouped');
 ok(recent().querySelector('.art').dataset.artId==='d0'&&all('.recentAlbums .art')[1].dataset.artId==='d2','same title different artists separate');
 ok(Math.abs(square.width-square.height)<1&&(!phone||Math.abs(square.width/innerWidth-.402)<.003),'square cover sizing');
 ok(recent().textContent.includes('여름의 끝')&&recent().textContent.includes('서하'),'album title and artist');
 ok(q('.recentAlbums h2 button').getAttribute('aria-label').includes('전체 곡 기록'),'history affordance');
 tap('musicQuick');ok($('sheetTitle').textContent==='음악 추가','open import');closeSheet();
 tap('musicMore');ok(sheetType==='musicMenu','home menu');closeSheet();
 ptr(hero(),'down');ok(hero().classList.contains('cardDown'),'immediate press');
 ptr(hero(),'move',70,10);ptr(hero(),'up',70,10);hero().click();ok(!data.playing&&!hero().classList.contains('cardDown'),'drag suppresses click');
 ptr(hero(),'down');ptr(hero(),'cancel');await after();ok(!hero().classList.contains('cardDown')&&!sheetType,'cancel clears press');
 const origin=recent().parentElement,offset=origin.parentElement.scrollLeft;
 ptr(recent(),'down');await sleep(220);
 ok(Math.abs(origin.parentElement.scrollLeft-offset)<.1,'hold leaves snap point stationary');
 await sleep(340);ptr(recent(),'up');recent().click();
 ok(sheetType==='nowMenu'&&$('sheetTitle').textContent==='앨범'&&!inside,'album hold without navigation');closeSheet();
 const step=rect(all('.features .musicTile')[1]).left-rect(hero()).left;
 rail().scrollLeft=step;await sleep(220);const left=rail().scrollLeft;
 ok(left>10,'horizontal scroll');
 window.receive('statistics',stats);await sleep(180);ok(Math.abs(rail().scrollLeft-left)<2,'statistics preserve position');
 ptr(recent(),'down');ptr(recent(),'up');recent().click();await after();
 ok(inside?.detail==='album'&&musicDestination()==='home'&&all('.albumLine').length===2,'open grouped album');
 tap('musicBack');await after();ok(!inside&&Math.abs(rail().scrollLeft-left)<2,'back preserves carousel');
 tap('dest-library');ok(!$('musicQuick').querySelector('.art'),'shortcut resets on library');
 tap('dest-home');await after();ok(Math.abs(rail().scrollLeft-left)<2,'tab round trip');
 ptr(hero(),'down');await sleep(560);ptr(hero(),'up');hero().click();
 ok(sheetType==='nowMenu'&&!data.playing,'hold featured track without playback');closeSheet();await sleep(260);
 q('.recentAlbums h2 button').click();ok(sheetType==='recentPlays','open full history');
 const records=['2026-12-26 21:59 d0','2026-12-26 21:59 d0','2026-12-26 19:30 d1','2026-12-25 12:00 d2','2026-12-20 02:00 gone','bad'];
 window.receive('dayLog',records);
 const history=()=>[...$('content').querySelectorAll('.dayEntry')];
 ok(history().length===7&&history()[0].textContent===history()[1].textContent,'repeated events retained, stale entries ignored');
 ok(history()[2].textContent.includes('잔향')&&history()[2].textContent.includes('19:30'),'song and time');
 ok($('content').querySelectorAll('.recentPlays h3').length===3&&$('content').textContent.includes('이전 기록'),'grouped dates with separate older stats');
 window.receive('dayLog',Array.from({length:3000},(_,i)=>records[i%3]));
 ok(history().length===60&&$('content').querySelector('.action'),'bounded first page');
 $('content').querySelector('.action').click();ok(history().length===120,'load next page');
 closeSheet();window.receive('dayLog',records);ok(!sheetType&&$('shade').hidden,'ignore late log after dismissal');
 q('.recentAlbums h2 button').click();window.receive('dayLog',records);history()[2].click();
 ok(data.playing&&data.id==='d1'&&data.queue.join(',')==='d0,d1,d2','history playback');
 send('pause');chooseView('library');musicGo('home');await after();
 window.receive('statistics',{});ok(!q('.recentAlbums')&&hero(),'first run with no plays');
 window.receive('statistics',stats);
 prefs.transitions='off';syncMotion();ptr(hero(),'down');ok(getComputedStyle(hero()).transform==='none','reduced motion');ptr(hero(),'up');
 prefs.transitions='normal';applyPrefs();musicGo('home');await after();
 ok(recent()&&hero()&&!data.playing,'home restored');
 ptr(hero(),'down');ptr(hero(),'up');hero().click();
 ok(data.playing&&data.id==='d0','short tap starts featured song');
 send('pause');chooseView('library');musicGo('home');await after();
 const basePost=post;

 // Reproduce late callbacks, restoration and file loss with isolated test data.
 {
 
 const $=k=>document.getElementById(k),tap=k=>$(k).click(),root=$('shelf'),q=s=>root.querySelector(s),list=s=>[...root.querySelectorAll(s)];
 const logCase=(k,v)=>log('CASE '+k+' '+JSON.stringify(v)),home=()=>{closeSheet();chooseView('library');musicGo('home')};
 const repo=Array.from({length:36},(_,i)=>({id:(i+10).toString(16).padStart(32,'0'),file:'t'+i+'.flac',album:'ALB'+i,title:'S'+i,artist:'A'+i,duration:121000,lyrics:false}));
 const stats={},post=basePost,ops=[];let autoStats=true;
 for(const [i,t] of repo.entries()){stats['last.'+t.id]=1730000000000-i*10000;stats['count.'+t.id]=200-i}
 window.Android.post=raw=>{const msg=JSON.parse(raw);ops.push(msg);if(msg.op==='statistics'){if(autoStats)window.receive('statistics',stats);return}post(raw)};
 Object.assign(data,{id:repo[0].id,queue:repo.map(t=>t.id)});window.receive('catalog',{tracks:repo,state:{...data}});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',gestures:true,returnHere:true,sort:0});
 applyPrefs();home();await sleep(130);
 const rail=()=>q('.recentAlbums .musicRail'),feat=()=>q('.features .musicRail'),pos=()=>[feat()?.scrollLeft,rail()?.scrollLeft,root.scrollTop],scroll=async()=>{feat().scrollLeft=525;rail().scrollLeft=705;root.scrollTop=225;await sleep(170)};

 const sendStats=s=>window.receive('statistics',s);
 await scroll();const orig=pos(),matches=()=>pos().every((x,i)=>Math.abs(x-orig[i])<2);
 ok(orig.every(n=>n>0),'both rails and vertical scroll moved');
 tap('miniOpen');await sleep(240);sendStats(stats);savePlace();
 ok(JSON.parse(localStorage.lastShelf).rails[1].left>0,'hidden shelf saved with real offsets');
 chooseView('library');await sleep(195);ok(matches(),'player return offsets');
 favorite(repo[6]);await sleep(170);ok(matches(),'favorite offsets');favorite(repo[6]);
 window.receive('catalog',{tracks:repo,state:{...data}});await sleep(170);ok(matches(),'catalog offsets');
 savePlace();autoStats=false;latestStats={};home();loadPlace();sendStats(stats);await sleep(240);
 ok(matches(),'delayed recent rail restoration');
 const pressed=q('.recentAlbums .musicTile');
 ptr(pressed,'down');await sleep(170);
 sendStats({...stats,['last.'+repo[8].id]:1900000000000});sendStats({...stats,['last.'+repo[9].id]:1900000000000});
 await sleep(400);ok(pressed.isConnected&&sheetType==='nowMenu','hold survives two delayed updates');
 ptr(pressed,'up');closeSheet();await sleep(240);
 ok(q('.recentAlbums .musicTile b').textContent==='ALB9','pending statistics use latest order');
 autoStats=true;home();tap('dest-library');q('.libraryRows button:nth-child(3)').click();
 tap('dest-home');q('.madeRail h2 button').click();ok(musicDestination()==='home'&&inside.curated==='picks','mix keeps home');
 tap('dest-radio');tap('dest-library');ok(tab===1&&!inside,'album grid after mix');tap('dest-home');tap('musicBack');
 tap('dest-search');window.goBack();ok(musicDestination()==='home','search cancel returns home');tap('dest-library');ok(tab===1&&!inside,'library grid after search');
 home();q('.recentAlbums .musicTile').click();savePlace();home();ok(loadPlace()&&inside.detail==='album'&&musicDestination()==='home','restore album origin');window.goBack();ok(!inside&&tab===5,'restore home parent');
 tap('dest-search');$('query').value='S9';$('query').oninput();await sleep(220);openDetail(repo[9],'album');savePlace();home();loadPlace();window.goBack();ok(musicDestination()==='search'&&$('query').value==='S9','restore search parent and query');
 home();q('.recentAlbums .musicTile').click();tap('dest-radio');changeLibraryView({hidden:[repo[0].id]});tap('dest-home');ok(!inside&&tab===5&&!q('.albumHero'),'excluded album returns home');changeLibraryView({hidden:[]});
 home();likes.clear();toggleArtistStar(repo[2]);
 const fav=()=>list('h2 button').find(b=>b.textContent.includes('즐겨찾는 노래'));
 ok(!fav()&&!makeMixes(collection,stats).favorites.length,'artist star excluded from favorites');
 toggleArtistStar(repo[2]);favorite(repo[4]);fav().click();ok(displayed.length===1,'one favorite');
 favorite(repo[4]);ok(displayed.length===0&&q('.empty'),'removed favorite disappears');
 home();autoStats=false;
 const broken=repo.map(t=>({...t,missing:true}));
 window.receive('catalog',{tracks:broken,state:{...data}});sendStats({['last.'+repo[0].id]:1730000000000});
 ok(q('.recentAlbums .musicTile').textContent.includes('다시 연결'),'offline album');
 q('.recentAlbums h2 button').click();window.receive('dayLog',[]);
 const entry=$('content').querySelector('.dayEntry');
 ok(entry.textContent.includes('다시 연결')&&entry.querySelector('time').textContent.includes(':'),'offline row and time');
 entry.click();ok($('sheetTitle').textContent.includes('다시 연결'),'reconnect opens');closeSheet();
 autoStats=true;window.receive('catalog',{tracks:repo,state:{...data}});home();
 // 4.2.4. Keep test data in the disposable app, never in the installed library.
 {
 const t=repo[2],raw='[00:01.00]QA421';
 const backup={prefs,['edit.'+t.id]:{raw,delta:40},['draft.'+t.id]:raw,['line.'+t.id+'.123']:{text:'QA',stamp:'00:01.00'},['words.'+t.id+'.567']:{original:'QA',stamps:[1000]},['tap.'+t.id]:{raw,stamps:[1000]},['practice.'+t.id]:{speed:.9,repeat:1,a:500,b:4500},['sets.'+t.id]:[{name:'QA',a:500,b:4500,count:2,lead:0,gap:0,step:5,base:100}],['review.'+t.id]:[{at:1500,note:'QA'}]};
 const keys=Object.keys(backup).filter(k=>k!=='prefs');logCase('validated',[validBackup(backup),keys.length]);for(const k of keys)store(k,backup[k]);
 const left=()=>keys.filter(k=>localStorage.getItem(k)!==null).map(k=>k.split('.')[0]);
 const openRemove=()=>{trackMenu(t);[...$('content').querySelectorAll('button')].find(b=>b.textContent.includes('앱에서 영구 삭제')).click()};
 const choose=x=>[...$('content').querySelectorAll('button')].find(b=>b.textContent===x).click();
 const bridge=window.Android.post;let calls=0;
 window.Android.post=raw=>{const v=JSON.parse(raw);if(v.op!=='remove')return bridge(raw);calls++;logCase('beforeAndroidProcessing',[left(),!!lookup(t.id)]);setTimeout(()=>window.receive('error','보관함에서 제외하지 못했습니다.'),40)};
 openRemove();choose('취소');logCase('cancel',[left(),calls]);openRemove();choose('확인');await sleep(190);logCase('failed',[left(),!!lookup(t.id),calls,$('toast').textContent]);
 ok(calls===1&&left().length===8,'eight local records survive rejected deletion');
 window.receive('removed',repo[1].id);ok(left().length===8,'unrelated acknowledgement ignored');
 window.receive('removed',t.id);ok(left().length===0,'successful acknowledgement cleans this track');
 window.Android.post=bridge;
 }
 {
 autoStats=false;const initial={};repo.slice(0,24).forEach((t,i)=>initial['count.'+t.id]=35-i);
 sendStats(initial);renderLibrary(true);await sleep(280);
 const rank=()=>list('.musicRail').find(b=>b.dataset.rail?.includes('자주 듣는 음악'));
 sendStats({...initial,['count.'+repo[29].id]:1});await sleep(250);
 rank().querySelector('.musicTile').click();ok(data.queue.length===25&&data.queue[24]===repo[29].id,'rank beyond visible cards included');
 send('pause');home();
 const a=repo[6],primary=repo[1],fresh=repo.map(t=>t.id===a.id?{...a,sameAs:primary.id,lyrics:true}:t);
 const original=[repo[0].id,a.id,repo[2].id];const reset=()=>{Object.assign(data,{id:repo[0].id,queue:[...original],shuffled:false});window.receive('catalog',{tracks:fresh,state:{...data}})};
 reset();tap('dest-search');$('query').value='S1';$('query').oninput();await sleep(200);
 const hit=()=>q('.searchHit[data-id="'+primary.id+'"]'),sent=()=>ops.filter(o=>o.op==='queue').at(-1)?.queue??[];
 hit().querySelector('[data-enqueue=end]').click();ok(sent()[2]===a.id&&link(lookup(a.id)),'search keeps linked registration');
 reset();hit().querySelector('button:last-child').click();[...$('content').querySelectorAll('button')].find(b=>b.textContent==='대기열에 추가').click();ok(sent()[2]===a.id&&link(lookup(a.id)),'menu keeps same registration');
 reset();bulkActions([primary,repo[3]]);
 [...$('content').querySelectorAll('button')].find(b=>b.textContent==='대기열 끝에 추가').click();
 ok(sent().join(',')===[...original,repo[3].id].join(','),'bulk keeps linked version and appends only new songs');
 ok(new Set(sent().map(recordingId)).size===4,'unique recordings after bulk append');
 
 window.receive('catalog',{tracks:repo,state:{...data,id:repo[0].id}});home();sendStats(stats);await sleep(360);
 const chart=()=>q('.chartRail');chart().scrollLeft=650;await sleep(310);
 const x=chart().scrollLeft;sendStats(stats);await sleep(310);ok(x>0&&Math.abs(chart().scrollLeft-x)<2,'chart keeps position');
 window.receive('state',{...data,id:repo[12].id});sendStats(stats);await sleep(210);
 ok($('musicQuick').querySelector('.art').dataset.artId===repo[12].id,'current shortcut cover');
 }
 {
 const nav=k=>tap('dest-'+k);
 musicGo('library');q('.libraryRows button:nth-child(3)').click();
 $('localQuery').value='ALB9';$('localQuery').oninput();await sleep(210);q('.albumTile').click();savePlace();home();loadPlace();window.goBack();
 ok($('localQuery').value==='ALB9'&&displayed.length===1,'album filter restored');
 nav('home');nav('search');musicGo('search');list('.browseTile').find(b=>b.textContent==='아티스트').click();nav('radio');nav('library');
 ok(tab===1&&!inside&&displayed.length===1,'artist browse preserves album filter and tab');
 const pl={name:'Test424',ids:[repo[2].id]};lists.push(pl);
 nav('search');musicGo('search');$('query').value=pl.name;$('query').oninput();await sleep(190);q('.searchHit .track').click();nav('radio');nav('search');
 ok(inside===pl&&musicDestination()==='search','playlist remains in search tab');window.goBack();
 ok($('query').value===pl.name&&musicDestination()==='search','playlist returns to query after switching tabs');
 nav('library');ok(tab===1&&!inside,'playlist does not overwrite library');
 nav('search');ok($('query').value===pl.name,'restored query persists across second tab switch');
 $('query').value='';$('query').oninput();await sleep(210);list('.browseTile').find(b=>b.textContent==='차트').click();q('.circleMix .musicTile').click();savePlace();home();loadPlace();window.goBack();
 ok(inside?.discovery==='chart'&&musicDestination()==='search','chart parent restored');
 const held=async(sel,name)=>{
  await sleep(360);const b=q(sel);ptr(b,'down');await sleep(160);sendStats(stats);await sleep(410);
  ok(b.isConnected&&sheetType==='nowMenu',name);ptr(b,'up');closeSheet();await sleep(240)
 };
 await held('.ranking button.smallTrack','hold through delayed chart response');
 home();favorite(repo[2]);q('.madeRail [data-kind="favorites"]').click();
 await held('.row .track','hold through delayed mix response');home();
 {
 const pick=key=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===key).click();
 const cat=tracks=>window.receive('catalog',{tracks,state:{...data},next:'',play:false});
 const reload=()=>cat(repo.map(t=>({...t})));
 const catalogHold=async(sel,name)=>{
  await sleep(280);const b=q(sel);ptr(b,'down');await sleep(165);reload();await sleep(420);
  ok(b.isConnected&&sheetType==='nowMenu',name);ptr(b,'up');closeSheet();await sleep(300);
 };
 await catalogHold('.recentAlbums .musicTile','recent album hold during catalog refresh');
 musicGo('search');openBrowsePage('chart','차트');
 await catalogHold('.ranking .smallTrack','chart hold during catalog refresh');
 q('.ranking h2 button').click();savePlace();home();loadPlace();await sleep(180);
 ok(inside?.feed==='count'&&musicDestination()==='search'&&displayed.length===36,'chart list restored from ranking');
 window.goBack();ok(inside?.discovery==='chart','back from restored ranking');
 musicGo('library');q('.libraryRows button:nth-child(3)').click();nav('home');
 const makeList=async name=>{
  const playlist={name,ids:[repo[1].id,repo[3].id]};lists.push(playlist);nav('search');musicGo('search');
  $('query').value=name;$('query').oninput();await sleep(200);q('.searchHit .track').click();return playlist
 };
 const first=await makeList('QAfirst');tap('musicMore');pick('목록 삭제');pick('확인');
 ok(!lists.includes(first)&&musicDestination()==='search'&&$('query').value==='QAfirst','delete opens original search');
 nav('radio');nav('library');ok(!inside&&tab===1,'album library unchanged after delete');
 const second=await makeList('QAsecond');q('.row button:last-child').click();pick('앨범으로 이동');nav('library');
 musicGo('library');q('.libraryRows button:nth-child(1)').click();listMenu(second);pick('목록 삭제');pick('확인');nav('search');
 ok(inside?.detail==='album','detail still valid after parent removal');window.goBack();
 ok(!inside&&musicDestination()==='search'&&$('query').value==='QAsecond','deleted parent skipped');
 home();likes.clear();cat(repo.map((t,i)=>i===7?{...t,temporary:true}:t));favorite(lookup(repo[7].id));
 goTab(3);ok(q('.mixTile').textContent.includes('1곡'),'temporary favorite counted');
 q('.mixTile .musicTile').click();ok(displayed.length===1&&displayed[0].temporary,'temporary favorite accessible');
 home();reload();
 const k=repo[3].id,other=repo[4].id,pl2={name:'Reuse',ids:[k,other],artId:k};lists.push(pl2);likes.add(k);
 marks[k]=[1000];marks[other]=[2000];labels[k]={rating:5,tags:['qa']};trims[k]=-7;lyricStyles[k]={size:32,align:'right'};
 for(const [name,value] of Object.entries({lists,likes:[...likes],marks,labels,trims,lyricStyles}))store(name,value);
 changeLibraryView({hidden:[k],orders:[{key:'QA',ids:[k,other]}]});
 window.receive('error','test');ok(hiddenSongs.has(k)&&likes.has(k)&&marks[k][0]===1000,'rejected removal retains metadata');
 window.receive('removed',{id:k,token:'test-receipt'});
 cat(repo.filter(t=>t.id!==k));reload();
 ok(lookup(k)&&collection.some(t=>t.id===k)&&!hiddenSongs.has(k),'same key is visible after registration');
 ok(!likes.has(k)&&!marks[k]&&!labels[k]&&!trims[k]&&!lyricStyles[k],'old song settings cleared');
 ok(!pl2.artId&&pl2.ids.join()===other&&marks[other][0]===2000,'other track and playlist preserved');
 ok(!libraryView.orders.some(e=>e.ids.includes(k))&&validBackup(values(false)),'ordering cleaned and backup valid');
 ok(ops.some(o=>o.op==='registrationCleaned'&&o.token==='test-receipt'),'native deletion receipt acknowledged');
 home()
 }
 }
 }

{
 const ok424=(v,name)=>ok(v,'424 '+name);
 const catalog424=items=>window.receive('catalog',{tracks:items,state:{...data},next:'',play:false});
 const selected424=text=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===text).click();
 const nav424=k=>tap('dest-'+k),back424=()=>window.goBack();
 const search424=async term=>{musicGo('search');$('query').value=term;$('query').oninput();await sleep(260)};
 const browse424=text=>[...shelf.querySelectorAll('.browseTile')].find(b=>b.textContent===text).click();
 const repo424=Array.from({length:36},(_,i)=>({id:(i+250).toString(16).padStart(32,'0'),file:'t'+i+'.flac',album:'ALB'+i,title:'S'+i,artist:'A'+i,duration:121000,lyrics:false}));
 const [current,primary,second,anchor,neighbor]=repo424;
 Object.assign(neighbor,{album:anchor.album,artist:anchor.artist});
 const alias=repo424[6]={...primary,id:repo424[6].id,sameAs:primary.id,lyrics:true};
 Object.assign(data,{id:current.id,queue:[current.id],shuffled:false,playing:false});likes.clear();lists.length=rules.length=0;
 catalog424(repo424);musicGo('home');prefs.pins=[];togglePin(anchor,'album');togglePin(anchor,'artist');togglePin(anchor,'song');
 prefs.pinSequence=['artist:'+anchor.id,'song:'+anchor.id,'album:'+anchor.id];store('prefs',prefs);
 window.receive('removed',{id:anchor.id,token:'pin-424'});const active=repo424.filter(t=>t!==anchor);catalog424(active);
 ok424(prefs.pins.length===2&&prefs.pins.every(p=>p.ref===neighbor.id),'pin transfer on removal');
 ok424(prefs.pinSequence.join()==='artist:'+neighbor.id+',album:'+neighbor.id&&validBackup(values(false)),'persistent pin order and backup');
 const pl424={name:'QAList424',ids:[primary.id,second.id]},rule424={name:'QASmart424',rating:0,all:false,tags:['QA424'],query:''};
 lists.push(pl424);rules.push(rule424);labels[primary.id]={rating:5,tags:['QA424']};
 musicGo('library');q('.libraryRows button:nth-child(3)').click();nav424('search');await search424(pl424.name);q('.searchHit button:last-child').click();selected424('목록 열기');
 ok424(inside===pl424&&musicDestination()==='search','search menu keeps origin');
 back424();ok424($('query').value===pl424.name,'search menu retains query');
 musicGo('home');musicGo('search');browse424('플레이리스트');[...shelf.querySelectorAll('.mixTile .musicTile')].find(b=>b.textContent.includes(rule424.name)).click();
 ok424(musicDestination()==='search'&&inside.rule===rule424,'browse smart list keeps origin');
 nav424('radio');nav424('library');ok424(tab===1&&!inside,'album screen preserved');
 await search424(rule424.name);q('.searchHit .track').click();nav424('library');
 renameTag('QA424',['QA424']);$('content').querySelector('input').value='new424';selected424('변경 확인');selected424('확인');closeSheet();nav424('search');
 ok424(inside.rule.tags[0]==='new424'&&displayed.length===1,'tag change in another tab');
 nav424('library');musicGo('library');q('.libraryRows button:first-child').click();listCommands();selected424('스마트 목록 관리');$('content').querySelector('[aria-label="조건 삭제"]').click();selected424('확인');nav424('search');
 ok424(!rules.length&&!inside&&$('query').value===rule424.name,'deleted rule skipped');
 const restored=repo424.at(-1);hideSelection([restored]);selected424('확인');musicGo('fresh');q('.songMatrix h2 button').click();const count424=displayed.length;
 nav424('library');hideSelection([restored],false);nav424('fresh');ok424(displayed.length===count424+1&&displayed[0]===restored,'newly restored track enters live feed');
 favorite(alias);goTab(3);ok424(q('.mixTile').textContent.includes('1곡')&&likedRecording(primary.id),'alias favorite counted once');
 q('.mixTile .musicTile').click();await sleep(230);ok424(displayed.length===1&&displayed[0]===alias&&link(alias),'alias favorite opens linked version');
 favorite(primary);ok424(!likedRecording(alias.id)&&!likes.has(alias.id),'unstar across registrations');
 const txt='#EXTM3U\n#SYNCNOTE-ID:'+alias.id+'\nt1.flac\n#SYNCNOTE-ID:'+primary.id+'\nt1.flac\n';
 importList({text:txt,name:'QADup.m3u8'});selected424('확인');const saved424=lists.at(-1);ok424(saved424.ids.length===2,'M3U registrations untouched');
 listMenu(saved424);selected424('대기열에 추가');ok424(queue.join()===[current.id,alias.id].join(),'append keeps one recording');
 openListPage(saved424);tap('all');ok424(data.queue.join()===alias.id,'play all retains first linked version once');
 startTrack(primary,[alias,primary,second],true);ok424(data.queue.length===2&&data.queue.includes(primary.id)&&!data.queue.includes(alias.id)&&data.linear.length===2,'explicit selection preserved during shuffle');
 Object.assign(data,{id:current.id,queue:[current.id,alias.id,primary.id],shuffled:false});catalog424(active);
 bulkActions([primary,second]);selected424('대기열 끝에 추가');ok424(queue.join()===[current.id,alias.id,second.id].join(),'existing duplicates collapsed on append');
 undoQueue();ok424(queue.join()===[current.id,alias.id].join(),'undo retains one recording');closeSheet();
}
{
 const check=(v,s)=>ok(v,'425 '+s),cmd=text=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===text).click();
 const fresh=Array.from({length:8},(_,i)=>({id:(500+i).toString(16).padStart(32,'0'),title:'Case'+i,file:'f'+i+'.flac',album:'Group'+i,artist:'Artist'+i,duration:120000,lyrics:false}));
 const [main,other,third]=fresh,alt={...main,id:'a'.repeat(32),sameAs:main.id,lyrics:true};
 const allRows=[...fresh,alt],messages=[],counts={};
 const relay=window.Android.post;
 window.Android.post=raw=>{const m=JSON.parse(raw);messages.push(m);if(m.op==='statistics')window.receive('statistics',counts);else relay(raw)};
 Object.assign(data,{id:other.id,queue:[other.id],shuffled:false,playing:false});
 prefs.pins=[];prefs.pinSequence=[];likes.clear();lists.length=0;rules.length=0;librarySlots.clear();
 window.receive('catalog',{tracks:allRows,state:{...data}});
 const home425=()=>{closeSheet();chooseView('library');musicGo('home')};
 home425();favorite(alt);goTab(0);filterMenu();$('content').querySelector('[data-filter="like"]').click();
 check(displayed.length===1&&displayed[0]===alt,'liked filter preserves linked version');
 tap('all');check(data.id===alt.id&&mode==='lyric','liked playback opens lyrics');
 changeMode('queue');tap('queueAuto');
 const continuation=messages.filter(m=>m.op==='continuation').at(-1);
 check(continuation?.ids.includes(alt.id)&&!continuation.ids.includes(main.id)&&continuation.ids.length===fresh.length,'auto continuation uses current registration once');
 home425();musicGo('radio');all('.stationInfo').find(b=>b.textContent.includes('즐겨찾기')).click();
 check(displayed.includes(alt)&&!displayed.includes(main),'favorite station keeps lyrics');
 home425();trackMenu(alt);cmd('노래 고정');
 check(pinnedItems().length===1&&pinnedItems()[0].t===alt&&pinnedRef(main,'song'),'prior registration pinned');
 q('.pinCovers .musicTile').click();check(data.id===alt.id&&data.queue[0]===alt.id&&!data.queue.includes(main.id),'pin playback keeps version and queue slot');
 home425();togglePin(main,'song');check(!pinnedItems().length,'same file unpins across registrations');
 hiddenSongs.add(main.id);togglePin(alt,'song');check(!prefs.pins.length,'hidden recording rejects pin');hiddenSongs.delete(main.id);
 trackMenu(alt);cmd('별점과 태그');$('content').querySelector('[aria-label="5점"]').click();$('content').querySelector('[aria-label="태그"]').value='Summer425';cmd('저장');
 labelPanel(main);[...$('content').querySelectorAll('button')].find(b=>b.textContent.includes('#Summer425')).click();
 check($('content').querySelector('[aria-label="태그"]').value==='Summer425','open linked labels without merging');closeSheet();
 musicGo('search');$('query').value='Summer425';$('query').oninput();await sleep(220);
 check(displayed.length===1&&displayed[0]===main&&!labels[main.id],'tag found without rewriting sibling');
 advancedPanel({tag:'Summer425',star:'5'});$('content').querySelector('.accent').click();
 check(displayed.length===1&&displayed[0]===main,'advanced criteria combine earlier rating and tag');
 home425();musicGo('search');all('.browseTile').find(b=>b.textContent==='#Summer425').click();
 all('button').find(b=>b.textContent.includes('이 분류의 모든 곡 보기')).click();
 tap('dest-library');renameTag('Summer425',['Summer425']);$('content').querySelector('input').value='Travel425';cmd('변경 확인');cmd('확인');closeSheet();tap('dest-search');
 check(inside?.name==='#Travel425'&&displayed.length===1,'renamed tag results retained');
 window.goBack();check(inside?.term==='Travel425','renamed tag parent retained');
 const list425={ids:[other.id],name:'Pinned 425',pinned:true};lists.push(list425);
 musicGo('library');q('.libraryRows button:nth-child(3)').click();tap('dest-home');musicGo('home');q('.pinCovers .musicTile').click();
 check(inside===list425&&musicDestination()==='home','home playlist retains origin');
 tap('dest-radio');tap('dest-library');check(tab===1&&!inside,'home playlist leaves album tab intact');
 tap('dest-home');window.goBack();check(musicDestination()==='home'&&!inside,'pinned playlist returns home');
 listMenu(list425);cmd('목록 열기');window.goBack();check(musicDestination()==='home'&&!inside,'list menu returns home');
 counts['last.'+alt.id]=210000;counts['last.'+main.id]=110000;counts['ms.'+alt.id]=1000;counts['ms.'+main.id]=2500;counts['count.'+alt.id]=2;counts['count.'+main.id]=1;
 window.receive('statistics',counts);window.receive('statistics',counts);
 check(latestStats['count.'+main.id]===3&&latestStats['last.'+main.id]===210000&&latestStats['ms.'+main.id]===3500,'aggregate once and retain latest');
 check(chartItems('count').length===1&&!smartGroups(collection,latestStats)[3][1].includes(main),'rank once and exclude from unplayed');
 const events=['2026-12-23 15:20 '+alt.id,'2026-12-23 15:20 '+main.id,'2026-11-28 10:21 '+alt.id];
 const summary=replayData(events,collection,'2026-12');
 check(summary.plays===2&&summary.songs.length===1&&summary.songs[0].n===2,'monthly replay preserves same-minute events');
 dayPanel();window.receive('dayLog',events);check($('content').querySelectorAll('.dayEntry').length===2,'day history includes previous registrations');closeSheet();
 openRecentPlays();window.receive('dayLog',events);check($('content').querySelectorAll('.dayEntry').length===3&&$('content').textContent.includes('3회 · 1곡'),'recent events separate from recording count');
 $('content').querySelectorAll('.dayEntry')[1].click();check(data.id===main.id&&data.queue.join()===main.id,'explicit history entry opens correct lyrics slot');
 home425();recentPlays=[];playingKey='';startTrack(main,[main]);startTrack(alt,[alt,other]);changeMode('queue');
 $('pastTracks').querySelector('.playRow').click();check(data.id===main.id&&data.queue.join()===[main.id,other.id].join(),'past track replaces current alias without duplicate');
 startTrack(alt,[alt,third],true);changeMode('queue');$('pastTracks').querySelector('.playRow').click();
 check(data.id===main.id&&data.queue.length===2&&data.linear.length===2&&!data.queue.includes(alt.id)&&!data.linear.includes(alt.id),'past track updates both shuffle orders');
 home425();check(validBackup(values(false)),'recording settings backup validation')
}
{
 const check=(v,name)=>ok(v,'426 '+name),sel=s=>$('content').querySelector(s),choose=text=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===text).click();
 const make=i=>({id:(1000+i).toString(16).padStart(32,'0'),title:'Title'+i,file:'file'+i+'.flac',artist:'Artist'+i,album:'Album'+i,duration:121000,lyrics:false});
 const first=make(0),main=make(1),alt={...main,id:make(2).id,sameAs:main.id,lyrics:true};
 const response={},requests=[],relay=window.Android.post;
 const events=['2026-12-20 11:19 '+main.id,'2026-11-21 14:30 '+first.id];
 window.Android.post=raw=>{const m=JSON.parse(raw);requests.push(m.op);
 if(m.op==='statistics'){window.receive('statistics',{...response});return}
 if(m.op==='replayLog'){window.receive('replayLog',events.slice());return}
 relay(raw)};
 const home=()=>{closeSheet();chooseView('library');musicGo('home')};
 const cat=(tracks=[main,alt,first])=>window.receive('catalog',{tracks,state:{...data}});
 Object.assign(data,{id:first.id,queue:[first.id,alt.id],ready:true,playing:false,shuffled:false,linear:[]});
 prefs.pins=[];prefs.pinSequence=[];likes.clear();lists.length=0;rules.length=0;librarySlots.clear();cat();home();
 favorite(alt);
 const features=()=>all('.features .musicTile');
 check(features().length===2&&features().filter(b=>b.textContent.includes(main.title)).length===1,'home includes file once');
 features().find(b=>b.textContent.includes(main.title)).click();
 check(id===alt.id&&mode==='lyric','home opens selected lyrics');
 home();trackMenu(alt);choose('스테이션 생성');
 check($('content').querySelectorAll('button.track').length===2,'station unique');
 choose('목록에 저장');choose('새 목록 만들기');sel('input').value='Saved426';choose('저장');
 check(lists.at(-1).ids.join()===[alt.id,first.id].join(),'new station playlist unique with linked registration');
 goTab(0);const filter=key=>{filterMenu();sel('[data-filter="'+key+'"]').click()};
 filter('linked');check(displayed.length===1&&displayed[0]===alt,'linked filter selects registration with lyrics');
 tap('all');check(id===alt.id&&mode==='lyric','linked filter opens lyrics');
 home();goTab(0);filter('absent');check(displayed.length===1&&displayed[0]===first,'absent excludes linked siblings');
 home();openFacet('linked','가사 있음');check(displayed.length===1&&displayed[0]===alt,'linked facet');
 home();advancedPanel({lyrics:'yes'});sel('.accent').click();check(displayed.length===1&&displayed[0]===alt,'advanced lyrics search');
 check(makeMixes(collection,{}).sing[0]===alt&&!gapsFor(main).includes('가사'),'sing mix and missing metadata agree');
 check(stationGroups(collection).stations.some(([n,items])=>n==='가사와 함께'&&items[0]===alt),'sing station');
 home();labelPanel(alt);sel('[aria-label="5점"]').click();sel('[aria-label="태그"]').value='Archive426, Keep';choose('저장');
 bulkActions([main,first]);choose('별점과 태그 일괄 변경');sel('[data-tag="archive426"]').click();sel('select').value='2';choose('변경 확인');choose('취소');closeSheet();
 check(labels[alt.id].rating===5&&labels[alt.id].tags.length===2,'cancel linked batch');
 bulkActions([main,first]);choose('별점과 태그 일괄 변경');sel('[data-tag="archive426"]').click();sel('select').value='2';choose('변경 확인');choose('확인');
 check(recordingLabels(main.id).tags.join()==='Keep'&&recordingLabels(main.id).rating===2&&labels[first.id].rating===2,'batch edits all visible registrations');
 check(!labels[main.id].tags.length&&link(alt)&&!link(main),'no unrelated label or lyrics copied');
 home();let prev={...alt,album:'OldAlbum426',artist:'OldArtist426',credit:'OldArtist426'};cat([main,prev,first]);home();
 events.unshift('2026-12-21 11:19 '+alt.id);openCurated('replay','2026-12');await sleep(250);
 check(!all('.musicTile').some(b=>/OldAlbum426|OldArtist426/.test(b.textContent))&&displayed[0]===prev,'replay displays live metadata and keeps historical song');
 for(const kind of ['album','artist']){
  all('.musicTile').find(b=>b.textContent.includes(main[kind])).click();
  check(inside?.detail===kind&&inside.ref===main.id,'replay opens '+kind);
  window.goBack();await sleep(200)
 }
 q('.ranking h2 button').click();tap('dest-library');hideSelection([main]);choose('확인');tap('dest-home');await sleep(240);
 check(inside?.feed==='replay'&&inside.name.includes('12월')&&displayed.length===0,'no other month borrowed');
 window.goBack();await sleep(220);check(inside.period==='2026-12'&&q('select').value==='2026-12'&&!displayed.length,'empty period preserved');
 hideSelection([main],false);await sleep(180);check(displayed.length===1&&inside.period==='2026-12','period restored after unhide');
 home();cat();home();startTrack(first,[first,alt]);home();musicGo('search');$('query').value=main.title;$('query').oninput();await sleep(260);
 const buttons=()=>all('.searchHit[data-id="'+main.id+'"] [data-enqueue]');
 const play=t=>{Object.assign(data,{id:t.id,playing:true,ready:true});window.receive('state',{...data})};
 check(buttons().length===2&&buttons().every(b=>!b.disabled),'initial search actions');
 play(alt);check(buttons().every(b=>b.disabled),'disable both search buttons on linked playback');
 $('query').oninput();await sleep(260);
 check(buttons().length===2&&buttons().every(b=>b.disabled&&b.closest('.searchHit').classList.contains('current')),'current search row remains highlighted after redraw');
 play(first);check(buttons().every(b=>!b.disabled),'enable after skipping');
 home();lists.length=0;lists.push({name:'First',ids:[first.id]},{name:'Second',ids:[main.id]});
 response['last.'+first.id]=500;response['last.'+main.id]=200;
 goTab(3);tap('musicQuick');choose('최근 재생된 항목');await sleep(240);
 const order=()=>all('.mixTile').map(b=>b.textContent).filter(n=>/^(First|Second)/.test(n));
 check(order()[0].startsWith('First'),'initial playlist order');
 response['last.'+main.id]=800;play(alt);await sleep(240);check(order()[0].startsWith('Second'),'recent playlist reacts to mini player');
 const before=requests.length;play(alt);check(requests.slice(before).every(op=>op!=='statistics'),'unchanged playback does not request statistics');
 response['count.'+first.id]=3;response['count.'+main.id]=1;home();musicGo('search');openBrowsePage('chart','차트');await sleep(220);
 check(q('.smallTrack').textContent.includes(first.title),'initial chart');
 response['count.'+main.id]=4;window.receive('state',{...data,statsRevision:999});await sleep(240);
 check(q('.smallTrack').textContent.includes(main.title),'chart reacts to service statistics revision');
 home();play(first);togglePin(main,'album');togglePin(main,'artist');togglePin(main,'song');
 prefs.pinSequence=['artist:'+main.id,'song:'+main.id,'album:'+main.id];
 window.receive('removed',{id:main.id,token:'qa426'});const survivor={...alt,sameAs:undefined};cat([survivor,first]);home();
 check(pinnedItems().length===3&&prefs.pins.every(p=>p.ref===survivor.id),'all three pins survive primary removal');
 check(prefs.pinSequence.join()===['artist','song','album'].map(k=>k+':'+alt.id).join(),'pin order references surviving registration');
 check(!labels[main.id]&&labels[alt.id].tags.join()==='Keep'&&link(survivor),'deleted registration cleanup preserves survivor');
 window.receive('removed',{id:alt.id,token:'qa426end'});cat([first]);home();check(!pinnedItems().length&&!prefs.pinSequence.length,'final deletion removes obsolete pins');
 check(validBackup(values(false)),'backup after edits and removals')
}
 log('DONE');
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
}
})();

