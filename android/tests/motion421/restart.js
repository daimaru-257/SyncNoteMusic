async function test(){
 try{
 const phase=localStorage.restart421||'prepare';
 const repo=Array.from({length:36},(_,i)=>({id:(i+10).toString(16).padStart(32,'0'),file:'t'+i+'.flac',album:'ALB'+i,title:'S'+i,artist:'A'+i,duration:121000,lyrics:false}));
 Object.assign(data,{id:repo[0].id,queue:repo.map(t=>t.id)});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',returnHere:true});
 window.receive('catalog',{tracks:repo,state:{...data}});await sleep(430);
 if(phase==='prepare'){
  musicGo('home');openDetail(repo[3],'album');savePlace();
  localStorage.restart421='home';log('READY home');
 }else if(phase==='home'){
  ok(inside?.ref===repo[3].id&&musicDestination()==='home','cold launch home album');
  window.goBack();ok(tab===5&&!inside,'cold launch home return');
  visitMusic('search');$('query').value='S9';$('query').oninput();await sleep(240);
  openDetail(repo[9],'album');savePlace();localStorage.restart421='search';log('READY search');
 }else{
  ok(inside?.ref===repo[9].id&&musicDestination()==='search','cold launch search album');
  window.goBack();ok($('query').value==='S9'&&musicDestination()==='search'&&displayed.some(t=>t.id===repo[9].id),'cold launch search results');
  localStorage.removeItem('restart421');log('DONE');
 }
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
}
})();
