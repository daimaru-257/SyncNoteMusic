 const scenario=Device.scenario(),rect=e=>e.getBoundingClientRect(),box=s=>rect(document.querySelector(s)),r=Math.round,point=e=>[e.x,e.y,e.width,e.height].map(r),raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 const measure=(tag,extra)=>log(tag+' '+JSON.stringify(extra));
 const rows=repo.slice(0,12).map((t,i)=>({...t,demo:1,title:'Song '+(i+1),album:'君が笑うとき君の胸が痛まないように (2012 Remaster)',artist:'槇原敬之',credit:'槇原敬之',genre:'J-pop',track:i+1,releaseDate:'1990-03-15'}));
 Object.assign(data,{id:rows[2].id,queue:rows.map(t=>t.id),playing:true,at:5200});
 window.receive('catalog',{tracks:rows,state:{...data}});
 const rotate=async wide=>{Device.rotate(wide);await sleep(1000);for(let i=0;i<36&&wide!==(innerWidth>innerHeight);i++)await sleep(140);window.receive('insets',[Device.top(),Device.bottom()]);await sleep(620);await raf();await raf();await raf()};
 window.receive('environment',{level:88,visible:true,saver:false,animationsOff:false,plugged:true});
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'normal',gestures:true,sort:0,stillCover:false});applyPrefs();closeSheet();
 if(scenario==='album'){
  await rotate(false);chooseView('library');musicGo('library');openDetail(rows[0],'album');await sleep(600);
  function check(tag){
   const art=box('.albumHero .art'),actions=box('.albumHero .recordActions'),mini=box('#mini'),h=box('.albumHero');
   const buttons=list('.albumHero .recordActions button').map(b=>{const d=rect(b);return b.contains(document.elementFromPoint(d.x+d.width/2,d.y+d.height/2))});
   measure(tag,{room:getComputedStyle(root).getPropertyValue('--album-room'),w:innerWidth,h:innerHeight,shelf:point(rect(root)),hero:point(h),art:point(art),actions:point(actions),mini:point(mini),gap:r(mini.top-Math.max(art.bottom,actions.bottom)),buttons});
  }
  check('portrait');await rotate(true);check('landscape');await sleep(420);check('settled');log('done');return
 }
 if(scenario==='lean'){prefs.backgroundMotion='off';applyPrefs()} await rotate(scenario==='wide');
 chooseView('player');changeMode('cover');await sleep(650);
 if(scenario==='font'){
  Object.assign(prefs,{layerView:{lead:0,mask:7},hideTransport:false});
  const samples=['햇살이 비친 오후','木漏れ日の午後','An afternoon in the sun'];
  const lrc419=samples.map((v,i)=>'[00:0'+(1+i*2)+'.00]'+v).join('\n');
  function type419(node){const style=getComputedStyle(node);return [style.fontFamily,style.fontWeight,style.fontSize,style.lineHeight,style.opacity,style.color,style.letterSpacing]}
  async function text419(num,raw){
   const t={...rows[0],id:(700+num).toString(16).padStart(32,'0'),lyrics:true};if(num!==0)delete t.demo;
   Object.assign(data,{id:t.id,at:1100,queue:[t.id],playing:false});
   window.receive('catalog',{tracks:[t],state:{...data}});
   await raf();await raf();chooseView('player');changeMode('lyric');window.receive('lyrics',{id:t.id,text:raw});paint(true);
   await sleep(700);await raf();await raf();
   const line=$('lines').children[0];
   const first=line.querySelector('[data-start]')||line;
   const range=document.createRange();range.selectNodeContents(first.firstChild);
   const len=range.getBoundingClientRect().width;
   const font=type419(first);
   measure('type'+num,{demo:isDemo(song),active,layers:line.querySelectorAll('small').length,chars:first.textContent.length,width:len,font,sub:[...line.querySelectorAll('small')].map(type419)});
  }
  await text419(0,lrc419);await text419(1,lrc419);await text419(2,lrc419.replace(']햇살',']<00:01.00>햇살'));
  await text419(3,lrc419.replace('오후','오후||발음 예시||번역 예시'));log('done');return;
 }
 const pos=()=>Object.fromEntries(['#cover','#thumb','#lines','#info','#seek','#play','#lyricMode'].map(s=>[s,point(box(s))]));
 measure('cover',pos());if(scenario==='manual')log('READY');
 const fixture=Array.from({length:15},(_,i)=>'[00:'+String(i*4+1).padStart(2,'0')+']'+['오후의 산책','창문 너머로','조금씩 번지는 빛','따뜻한 바람이 불어','나란히 걷는 길','꽃이 핀 계절에'][i%6]).join('\n');
 const setAt=n=>{data.at=1010+4000*n;window.receive('state',{...data})};
 loadLyrics(fixture,0);setAt(3);
 if(scenario==="manual"){prefs.hideTransport=false;log("manual");return} const toggle=()=>tap('lyricMode');toggle();measure('opening',{tiles:document.querySelectorAll('.flight').length,labels:document.querySelectorAll('.stageFade').length});await sleep(590);await raf();await raf();measure('lyric',pos());
 const el=n=>$('lines').children[n],top=n=>rect(el(n)).top;
 async function move(n,act,label){
  await raf();let t=performance.now(),first=top(n);act();let wipe=typeof lyricWipe!=='undefined'&&!!lyricWipe,ini=top(n),steps=[],gaps=[],last=ini,prev=t;
  while(performance.now()-t<550){await raf();let x=top(n),tm=performance.now();gaps.push(tm-prev);steps.push(Math.abs(x-last));last=x;prev=tm}
  measure(label,{wipe,active,first:r(first),jump:r(Math.abs(ini-first)),end:r(last),moving:steps.filter(x=>x>.2).length,frames:gaps.length,gap:r(Math.max(...gaps)),maxStep:r(Math.max(...steps)),flash:!!el(n).classList.contains('active')});
 }
 await move(4,()=>setAt(4),'auto');await move(5,()=>el(5).click(),'tap');await move(4,()=>el(4).click(),'reverse');
 toggle();await sleep(130);toggle();await sleep(95);toggle();await sleep(550);await raf();await raf();measure('back',{mode,tiles:document.querySelectorAll('.flight').length,active});toggle();await sleep(560);await raf();await raf();measure('again',{mode,tiles:document.querySelectorAll('.flight').length,active});log('done')





