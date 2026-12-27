async function test(){
 try{
 const phase=localStorage.restart422||'prepare';
 const repo=Array.from({length:36},(_,i)=>({id:(i+10).toString(16).padStart(32,'0'),file:'t'+i+'.flac',album:'ALB'+i,title:'S'+i,artist:'A'+i,duration:121000,lyrics:false}));
 Object.assign(data,{id:repo[0].id,queue:repo.map(t=>t.id)});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',returnHere:true});
 window.receive('catalog',{tracks:repo,state:{...data}});await sleep(430);
 if(phase==='prepare'){
  musicGo('home');openDetail(repo[3],'album');savePlace();
  localStorage.restart422='home';log('READY home');
 }else if(phase==='home'){
  ok(inside?.ref===repo[3].id&&musicDestination()==='home','cold launch home album');
  window.goBack();ok(tab===5&&!inside,'cold launch home return');
  visitMusic('search');$('query').value='S9';$('query').oninput();await sleep(240);
  openDetail(repo[9],'album');savePlace();localStorage.restart422='search';log('READY search');
 }else if(phase==='search'){
  ok(inside?.ref===repo[9].id&&musicDestination()==='search','cold launch search album');
  window.goBack();ok($('query').value==='S9'&&musicDestination()==='search'&&displayed.some(t=>t.id===repo[9].id),'cold launch search results');
  musicGo('library');document.querySelector('.libraryRows button:nth-child(3)').click();
  $('localQuery').value='ALB9';$('localQuery').oninput();await sleep(220);
  document.querySelector('#shelf .albumTile').click();savePlace();
  localStorage.restart422='filter';log('READY filter');
 }else if(phase==='filter'){
  ok(inside?.detail==='album'&&inside.ref===repo[9].id,'cold launch filtered album');
  window.goBack();ok(tab===1&&$('localQuery').value==='ALB9'&&displayed.length===1,'cold launch album filter');
  musicGo('search');openBrowsePage('chart','차트');openDetail(repo[6],'artist');savePlace();
  localStorage.restart422='chart';log('READY chart');
 }else{
  ok(inside?.detail==='artist'&&musicDestination()==='search','cold launch chart artist');
  window.goBack();ok(inside?.discovery==='chart'&&musicDestination()==='search','cold launch chart parent');
  localStorage.removeItem('restart422');log('DONE');
 }
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
}
})();
