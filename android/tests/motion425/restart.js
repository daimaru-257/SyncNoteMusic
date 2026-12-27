async function test(){
 try{
 const phase=localStorage.restart425||'prepare';
 const repo=Array.from({length:36},(_,i)=>({id:(i+10).toString(16).padStart(32,'0'),file:'t'+i+'.flac',album:'ALB'+i,title:'S'+i,artist:'A'+i,duration:121000,lyrics:false}));
 repo.forEach((t,i)=>t.genre=i<3?'QA Genre':'Other');
 const relay=window.Android.post;
 window.Android.post=raw=>{if(JSON.parse(raw).op==='replayLog'){setTimeout(()=>window.receive('replayLog',['2026-12-23 15:20 '+repo[1].id,'2026-12-23 15:21 '+repo[2].id,'2026-11-02 12:45 '+repo[3].id]),90);return}if(JSON.parse(raw).op==='statistics'){setTimeout(()=>window.receive('statistics',Object.fromEntries(repo.flatMap((t,i)=>[['count.'+t.id,50-i],['last.'+t.id,1730000000000-i*10000]]))),75);return}relay(raw)};
 Object.assign(data,{id:repo[0].id,queue:repo.map(t=>t.id)});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',returnHere:true});
 window.receive('catalog',{tracks:repo,state:{...data}});await sleep(430);
 const pick=t=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.trim()===t).click()
 if(phase==='prepare'){
  musicGo('home');openDetail(repo[3],'album');savePlace();
  localStorage.restart425='home';log('READY home');
 }else if(phase==='home'){
  ok(inside?.ref===repo[3].id&&musicDestination()==='home','cold launch home album');
  window.goBack();ok(tab===5&&!inside,'cold launch home return');
  visitMusic('search');$('query').value='S9';$('query').oninput();await sleep(240);
  openDetail(repo[9],'album');savePlace();localStorage.restart425='search';log('READY search');
 }else if(phase==='search'){
  ok(inside?.ref===repo[9].id&&musicDestination()==='search','cold launch search album');
  window.goBack();ok($('query').value==='S9'&&musicDestination()==='search'&&displayed.some(t=>t.id===repo[9].id),'cold launch search results');
  musicGo('library');document.querySelector('.libraryRows button:nth-child(3)').click();
  $('localQuery').value='ALB9';$('localQuery').oninput();await sleep(220);
  document.querySelector('#shelf .albumTile').click();savePlace();
  localStorage.restart425='filter';log('READY filter');
 }else if(phase==='filter'){
  ok(inside?.detail==='album'&&inside.ref===repo[9].id,'cold launch filtered album');
  window.goBack();ok(tab===1&&$('localQuery').value==='ALB9'&&displayed.length===1,'cold launch album filter');
  musicGo('search');openBrowsePage('chart','차트');openDetail(repo[6],'artist');savePlace();
  localStorage.restart425='chart';log('READY chart');
 }else if(phase==='chart'){
  ok(inside?.detail==='artist'&&musicDestination()==='search','cold launch chart artist');
  window.goBack();ok(inside?.discovery==='chart'&&musicDestination()==='search','cold launch chart parent');
  await sleep(230);$('shelf').querySelector('.ranking h2 button').click();savePlace();
  localStorage.restart425='ranking';log('READY ranking');
 }else if(phase==='ranking'){
  ok(inside?.feed==='count'&&displayed.length===36&&musicDestination()==='search','cold launch all ranked tracks');
  window.goBack();ok(inside?.discovery==='chart','cold launch chart return');
  musicGo('search');openBrowsePage('genre','QA Genre','QA Genre');
  [...$('shelf').querySelectorAll('button')].find(b=>b.textContent.includes('이 분류의 모든 곡 보기')).click();
  savePlace();localStorage.restart425='genre';log('READY genre');
 }else if(phase==='genre'){
  ok(inside?.feed==='all'&&displayed.length===3&&musicDestination()==='search','cold launch all genre tracks');
  window.goBack();ok(inside?.discovery==='genre'&&inside.term==='QA Genre','cold launch genre return');
  musicGo('fresh');$('shelf').querySelector('.songMatrix h2 button').click();
  savePlace();localStorage.restart425='fresh';log('READY fresh');
 }else if(phase==='fresh'){
  ok(inside?.feed==='newest'&&displayed[0].id===repo[35].id&&musicDestination()==='fresh','cold launch latest songs');
  window.goBack();ok(inside?.hub==='fresh','cold launch fresh parent');
  musicGo('radio');await sleep(320);$('shelf').querySelector('.songMatrix h2 button').click();
  savePlace();localStorage.restart425='radio';log('READY radio');
 }else if(phase==='radio'){
  ok(inside?.feed==='station'&&displayed.length===36&&musicDestination()==='radio','cold launch radio replay');
  window.goBack();ok(inside?.hub==='radio','cold launch radio parent');
  advancedPanel({artist:'A12'});$('content').querySelector('button.accent').click();
  savePlace();localStorage.restart425='advanced';log('READY advanced');
 }else if(phase==='advanced'){
  ok(inside?.advanced?.artist==='A12'&&displayed.length===1&&displayed[0].id===repo[12].id,'cold launch advanced filter');
  window.goBack();ok(inside?.hub==='radio','cold launch advanced parent');
  musicGo('library');$('shelf').querySelector('.libraryRows button:nth-child(3)').click();favorite(repo[1]);$('musicQuick').click();pick('즐겨찾는 노래가 있는 앨범');savePlace();localStorage.restart425='albumView';log('READY albumView');
 }else if(phase==='albumView'){
  ok(tab===1&&albumFavoriteOnly&&displayed.length===1,'cold launch album favorite filter');ok(likedRecording(repo[1].id),'cold launch favorite');
  const r={name:'Smart425',rating:0,query:'',all:false,tags:[]};rules.push(r);store('rules',rules);
  goTab(3);for(const label of ['스마트 목록','목록','제목순']){$('musicQuick').click();pick(label)}
  savePlace();localStorage.restart425='listView';log('READY listView');
 }else if(phase==='listView'){
  ok(tab===3&&listScope==='smart'&&listOrder==='name'&&listDisplay==='lines','cold launch playlist settings');ok($('shelf').textContent.includes('Smart425'),'cold launch smart playlist');
  musicGo('home');openCurated('replay','2026-12');await sleep(360);$('shelf').querySelector('.ranking h2 button').click();savePlace();localStorage.restart425='period';log('READY period');
 }else{
  ok(inside?.feed==='replay'&&displayed.length===2&&musicDestination()==='home','cold launch monthly ranking');window.goBack();ok(inside?.curated==='replay'&&inside.period==='2026-12','cold launch month parent');
  localStorage.removeItem('restart425');log('DONE');
 }
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
}
})();

