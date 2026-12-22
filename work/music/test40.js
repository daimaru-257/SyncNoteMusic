async function testLaunch40(){
 const t=localSongs[0],muted=audio.muted;audio.muted=true;
 await import40({action40:'play',ids40:[t.id]});await wait(120);
 check(live(t)&&!audio.paused,'Explorer play opens the requested song');
 audio.pause();
 const queued={...t,id:'queue-test-40'};localSongs.push(queued);
 await import40({action40:'queue',ids40:[queued.id]});
 check(deck.at(-1).id===queued.id&&live(t)&&audio.paused,'Explorer queue preserves current song and pause state');
 localSongs.pop();changeQueue([t],t);
 await import40({action40:'audit',ids40:[t.id]});
 check($('vault35').open&&range35.length===1&&!issues35.length,'Explorer lyric audit for selected track');
 $('vault35').close();audio.muted=muted;
}
async function testSystem40(){
 const original={...preferences40},before=packages40;
 const chk=await auditFile40(new File(['[00:01.00]a\n[00:01.00]b'],'lyrics.lrc'));
 check(chk.data.rows.length===2&&chk.issues.length>0,'Standalone LRC duplicate detection');
 await standalone40({name:'verse.lrc',data:btoa('[00:01.00]first\n[00:03.00]next')});
 check($('sheetBody').textContent.includes('first')&&$('sheetBody').textContent.includes('next'),'Open independent lyrics from shell');$('sheet').close();
 let released=false,live40=true;
 const fn=createLoader40(async()=>1,async()=>{live40=false;return {el:1,src:2}},()=>released=true);
 check(await fn({},()=>live40)===null&&released,'Release stale player request');
 await system40();
 check($('system40').open&&$('system40').scrollWidth<=$('system40').clientWidth+1,'System dialog fits');
 await snapshot('system40');
 const pick=lang=>{$('language40').value=lang;$('language40').dispatchEvent(new Event('change'))};
 pick('en');check($('title40').textContent==='System settings'&&$('settings').textContent.trim()==='Settings'&&document.documentElement.lang==='en','English library and system');
 await snapshot('english40');$('system40').close();showPage('albums');await snapshot('library40');await system40();pick('ja');
 check($('title40').textContent==='システム設定'&&$('settings').textContent.trim()==='設定','Japanese switch');
 await snapshot('japanese40');
 $('contrast40').click();$('motion40').click();
 check(document.body.classList.contains('contrast40')&&document.body.classList.contains('motion40'),'Contrast and reduced motion');
 await snapshot('contrast40');await snapshot('tinySystem40');
 check($('system40').scrollWidth<=$('system40').clientWidth+1,'Compact system dialog');
 await snapshot('normal');Object.assign(preferences40,original);storePref('system40',preferences40);refresh40();fill();updatePlay();
 panel40(1);await snapshot('windows40');
 panel40(2);packages40=[];$('sample40').click();installPackage40();
 check(commands40().length===3&&commands32().some(v=>v[0]==='Night shift · Lyrics'),'Package actions integrated with quick find');
 await snapshot('extensions40');
 const parsed=JSON.parse($('code40').value);
 let rejected=0;
 for(const evil of [{type:'action',name:'bad',action:'shell'},{type:'theme',name:'bad',bg:'#123456',accent:'url(x)'},{type:'action',name:'bad',action:'focus',code:'alert()'}]){
  try{parsePackage40(JSON.stringify({...parsed,items:[evil]}))}catch{rejected++}
 }
 check(rejected===3,'Reject unsafe package definitions');
 $('packages40').querySelector('button').click();check(!commands40().length,'Disable package');
 savePackages40(before);
 panel40(3);
 await native28('clear40');await native28('event40',{name:'render'});await native28('event40',{name:'private-file-name'});
 const report=await native28('report40');
 check(JSON.parse(report).errors.render===1&&!report.includes('private-file-name')&&!report.includes('\\'),'Privacy allowlist for diagnostics');
 renderReport40(report);await snapshot('diagnostics40');
 check(!Object.keys(JSON.parse(await native28('clear40')).errors).length,'Remove diagnostic history');
 $('system40').close();switchTo('library');showPage('songs');
 $('search').focus();$('search').dispatchEvent(new KeyboardEvent('keydown',{key:'F6',bubbles:true,cancelable:true}));
 check(document.activeElement!==$('search')&&document.activeElement!==document.body&&$('announce40').getAttribute('aria-live')==='polite','F6 and screen reader live region');
 document.activeElement.blur();showPage('albums');render(true);
}
