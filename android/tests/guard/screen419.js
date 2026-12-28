{
 const qaRect=el=>el.getBoundingClientRect(),albumEl=s=>document.querySelector('#shelf '+s);
 const songs=['푸른 시간','봄의 창가','길 위에서','서쪽 하늘','지평선 너머','After the Rain','잔물결','별빛','여름의 끝','밤의 풍경','오후 네 시','바다로'];
 const demoRows=songs.map((title,i)=>({...repo[i],id:(500+i).toString(16).padStart(32,'0'),demo:0,album:'君が笑うとき君の胸が痛まないように (2012 Remaster)',artist:'윤슬',credit:'윤슬',title,genre:'Indie Pop',releaseDate:'2026-09-17',track:i+1,duration:173000}));
 Object.assign(data,{id:demoRows[2].id,queue:demoRows.map(t=>t.id),playing:true});
 window.receive('catalog',{tracks:demoRows,state:{...data}});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',gestures:true,sort:0});
 applyPrefs();closeSheet();chooseView('library');musicGo('library');likes.clear();likes.add(demoRows[1].id);
 openDetail(demoRows[0],'album');await sleep(280);

 const m=$('mini'),buttons=()=>[...document.querySelectorAll('.albumHero .recordActions button')];
 for(const key of ['landscape','short419','land419','photo419','y704Now418','listenPhone']){
  await snap(key);
  const art=qaRect(albumEl('.albumHero .art')),actions=qaRect(albumEl('.recordActions')),gap=qaRect(m).top-Math.max(art.bottom,actions.bottom);
  const hits=buttons().map(b=>{const d=qaRect(b);return b.contains(document.elementFromPoint(d.x+d.width/2,d.y+d.height/2))});
  log('SIZE '+key+' '+JSON.stringify([innerWidth,innerHeight,art.width,gap,hits]));
  ok(gap>=4&&hits.length===3&&hits.every(Boolean),key+' album and controls unobstructed');
  m.hidden=true;await sleep(120);ok(qaRect(albumEl('.recordActions')).bottom<innerHeight,key+' without mini player');m.hidden=false;await sleep(120);
 }
 await snap('default419');prefs.transitions='normal';window.receive('environment',{visible:true,level:86,saver:false,animationsOff:false});applyPrefs();chooseView('player');changeMode('cover');await sleep(650);
 const anchor=()=>['seek','play','lyricMode'].map(k=>qaRect($(k)).y);
 const first=anchor(),toggle=()=>$('lyricMode').click();
 const cue419=at=>{data.at=at;data.playing=true;window.receive('state',{...data})};
 loadLyrics(source,0);cue419(5100);toggle();ok(document.querySelector('.stageFade')&&document.querySelector('.flight'),'outgoing text and sleeve');await sleep(490);
 ok(anchor().every((v,i)=>Math.abs(v-first[i])<1),'transport fixed');
 cue419(9100);ok(lyricWipe&&lyricWipe.effect.target===$('lines').children[2],'new line highlights');await sleep(200);
 const progress=getComputedStyle($('lines').children[2]).maskPosition;log('WIPE '+progress);
 ok(parseFloat(progress)>0&&parseFloat(progress)<100,'highlight moving');
 cue419(17100);ok(!lyricWipe&&$('lines').children[4].querySelector('[data-start]'),'timed words retain own highlighting');
 await sleep(400);toggle();await sleep(115);const before=qaRect(document.querySelector('.flight'));toggle();const after=qaRect(document.querySelector('.flight'));
 ok(Math.abs(before.width-after.width)<3&&Math.abs(before.x-after.x)<3,'reverse from current position');
 await sleep(520);ok(!document.querySelector('.stageFade,.flight')&&mode==='lyric','rapid switch clean');
 prefs.transitions='off';syncMotion();toggle();toggle();cue419(21000);ok(!lyricWipe&&!document.querySelector('.flight,.stageFade'),'motion off');
