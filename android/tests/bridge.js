// Desktop regression harness for the Android HTML/CSS layer. No Android framework functions are called here.
(()=>{
const log=s=>chrome.webview.postMessage(s);
window.addEventListener('error',e=>log('FAIL '+e.message+' '+e.lineno));
window.addEventListener('unhandledrejection',e=>log('FAIL '+e.reason));
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),snap=name=>new Promise(r=>{window.nextScreen=r;log('snap '+name)});
const ok=(v,name)=>{if(!v)throw Error(name);log('PASS '+name)};
const tracks=['여름의 끝','잔향','파동','숲의 기억','새벽 두 시','일요일'].map((title,i)=>({id:'d'+i,title,artist:['서하','윤슬','도윤','온유림','한결','하루'][i],album:title,duration:82000,demo:i,lyrics:true}));
const data={id:'d0',at:18450,duration:82000,playing:false,ready:true,queue:tracks.map(t=>t.id),repeat:0,speed:1,a:-1,b:-1,timer:0};
const text=['<00:01.00>하루가 <00:02.00>저무는 <00:03.00>창가에','붉은 노을이 내려앉아','저 멀리 해가 기울면','바람이 잠시 머물고','<00:17.00>우리의 <00:18.00>여름이 <00:19.00>저물어','붉게 물든 바다 위로','너의 이름을 적어 봐','하나둘 길을 비추네'];
const source=Array.from({length:20},(_,i)=>'['+String(Math.floor((i*4+1)/60)).padStart(2,'0')+':'+String((i*4+1)%60).padStart(2,'0')+'.00'+']'+text[i%8]).join('\n');
let saved='';
window.Android={post:raw=>{
 const v=JSON.parse(raw);
 if(v.op==='ready'){setTimeout(test,80);return}
 if(v.op==='stamp'){window.receive('stamp',{token:v.token,id:v.id,at:data.at});return}
 if(['screen','backup'].includes(v.op))return;
 if(v.op==='read'){window.receive('lyrics',{id:v.id,text:source});return}
 if(v.op==='save'){saved=v.text;return}
 if(v.op==='play'||v.op==='open')data.playing=true;
 if(v.op==='open'||v.op==='select')data.id=v.id;
 if(v.op==='pause')data.playing=false;
 if(v.op==='seek')data.at=v.value;
 if(v.op==='repeat')data.repeat=v.value;
 if(v.op==='speed')data.speed=v.value;
 if(v.op==='loop'){data.a=v.a;data.b=v.b}
 if(v.queue){data.queue=[...v.queue];data.shuffled=!!v.shuffled;data.linear=v.linear||[]}
 window.receive('state',{...data});
}};
async function test(){
 try{
 const $=id=>document.getElementById(id),press=id=>$(id).click();
 window.receive('catalog',{tracks,state:{...data}});
 ok($('shelf').querySelectorAll('.row').length===6,'six demo rows');
 ok($('miniLine').textContent==='우리의 여름이 저물어','timed current line');
 await snap('library');
 $('tabs').children[1].click();ok($('shelf').querySelectorAll('button').length===6,'album grouping');await snap('albums');
 $('tabs').children[0].click();press('find');$('query').value='파동';$('query').oninput();ok($('shelf').querySelectorAll('.row').length===1,'query');press('clear');
 press('miniOpen');press('play');ok(data.playing,'play command');await snap('player');
 press('lyricMode');await sleep(120);ok($('lines').querySelectorAll('button.active .sung').length===2,'per word timing');await snap('lyrics');
 press('edit');await snap('studio');ok($('editRows').children.length===20,'lyric timestamps');
 nudge(100);exportFile();ok(saved.includes('[00:17.10]<00:17.10>우리의 <00:18.10>여름이'),'adjust words and lines by +100 ms');
 openEditor();restoreEdit();exportFile();ok(saved.includes('[00:17.00]'),'undo and export');
 press('heart');ok($('heart').classList.contains('on'),'like');
 press('shuffle');ok(data.queue.length===6&&data.queue[0]==='d0','shuffle preserves current');press('repeat');ok(data.repeat===1,'repeat all');
 press('queue');ok($('content').querySelectorAll('.row').length===6,'queue visible');await snap('queue');press('close');
 press('coverMode');await snap('compact');ok($('transport').getBoundingClientRect().bottom<=innerHeight+1,'compact playback controls');
 await snap('landscape');ok($('play').getBoundingClientRect().bottom<=innerHeight,'landscape controls');
 await snap('normal');window.receive('lyrics',{id:'d0',text:'1\n00:00:01,000 --> 00:00:02,000\nhello',replace:true});
 ok(doc.rows[0].end===2000,'timed subtitles');
 window.receive('lyrics',{id:'d1',text:'[00:01.00]other'});ok(doc.rows[0].text==='hello','stale lyric response ignored');
 loadLyrics(source,0);press('play');
 press('back');press('add');await snap('add');press('close');
 ok(parseLyrics('[00:01.00][00:03.00]one').rows.length===2,'multiple timestamps');
 ok(diagnose(parseLyrics('[00:01.00]a\n[00:01.00]b'),0,82000).messages.length>0,'duplicates');
 press('miniOpen');openEditor();editLine(0);
 $('content').querySelector('input').value='00:01.34';$('content').querySelector('textarea').value='한 줄 수정';
 $('content').querySelector('.action').click();ok(doc.rows[0].start===1340&&doc.rows[0].text==='한 줄 수정','edit a single timestamp and text');
 rawEditor();const raw=$('content').querySelector('textarea');raw.value='첫째 줄\n둘째 줄';raw.oninput();closeSheet();rawEditor();
 ok($('content').querySelector('textarea').value===raw.value,'restore unsaved lyric text');
 tapEditor(raw.value);data.at=2000;window.receive('state',{...data});$('content').querySelector('.accent').click();closeSheet();
 tapEditor(raw.value);data.at=3500;window.receive('state',{...data});$('content').querySelector('.accent').click();$('content').querySelector('.action').click();
 ok(doc.rows.length===2&&doc.rows[1].start===3500,'tap timing and restore');
 closeSheet();
 const srt='1\n00:00:01,000 --> 00:00:02,000\nfirst\n\n2\n00:00:05,000 --> 00:00:06,000\nsecond';
 const edited=editRow(parseLyrics(srt),0,1500,'hello');
 ok(edited.sub&&edited.rows[0].end===2000&&edited.raw.includes('00:00:01,500 --> 00:00:02,000'),'SRT format and end retained');
 const retimed=parseLyrics(applyTaps(parseLyrics(srt),['first','second'],[2600,3000]));
 ok(retimed.sub&&retimed.rows[0].start===2600&&retimed.rows[0].end===3000&&retimed.rows[1].end===4000,'retiming keeps SRT cues and avoids overlap');
 let invalid=false;try{editRow(edited,0,2200,'invalid')}catch(e){invalid=true}
 ok(invalid,'reject invalid subtitle start');
 const vtt=editRow(parseLyrics('WEBVTT\n\nA\n00:01.000 --> 00:03.000 align:start\n<i>one</i>\ntwo'),0,1400,'one two');
 ok(vtt.sub&&vtt.raw.includes('align:start')&&vtt.raw.includes('<i>one</i>\ntwo'),'preserve VTT cue settings and formatting');
 ok(timingLines(parseLyrics('[ar:artist]\n[00:01]one\nuntimed\n[00:04]three')).join('/')==='one/untimed/three','mixed timestamp and text input');
 ok(diagnose(parseLyrics('[00:01.00]<00:01.00>One <00:06.00>Two\n[00:03.00]three'),0,30000).bad.has(0),'word after next line');
 ok(diagnose(parseLyrics('[00:01.00]<00:04.00>One <00:01.00>Two'),0,3000).messages.length===2,'word order and track length');
 loadLyrics(source,0);openEditor();editLine(0);const lineInput=$('content').querySelector('input');lineInput.value='00:01.20';lineInput.oninput();
 closeSheet();editLine(0);ok($('content').querySelector('input').value==='00:01.20','recover line draft');
 closeSheet();rawEditor();const pending=$('content').querySelector('textarea');pending.value='[00:01.00]new';pending.oninput();
 const set=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota exceeded')};
 try{$('content').querySelector('.group .accent').click()}finally{Storage.prototype.setItem=set}
 ok(sheetType==='raw'&&pref('draft.'+id,null)===pending.value&&doc.raw===source,'failed commit retains source, draft and editor');
 closeSheet();press('queue');data.id='d1';window.receive('state',{...data});
 ok($('content').querySelector('.current').textContent.includes('잔향')&&!$('content').querySelector('.current [aria-label="대기열에서 빼기"]'),'queue follows track change');
 closeSheet();chooseView('library');
 const extra=Array.from({length:135},(_,i)=>({...tracks[0],id:'aa'+i,title:'QA test '+i,demo:undefined}));
 window.receive('catalog',{tracks:[...tracks,...extra],state:{...data}});goTab(0);
 $('shelf').querySelector('.action').click();$('shelf').querySelector('[data-id="aa127"] button[aria-label="좋아요"]').click();
 ok($('shelf').querySelectorAll('.row').length===135,'expanded library survives like');
 lists.push({name:'mixed',ids:['aa127','d1','missing']});goTab(3);const count=$('shelf').querySelector('.row small').textContent;$('shelf').querySelector('.track').click();
 ok(count==='2곡'&&$('shelf').querySelectorAll('.row').length===2,'playlist covers both libraries');
 closeSheet();goTab(0);
 const many=Array.from({length:10000},(_,i)=>({id:i.toString(16).padStart(32,'0'),title:'Music '+i,artist:'Test',album:'Album '+i,duration:50000}));
 for(let i=0;i<many.length;i+=350)window.receive('batch',many.slice(i,i+350));
 data.queue=many.map(t=>t.id);data.id=data.queue[0];data.shuffled=true;data.linear=data.queue.slice().reverse();
 window.receive('catalog',{state:{...data}});await sleep(80);
 ok(displayed.length===10000&&$('shelf').querySelectorAll('.row').length<150,'10000 tracks, bounded DOM');
 const shelf=$('shelf');shelf.scrollTop=shelf.scrollHeight;await sleep(150);
 ok(!!shelf.querySelector('[data-id="'+many[9999].id+'"]'),'scroll to 10000th song');
 $('query').value='music 9968';$('query').oninput();await sleep(170);
 ok(displayed.length===1&&displayed[0].id===many[9968].id,'10000 tracks indexed search');press('clear');
 ok(shuffled&&linear[0]===many[9999].id,'shuffle order restored');
 press('queue');ok($('content').querySelectorAll('.row').length<120,'10000 item virtual queue');closeSheet();
 press('shuffle');ok(!shuffled&&queue[0]===many[9999].id,'restored shuffle switches back to original order');
 goTab(1);ok(shelf.querySelectorAll('button').length<100,'bounded 10000 album grid');goTab(0);
 const key='a'.repeat(32);
 state({...data,route:key,routeLabel:'Test',at:1050,speed:1});loadLyrics(source,0);
 const before=exportLyrics(doc,delta);
 syncDevice();$('content').querySelectorAll('.group button')[1].click();
 ok(compensation()===100&&active===-1&&exportLyrics(doc,delta)===before,'device delay affects display only');
 state({...data,route:'b'.repeat(32),at:1050,speed:1});
 ok(compensation()===0&&active===0,'independent output profiles');
 closeSheet();const sample={prefs,likes:[many[0].id],lists:[{name:'test',ids:[many[1].id]}],routes:{[key]:120},['edit.'+many[1].id]:{raw:source,delta:-120}};
 ok(validBackup(sample)&&!validBackup({...sample,likes:[{}]})&&!validBackup({...sample,unexpected:true}),'validate backup data before replacing');
 const old=values();replaceValues(sample);ok(values().routes[key]===120&&values().lists[0].ids[0]===many[1].id,'backup replaces playlists and offsets');replaceValues(old);
 window.receive('duplicates',{groups:[[many[0].id,many[1].id]],failed:0});ok($('content').querySelectorAll('.action').length===2,'duplicate review');
 closeSheet();ok(!document.querySelector('script:not([src])'),'no inline scripts');log('done');
 }catch(e){log('FAIL '+e.stack)}
}
localStorage.clear();
})();
