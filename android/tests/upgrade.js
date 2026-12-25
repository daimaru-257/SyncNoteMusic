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
   saveDraft('tap.'+k,{raw:'[00:01]First<00:03>\n[00:03]\n[00:10]Second<00:12>\n[00:12]',count:4,stamps:[1300,3300,10300]});
   saveDraft('line.'+k+'.0',{original:'A',text:'Unfinished A',start:1000,shift:120,stamp:'00:01.12'});
   saveDraft('words.'+k+'.0',{original:'A',start:1120,limit:5120,stamps:[1320]});
   ok(validBackup(values()),'previous APK validates backup');
   location.href='/new/index.html';return;
  }
  if(location.hash==='#linked'){
   const snapshot=values();clearDrafts(k);replaceValues(snapshot);
   const archives=draftList().filter(s=>s.startsWith('draft.'+k+'.'));
   ok(archives.length===2&&validBackup(values()),'both archived raw sessions survive restart and backup restore');
   ok(archives.map(readDraft).includes(raw+' draft')&&archives.map(readDraft).includes('Second work'),'old APK and new APK raw drafts remain distinct');
   ok(readDraft('tap.'+k+'.1').stamps[0]===1400&&readDraft('tap.'+k).stamps[0]===1300,'parallel tap sessions survive repeated linking');
   continueDraft(archives[0]);
   ok($('content').querySelector('textarea').value===readDraft(archives[0]),'reopen selected archive after reload');
   log('done');return
  }
  if(location.hash==='#restart'){
   const lines=rowDraftIndex('line').records;
   ok(lines.size===2&&lines.get(0).d.text==='New correction'&&lines.get(1).d.text==='Unfinished A','new and legacy drafts after restart');
   const snapshot=values();clearDrafts(k);replaceValues(snapshot);
   ok(validBackup(values())&&rowDraftIndex('line').records.size===2&&rowDraftIndex('words').records.get(1).stamps[0]===1320,'backup restore retains all draft types');
   const oldLine='line.'+k+'.0';continueDraft(oldLine);
   ok($('content').querySelector('textarea').value==='Unfinished A','legacy record opens at moved line');
   [...$('content').querySelectorAll('button')].find(b=>b.textContent==='이 줄에 적용').click();
   ok(doc.rows[1].text==='Unfinished A'&&readDraft(lineKey(0)).text==='New correction'&&!readDraft(oldLine),'apply old draft only consumes that record');
   closeSheet();
   for(const [i,at] of [1300,1400].entries()){
    saveDraft('tap.'+k+(i?'.1':''),{raw:'Example '+i,stamps:[at],count:1});
    if(i)saveDraft('draft.'+k,'Second work');
    window.receive('lyrics',{id:k,replace:true,text:'[00:01]Replacement '+i});
    ok(!readDraft('draft.'+k)&&doc.raw.endsWith('Replacement '+i),'linked file becomes active '+i);
   }
   history.replaceState(null,'',location.pathname+'#linked');location.reload();return
  }
  ok(prefs.dark&&prefs.sort===3&&likes.has(k),'settings and likes');
  ok(lookup(k)&&lists[0].ids[0]===k&&labels[k].rating===4,'catalog ID, playlist and tags');
  ok(compensation()===130&&doc.raw===raw&&delta===120,'route profile and lyric offset');
  ok(readDraft('draft.'+k)===raw+' draft'&&validBackup(values()),'draft and backup schema');
  const legacy='tap.'+k;
  continueDraft(legacy);
  ok($('content').textContent.includes('2 / 2')&&readDraft(legacy).count===4,'previous tap draft resumes without changing the stored source');
  [...$('content').querySelectorAll('button')].find(b=>b.textContent==='모두 찍고 편집본에 적용').click();
  ok(doc.rows[0].start===1300&&doc.rows[2].start===10300&&!readDraft(legacy)&&readDraft('draft.'+k)===raw+' draft','legacy gap migration retains both sung timestamps');
  restoreEdit();closeSheet();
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
  ok(setEdit('[00:00.20]Intro\n'+raw,120),'insert before both old drafts');
  ok(lineKey(1)==='line.'+k+'.0'&&rowDraftIndex('words').records.get(1).stamps[0]===1320,'legacy row IDs remapped without destructive migration');
  editLine(0);const field=$('content').querySelector('textarea');field.value='New correction';field.oninput();closeSheet();
  ok(lineKey(0)!==lineKey(1)&&validBackup(values()),'new draft uses a different persistent ID');
  history.replaceState(null,'',location.pathname+'#restart');location.reload();
 }
})();
