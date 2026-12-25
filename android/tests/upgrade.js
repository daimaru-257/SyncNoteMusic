(()=>{
 const log=s=>chrome.webview.postMessage(s);
 window.onerror=(s,url,n)=>log('FAIL '+s+' '+n);
 const ok=(b,msg)=>{if(!b)throw Error(msg);log('PASS '+msg)};
 const k='1'.repeat(32),key='2'.repeat(32),raw='[00:01.00]A\n[00:05.00]B';
 const track={id:k,title:'Sample',artist:'Test',album:'Archive',file:'sample.wav',duration:300000,lyrics:true};
 const snapshot={id:k,at:1250,duration:300000,playing:false,ready:true,queue:[k],repeat:0,speed:1,a:-1,b:-1,timer:0,route:key};
 window.Android={post:msg=>{
  const m=JSON.parse(msg);
  if(m.op==='read')window.receive('lyrics',{id:m.id,text:raw});
  if(m.op==='ready')setTimeout(run,10);
 }};
 function run(){
  window.receive('catalog',{tracks:[track],state:snapshot});
  if(location.pathname.startsWith('/old/')){
   prefs.sort=3;prefs.dark=true;applyPrefs();favorite(track);
   store('lists',[{name:'Legacy',ids:[k]}]);store('routes',{[key]:130});
   store('labels',{[k]:{rating:4,tags:['old']}});
   ok(setEdit(raw,120),'previous APK writes lyric edit');
   saveDraft('draft.'+k,raw+' draft');
   ok(validBackup(values()),'previous APK validates backup');
   location.href='/new/index.html';return;
  }
  ok(prefs.dark&&prefs.sort===3&&likes.has(k),'settings and likes');
  ok(lookup(k)&&lists[0].ids[0]===k&&labels[k].rating===4,'catalog ID, playlist and tags');
  ok(compensation()===130&&doc.raw===raw&&delta===120,'route profile and lyric offset');
  ok(readDraft('draft.'+k)===raw+' draft'&&validBackup(values()),'draft and backup schema');
  const n=28800;
  for(let i=0;i<n;i++){
   const at=i*1000%300000;
   state({...snapshot,at,playing:true,queue:undefined});
   if(time!==at||id!==k)throw Error('timeline');
  }
  ok(time===299000,'eight-hour virtual UI timeline at one-second steps');
  window.receive('environment',{visible:false,saver:true});
  ok($('backdrop').dataset.moving==='false','background motion suspended');
  window.receive('environment',{visible:true,saver:false});
  state({...snapshot,at:5100});
  ok(active===0&&time===5100,'resume with route and edit offsets');
  log('done');
 }
})();
