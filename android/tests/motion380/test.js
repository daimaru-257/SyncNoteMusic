async function test(){
 try{
 const $=id=>document.getElementById(id),rect=el=>el.getBoundingClientRect(),tap=key=>$(key).click();
 const primary=()=>$('lines').querySelector('button.active'),getY=()=>rect(primary()).top;
 const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const report=s=>log('MEASURE '+s);
 const motion=()=>!quietMotion()&&!backdrop.eco;
 const raw=Array.from({length:13},(_,i)=>{
 const s=String(4*i+1).padStart(2,'0');
 return '[00:'+s+']'+(i===4?'<00:17.00>테스트 <00:18.00>단어 <00:19.00>진행':'테스트 문장 '+(i+1))+'||발음 '+(i+1)+'||번역 '+(i+1)
 }).join('\n');
 window.receive('catalog',{tracks,state:{...data}});
 Object.assign(prefs,{split:false,transitions:'normal',stillCover:false,hideTransport:true,editorLayout:false,layerView:{lead:0,mask:7}});
 applyPrefs();closeSheet();chooseView('player');changeMode('cover');loadLyrics(raw,0);await sleep(550);
 report(innerWidth+'x'+innerHeight+' motion='+motion()+' cover='+rect($('cover')).width);
 const press=()=>tap($('player').classList.contains('wideLyrics')?'cover':'coverMode');
 const large=rect($('cover')).width;
 tap('cover');
 ok(mode==='lyric'&&!$('artViewer'),'01 cover enters lyrics');
 if(motion()){
  const tile=document.querySelector('.flight');
  ok(tile&&rect(tile).width>0,'02 forward tile');
  await sleep(120);
  const from=rect(tile).width;press();
  const to=rect(document.querySelector('.flight')).width;
  report('reversal delta '+Math.abs(from-to).toFixed(2));
  ok(Math.abs(from-to)<large*.09&&mode==='cover','03 reverse smoothly');
  await sleep(540);tap('cover');
 }
 await sleep(540);paint(true);await wait();
 ok(!document.querySelector('.flight')&&visibleArt().clientWidth>0,'04 clean landing');
 const line=primary();ok(line.querySelectorAll('small').length===2,'05 visible layers');
 const styles=[...line.querySelectorAll('small')].map(el=>+getComputedStyle(el).opacity);
 ok(styles[0]>styles[1]&&styles[0]<1,'06 reading and translation contrast');
 fillWords(18450);
 const word=line.querySelectorAll('[data-start]')[1];
 if(motion())ok(word.style.getPropertyValue('--fill')==='45.00%','07 timed fill at 45 percent');
 const step=(at,play=false)=>{data.at=at;data.playing=play;window.receive('state',{...data})};
 step(21200,true);
 if(motion()){
  ok(cascade.length>1&&new Set(cascade.map(a=>a.effect.getTiming().delay)).size>1,'08 staggered scroll');
  ok(getComputedStyle(primary()).transitionProperty.includes('scale'),'09 scale and color');
 }
 await sleep(560);
 const nearby=$('lines').children[active+1],further=$('lines').children[active+2];
 if(motion())ok(nearby.dataset.depth==='1'&&getComputedStyle(further).filter!=='none'&&getComputedStyle(nearby).filter==='none','10 depth falloff');
 const gapPx=rect($('translate')).top-rect($('lines')).bottom;
 report('translation clearance '+gapPx.toFixed(2));
 if(!$('player').classList.contains('wideLyrics'))ok(gapPx>=-1,'20 lyric viewport avoids translation button');
 const y0=getY(),wide=$('player').classList.contains('wideLyrics');
 report('layout wide='+wide+' anchor='+y0.toFixed(2));
 await sleep(4450);
 if(wide){ok(!focusLyrics()&&$('transport').offsetHeight>0,'11 wide player keeps controls')}
 else{
  ok(focusLyrics()&&$('transport').inert&&$('transport').offsetHeight===0,'11 hide controls');
  const y1=getY();
  $('lines').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));
  await sleep(390);const y2=getY();
  report('controls Y '+[y0,y1,y2].map(v=>v.toFixed(2)).join('/'));
  ok(!focusLyrics()&&!$('transport').inert&&Math.max(Math.abs(y1-y0),Math.abs(y2-y0))<2,'12 stable controls');
 }
 step(22000);press();ok(mode==='cover'&&!$('artViewer'),'13 return to cover');
 await sleep(510);tap('cover');await sleep(520);
 loadLyrics('[00:09]시작\n[00:12]테스트\n[00:28]끝',0);
 for(let n=0;n<3;n++){
  step(n*3000+1500,true);ok(!$('interlude').hidden&&+$('interlude').dataset.stage===n,'14 dot '+n);
 }
 step(9000);ok($('interlude').hidden,'15 exact cue end');
 step(20200);ok(!$('interlude').hidden,'16 instrumental gap');
 const dotY=rect($('interlude')).top;
 if(!wide){reading(true);await wait();ok(Math.abs(rect($('interlude')).top-dotY)<2,'21 interlude dots stay anchored');reading(false)}
 step(28000);ok($('interlude').hidden,'17 gap end');
 loadLyrics('',0);ok($('lines').classList.contains('emptyLyrics')&&$('lines').children.length===2,'18 no lyrics prompts');
 prefs.transitions='off';applyPrefs();changeMode('cover');tap('cover');ok(!document.querySelector('.flight')&&mode==='lyric','19 reduced motion');
 prefs.transitions='normal';applyPrefs();step(18450);loadLyrics(raw,0);await sleep(550);
 log('DONE');
 }catch(e){log('FAIL '+e.message+' '+e.stack)}
}
})();
