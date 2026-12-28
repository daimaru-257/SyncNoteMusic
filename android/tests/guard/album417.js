{
 const qaRect=el=>el.getBoundingClientRect(),albumEl=s=>document.querySelector('#shelf '+s);
 const songs=['푸른 시간','봄의 창가','길 위에서','서쪽 하늘','지평선 너머','After the Rain','잔물결','별빛','여름의 끝','밤의 풍경','오후 네 시','바다로'];
 const demoRows=songs.map((title,i)=>({...repo[i],id:(500+i).toString(16).padStart(32,'0'),demo:0,album:'BLUE HOUR',artist:'윤슬',credit:'윤슬',title,genre:'Indie Pop',releaseDate:'2026-09-17',track:i+1,duration:173000}));
 Object.assign(data,{id:demoRows[2].id,queue:demoRows.map(t=>t.id),playing:true});
 window.receive('catalog',{tracks:demoRows,state:{...data}});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',gestures:true,sort:0});
 applyPrefs();closeSheet();chooseView('library');musicGo('library');likes.clear();likes.add(demoRows[1].id);
 openDetail(demoRows[0],'album');await sleep(280);
 const reportAlbum=label=>{
  const box=s=>{const e=document.querySelector(s),r=qaRect(e),c=getComputedStyle(e);return [r.x,r.y,r.width,r.height,parseFloat(c.fontSize),e.scrollWidth].map(Math.round)};
  log('MEASURE '+label+' '+JSON.stringify(Object.fromEntries(['#musicQuick','#musicMore','.albumHero .art','.albumHero h2','.artistLink','.albumTags','.recordActions button:nth-child(2)','.albumLine .track b','#dest-fresh span','#miniPlay svg','#miniNext svg','#mini','#musicNav'].map(s=>[s,box(s)]))));
 };
 await snap('album417');reportAlbum('standard');
 window.receive('environment',{level:65,visible:true,saver:true,animationsOff:false});
 await snap('power417');reportAlbum('power');


 // UPDATED CHECKS
 const dims=el=>qaRect(el),styleOf=el=>getComputedStyle(el),nearNum=(x,v,t=1)=>Math.abs(x-v)<=t;
 const barNav=$('musicNav'),barMini=$('mini'),shareEl=$('musicQuick'),moreEl=$('musicMore'),rows417=()=>[...document.querySelectorAll('.albumLine')],hero417=()=>albumEl('.albumHero'),art417=()=>albumEl('.albumHero .art');
 const action417=()=>albumEl('.recordActions');
 const safeLabel=el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1;
 function fit417(which){
  const labels=[...barNav.querySelectorAll('button[id^=dest-] span')].filter(s=>s.offsetWidth);
  ok(labels.length===5&&labels.every(safeLabel),which+' bottom labels');
  ok(dims(barNav).top>dims(barMini).bottom&&barMini.scrollWidth<=barMini.clientWidth+1,which+' separated bottom bars');
  ok(dims(moreEl).left-dims(shareEl).right>=6&&dims(moreEl).right<innerWidth&&dims(shareEl).width>=44,which+' expanded header targets');
  ok([barMini.querySelector('#miniOpen'),$('miniPlay'),$('miniNext')].every(b=>dims(b).width>=44&&dims(b).height>=44),which+' mini tap targets');
  ok(dims(hero417()).width<=innerWidth&&hero417().scrollWidth<=hero417().clientWidth+1,which+' hero fits');
  ok(dims(art417()).width===dims(art417()).height&&nearNum(dims(art417()).left+dims(art417()).width/2,innerWidth/2),which+' cover square centered');
  ok(dims(action417()).height===48&&dims(action417().firstChild).width===48,which+' actions retain height');
  ok(rows417().length===12&&rows417().every(r=>nearNum(dims(r).height,48)),which+' 48px tracks');
  ok(rows417().every(r=>nearNum(dims(r.querySelector('b')).left,dims(rows417()[0].querySelector('b')).left)),which+' aligned titles');
 }
 fit417('phone');
 ok(nearNum(dims(art417()).width/innerWidth,.6685,.003),'phone artwork ratio');
 ok(nearNum(dims(action417().children[1]).width,160),'play width');
 ok(parseFloat(styleOf($('dest-fresh').lastChild).fontSize)>13&&parseFloat(styleOf(albumEl('.albumLine .track b')).fontSize)>15,'larger text');
 ok(styleOf(barMini).backgroundColor==='rgb(246, 246, 247)'&&styleOf(barNav).backgroundColor===styleOf(barMini).backgroundColor&&styleOf(barNav).backdropFilter==='none','neutral battery fallback');
 ok($('miniPlay').querySelector('.pause')&&$('miniNext').querySelector('.next'),'compact controls');
 ok(rows417()[1].querySelector('.star')&&rows417()[2].classList.contains('current'),'favorite and current');
 window.receive('environment',{level:65,visible:true,saver:false,animationsOff:false});
 document.body.classList.add('dark');await snap('dark417');
 ok(styleOf(barNav).backgroundColor===styleOf(barMini).backgroundColor&&styleOf(barMini).backgroundColor.startsWith('rgba(36, 36, 38'),'dark glass');
 document.body.classList.remove('dark');document.body.classList.add('contrast');
 ok(styleOf(barMini).backdropFilter==='none'&&styleOf(barNav).backdropFilter==='none','high contrast');
 document.body.classList.remove('contrast');
 await snap('compact');fit417('compact');
 await snap('listenPhone');fit417('medium');
 albumEl('.albumHero h2').textContent='君が笑うとき君の胸が痛まないように (2012 Remaster)';
 albumEl('.artistLink').textContent='아주 길게 이어지는 아티스트 이름과 여러 참여 아티스트';
 await snap('long417');fit417('long');
 ok(dims(albumEl('.artistLink')).top>=dims(albumEl('.albumHero h2')).bottom-1&&dims(action417()).top>=dims(albumEl('.albumTags')).bottom,'long title wraps without overlap');
 await snap('y704Album');
 ok(dims(art417()).right<dims(albumEl('.albumHero h2')).left,'tablet two columns');
 await snap('restored417');tap('miniPlay');ok(!data.playing&&$('miniPlay').querySelector('.play'),'pause');
 tap('miniPlay');ok(data.playing&&$('miniPlay').querySelector('.pause'),'resume');
 action417().lastChild.click();ok($('sheetTitle').textContent.includes('플레이리스트에 추가'),'add still opens playlist');closeSheet();
 tap('musicMore');ok($('content').textContent.includes('여러 곡 선택'),'album menu');closeSheet();
 action417().children[1].click();ok(data.playing&&data.queue.length===12&&!data.shuffled,'album play');
