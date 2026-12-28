;(async function settingsProbe(){
 if(Android.trial()!=='setup')return;
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),log=m=>Android.report('SET '+m);
 const check=(v,key)=>{if(!v)throw Error(key+' '+sheetType+' '+settingsPath.length);log('PASS '+key)};
 const until=async test=>{for(let n=0;n<180;n++){if(test())return;await wait(90)}throw Error('timeout')};
 try{
 await until(()=>backupReady&&loaded&&song);
 Android.orient420(false);await wait(900);Android.import420();
 const files=()=>tracks.filter(t=>!isDemo(t)&&t.duration>0);
 await until(()=>files().length===2);await wait(500);
 Object.assign(prefs,{editorLayout:false,split:false,appearance:'light',theme:'coral',lyricWeight:800,fontsize:24,lyricAlign:'auto',readColumn:true,layerView:{mask:7,lead:0}});
 const t=files()[0];setEntry(lyricStyles,'lyricStyles',t.id,null);applyPrefs();closeSheet();chooseView('player');changeMode('lyric');
 send('select',{id:t.id,queue:[t.id]});
 await until(()=>id===t.id&&loaded&&doc.rows.length>12&&Android.ready420());
 await wait(760);if(playing)send('pause');await wait(340);
 check(!isDemo(song)&&doc.rows.length>12,'FLAC LRC '+doc.rows.length);
 const box=$('content'),q=k=>box.querySelector('[data-setting="'+k+'"]'),tap=k=>{if(!q(k))throw Error('missing '+k);q(k).click()};
 const on=b=>b.getAttribute('aria-checked')==='true';
 const hit=name=>{let b=[...box.querySelectorAll('button')].find(x=>x.textContent.trim()===name);if(!b)throw Error(name);b.click()};
 const fits=()=>box.clientWidth>=200&&box.scrollWidth<=box.clientWidth+1;
 settings();await wait(380);
 check(fits()&&[...box.querySelectorAll('h3')].map(n=>n.textContent).join('|')==='보관함|오디오와 재생|가사|화면과 조작|저장 공간과 백업|앱 정보와 진단','six groups');
 for(const key of ['unplug','screen','level','moreContrast']){
   const b=q(key),prev=on(b);b.click();await wait(50);
   const saved=key==='level'?pref('audioPrefs',{}).level:pref('prefs',{})[key==='unplug'?'pauseUnplug':key];
   check(on(b)!==prev&&saved===!prev,key);b.click();check(on(b)===prev,key+' restore')
 }
 for(const [key,next] of [['theme','appearance-dark'],['fade','choice-6']]){
   box.scrollTop=q(key).offsetTop-150;const y=box.scrollTop;
   tap(key);await wait(280);
   const old=box.querySelector('[aria-checked=true]');tap(next);await wait(120);
   check(on(q(next))&&(key==='theme'?document.body.classList.contains('dark'):soundSettings.fade===6),key+' choice');
   old.click();await wait(100);window.goBack();await wait(300);
   check(sheetType==='settingsPage'&&Math.abs(box.scrollTop-y)<2&&document.activeElement===q(key),key+' back')
 }
 box.scrollTop=q('lyrics').offsetTop-160;const top=box.scrollTop;
 tap('lyrics');await wait(300);
 const sample=()=>box.querySelector('.sampleLine');
 const row=()=> $('lines').children[currentRow()];
 check(sample().textContent===row().textContent&&sample().textContent.length>0,'live LRC text');
 tap('fontsize-32');tap('lyricWeight-500');tap('lyricAlign-right');await wait(260);
 const styles=el=>{let c=getComputedStyle(el);return [c.fontSize,c.fontWeight,c.textAlign].join('/')};
 log('styles '+styles(sample())+' '+styles(row()));
 check(styles(sample())===styles(row())&&styles(row()).endsWith('500/right'),'preview matches playback');
 check(validCustom(prefs)&&!validCustom({...prefs,lyricWeight:999})&&!validCustom({...prefs,lyricAlign:'bad'}),'backup validation');
 const orig=doc.raw;
 const n=doc.rows.findIndex((r,i)=>i>1&&r.start>1500&&doc.rows[i+1]&&doc.rows[i+1].start-r.start>1600);
 if(n===-1)throw Error('cue');
 seek(playbackTime(doc.rows[n].start+doc.adjust+delta-970));await wait(460);
 send('play',{id});await until(()=>playing&&active===n);await wait(135);
 check(sample().textContent===row().textContent&&sample().textContent.length>0&&styles(sample())===styles(row()),'playing cue sync');
 send('pause');await until(()=>!playing);
 loadLyrics('[00:00.00]Morning light || 모닝 라이트 || 아침 햇살',0);await wait(220);
 tap('layers');await wait(290);
 const groupAt=i=>box.querySelectorAll('.layerChoices .group')[i];
 groupAt(1).children[2].click();await wait(150);
 check(sample().firstChild.textContent==='아침 햇살'&&row().firstChild.textContent==='아침 햇살'&&sample().querySelectorAll('small').length===2,'translation lead');
 groupAt(0).children[1].click();await wait(140);
 check(!sample().querySelector('[data-layer="1"]')&&row().textContent===sample().textContent,'reading disabled');
 groupAt(0).children[1].click();groupAt(1).children[0].click();
 loadLyrics(orig,0);await wait(190);
 check(sample().textContent===row().textContent&&doc.rows.length>12,'original restored');
 check(sheetType==='layerPanel'&&sample()&&fits(),'layers');
 window.goBack();await wait(280);check(sheetType==='lyricsPrefs'&&document.activeElement===q('layers'),'layers hardware back');
 tap('songStyle');await wait(280);hit('36');hit('왼쪽');
 check(sample().style.textAlign==='left'&&sample().style.getPropertyValue('--font')==='36px'&&!lyricStyles[id],'draft');
 $('close').click();await wait(240);check(sheetType==='lyricsPrefs'&&!lyricStyles[id],'cancel draft');
 tap('songStyle');hit('36');hit('왼쪽');hit('이 곡에 저장');await wait(230);
 check(sheetType==='lyricsPrefs'&&lyricStyles[id].size===36&&$('lines').dataset.align==='left','save and return');
 tap('songStyle');hit('기본값');hit('이 곡에 저장');
 check(!lyricStyles[id]&&$('lines').dataset.align==='right','inherit');
 tap('fontsize-24');tap('lyricWeight-800');tap('lyricAlign-auto');$('close').click();await wait(290);
 check(sheetType==='settingsPage'&&Math.abs(box.scrollTop-top)<2,'parent scroll');
 tap('records');tap('history');await wait(270);window.goBack();check(q('charts')&&q('history'),'history parent');$('close').click();
 tap('library');hit('재생목록 가져오기 · 내보내기');await wait(260);$('close').click();
 check($('sheetTitle').textContent==='보관함 관리','playlist parent');window.goBack();
 tap('backup');offerRestore({values:values(),songs:2,label:'QA'});
 hit('선택 항목 복구');check(sheetType==='restoreConfirm','confirmation');
 window.goBack();check(sheetType==='restore'&&settingsPath.length===3,'restore cancel');
 window.goBack();check(sheetType==='backup','backup parent');
 window.goBack();check(settingsPath.length===1,'backup root');
 tap('health');window.goBack();await wait(550);check(sheetType==='settingsPage','late callback');
 for(const key of ['sound','library','organize','route','motion','effects','tabs','categories','pins','drafts','audit','backup','storage','health','updates']){
   tap(key);await wait(['health','storage'].includes(key)?620:305);
   check(sheetType!=='settingsPage'&&$('shade').classList.contains('settingView')&&box.children.length>0&&fits()&&!box.textContent.includes('확인 중…'),key+' opens '+sheetType);
   window.goBack();await wait(125);check(sheetType==='settingsPage'&&settingsPath.length===1,key+' back')
 }
 window.goBack();check($('shade').hidden&&!$('shade').classList.contains('settingView')&&!previewUpdate,'dismiss');
 layerPanel();window.goBack();check($('shade').hidden&&!previewUpdate,'standalone');
 settings();tap('layout');await wait(420);check(!musicLayout()&&$('shade').hidden,'editor');settings();tap('layout');await wait(420);check(musicLayout()&&$('shade').hidden,'music');settings();tap('lyrics');Android.orient420(true);await wait(1400);
 check(innerWidth>innerHeight&&fits()&&sample(),'landscape');
 Android.orient420(false);await wait(1250);check(innerWidth<innerHeight&&fits()&&sample(),'portrait');
 window.goBack();box.scrollTop=0;log('DONE');
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
})();
