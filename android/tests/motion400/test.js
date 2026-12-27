async function test(){
 try{
 const $=id=>document.getElementById(id),tap=k=>$(k).click(),rect=el=>el.getBoundingClientRect();
 const report=s=>log('MEASURE '+s);
 const ptr=(el,ev,x=10,y=10)=>el.dispatchEvent(new PointerEvent('pointer'+ev,{pointerId:5,isPrimary:true,button:0,clientX:x,clientY:y,bubbles:true}));
 const after=()=>sleep(480);
 window.receive('catalog',{tracks,state:{...data}});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'normal',gestures:true,layerView:{lead:0,mask:7}});
 applyPrefs();closeSheet();chooseView('library');changeMode('cover');
 const mini=$('miniOpen'),nav=$('musicNav'),home=$('dest-home'),lib=$('dest-library');
 mini.setPointerCapture=()=>{};
 musicGo('home');await after();
 const current=k=>musicDestination()===k&&nav.querySelectorAll('.chosen').length===1&&$('dest-'+k).getAttribute('aria-current')==='page';
 const labels=()=>lib.textContent==='보관함'&&getComputedStyle(lib.lastChild,'::before').content==='none';
 const hit=rect(home),bar=rect(nav),player=rect($('mini')),phone=innerWidth<=700;
 report(innerWidth+'x'+innerHeight+' nav='+[bar.x,bar.y,bar.width,bar.height]+' mini='+[player.x,player.y,player.width,player.height]+' cover='+rect($('miniArt')).width);
 ok(current('home')&&labels(),'01 fixed library label');
 ok([...nav.querySelectorAll('button[id^=dest-] span')].every(s=>!s.offsetWidth||s.scrollWidth<=s.offsetWidth+1&&s.offsetHeight<=22),'02 all visible labels single line');
 ok(nav.querySelectorAll('button[id^=dest-] svg').length===5&&getComputedStyle(home.firstChild).fill!=='none','03 dedicated icons');
 ok(phone?bar.top>=player.bottom+7&&Math.abs(bar.width/innerWidth-.902)<.01&&bar.height===62:bar.top<85&&bar.right<innerWidth,'04 navigation geometry');
 ok(getComputedStyle(nav).backdropFilter!=='none'||getComputedStyle(nav).backgroundColor.startsWith('rgb('),'05 frost or opaque fallback');
 ok(Math.abs(player.height-48)<.05&&Math.abs(rect($('miniArt')).width-30)<.05,'06 compact art and player');
 ok(['miniOpen','miniPlay','miniNext'].every(k=>rect($(k)).width>=43.98&&rect($(k)).height>=43.98)&&$('mini').querySelectorAll('button').length>3&&[...$('mini').querySelectorAll('button')].filter(b=>b.offsetWidth).length===3,'07 only three accessible targets');
 ok(!$('miniProgress').offsetWidth&&$('mini').scrollWidth<=$('mini').clientWidth+1,'08 no progress or overflow');
 const x=hit.left+hit.width*.57,y=hit.top+hit.height*.49;
 ptr(home,'down',x,y);const dot=nav.querySelector('.navPress');
 ok(dot&&dot.parentNode===nav&&dot.getAttribute('aria-hidden')==='true','09 shared highlight');
 const first=rect(dot).width;await sleep(280);const shape=rect(dot);
 report('diameter='+shape.width+' insetIntoAdjacent='+ (shape.right-rect($('dest-fresh')).left)+' first='+first);
 ok(quietMotion()||shape.width>first,'10 circle grows');
 ok(Math.abs(shape.left+shape.width/2-x)<1&&Math.abs(shape.top+shape.height/2-y)<1,'11 anchored to actual press');
 ok(Math.abs(shape.width-shape.height)<.05&&shape.right>rect($('dest-fresh')).left&&getComputedStyle(nav).overflow==='hidden','12 crosses neighbor clipped by bar');
 ptr(home,'up',x,y);await sleep(290);
 ok(!nav.querySelector('.navPress')&&getComputedStyle(home).backgroundColor==='rgba(0, 0, 0, 0)','13 release leaves no oval');
 ptr(home,'down',x,y);ptr(home,'cancel',x,y);await sleep(290);ok(!nav.querySelector('.navPress'),'14 cancellation');
 home.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}));ok(!!nav.querySelector('.navPress'),'15 keyboard');
 home.dispatchEvent(new KeyboardEvent('keyup',{key:' ',bubbles:true}));await sleep(280);
 ok(!nav.querySelector('.navPress'),'16 keyboard release');
 for(const key of ['home','library','fresh','radio','search']){
  musicGo(key);
  if(key==='search'){$('query').value='여름';renderLibrary()}
  openDetail(tracks[0],'album');
  ok(current(key)&&labels()&&!$('musicBack').hidden&&$('shelf').querySelector('.albumHero'),'album from '+key);
  openDetail(tracks[0],'artist');ok(current(key)&&inside.detail==='artist','nested artist from '+key);
  tap('musicBack');ok(current(key)&&inside.detail==='album','nested back to '+key);
  tap(key==='home'?'dest-library':'dest-home');tap('dest-'+key);
  ok(current(key)&&inside?.detail==='album','restore after switching '+key);
  tap('musicBack');ok(current(key)&&!inside?.detail&&(key!=='search'||$('query').value==='여름'),'restore source '+key)
 }
 musicGo('home');await after();
 ptr(mini,'down',90,player.y+12);await sleep(630);ptr(mini,'up',90,player.y+12);
 mini.dispatchEvent(new MouseEvent('click',{detail:1,bubbles:true,cancelable:true}));
 ok(sheetType==='miniTools'&&$('content').querySelectorAll('button').length===6&&view==='library','42 long hold opens six actions only');
 closeSheet();await after();
 mini.dispatchEvent(new KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true}));ok(sheetType==='miniTools','43 keyboard menu');closeSheet();
 await after();ptr(mini,'down',90,player.y+12);ptr(mini,'move',90,player.y-165);await sleep(610);ptr(mini,'up',90,player.y-165);await after();
 ok(sheetType!=='miniTools','44 drag never opens hold menu');
 chooseView('library');prefs.transitions='off';syncMotion();
 ptr(home,'down',x,y);ptr(home,'up',x,y);ok(!nav.querySelector('.navPress'),'45 reduced motion');
 prefs.transitions='normal';applyPrefs();musicGo('home');await after();
 log('DONE');
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
}
})();
