;(async()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms)),frame=()=>new Promise(r=>requestAnimationFrame(r)),log=s=>Android.report(s),trial=Android.trial();
 if(!trial||trial==='setup'){log('setup');return}
 const until=async(fn,label,ms=16000)=>{let start=performance.now();while(!fn()){if(performance.now()-start>ms)throw Error(label+' '+[view,mode,time,playing,tracks.length,loaded]);await sleep(80)}};
 const settle=async()=>{await sleep(730);await frame();await frame();await frame()};
 const rows=()=>$('lines').children;
 const round=v=>Math.round(v*10)/10;
 function geometry(tag){
  let line=rows()[active];if(!line){log('no line '+[tag,active,time]);return}
  const rect=line.getBoundingClientRect(),style=getComputedStyle(line),r=document.createRange();r.selectNodeContents(line.firstChild);
  log(tag+' '+JSON.stringify({size:style.fontSize,weight:style.fontWeight,scale:style.scale,width:round(r.getBoundingClientRect().width),y:round(rect.top),base:round(rect.top-$('lines').getBoundingClientRect().top),h:round(rect.height),active,at:time,aligned:style.textAlign,screen:[innerWidth,innerHeight]}));
 }
 try{
  await until(()=>backupReady&&loaded&&song,'startup');
  Android.orient420(trial==='wide');await sleep(1350);await frame();await frame();
  Android.import420();
  const files=()=>tracks.filter(t=>!isDemo(t)&&t.duration>0).sort((a,b)=>a.duration-b.duration);
  await until(()=>files().length===2,'catalog');
  const [slow,fast]=files();
  Object.assign(prefs,{editorLayout:false,split:false,transitions:'normal',hideTransport:false,readColumn:true,layerView:{mask:7,lead:0},backgroundMotion:trial==='light'?'off':'auto'});
  for(const t of files())lyricStyles[t.id]={size:20,align:'center'};
  applyPrefs();closeSheet();chooseView('player');changeMode('lyric');
  async function select(t){
   send('select',{id:t.id,queue:[t.id]});await until(()=>id===t.id&&loaded&&doc.rows.length>12&&Android.ready420(),'select');
   applySongStyle();await settle();log('FILE '+JSON.stringify({duration:lengthMs,rows:doc.rows.length,first:doc.rows[0].start,demo:isDemo(song),zoom:getComputedStyle($('lines')).fontSize}));
  }
  const seekRow=async n=>{rows()[n].click();await until(()=>active===n&&Math.abs(Android.clock420()-doc.rows[n].start)<400,'seek '+n);await settle()};
  if(trial==='control421'){
   await select(fast);await seekRow(2);
   const a=doc.rows[2].start,b=doc.rows[4].start;
   send('loop',{a,b});await until(()=>loopA===a&&loopB===b,'loop set');
   send('play',{id});await until(()=>playing,'loop play');
   await until(()=>active===3&&Android.clock420()>=a+2700,'moving into row 3');
   await until(()=>active===2&&Android.clock420()<a+1600,'first wrap',4700);
   log('PASS A-B return '+Android.clock420());
   await until(()=>active===3&&Android.clock420()>=a+2700,'second crossing');
   await until(()=>active===2&&Android.clock420()<a+1600,'second wrap',4700);
   log('PASS A-B second return '+Android.clock420());
   send('loop');await until(()=>loopA<0,'clear loop');
   send('speed',{value:1.25});await until(()=>Math.abs(speed-1.25)<.001,'speed');
   await until(()=>active>=4&&Android.clock420()>b,'past loop at 1.25',7000);
   log('PASS speed and loop clear '+speed+' '+Android.clock420());
   send('pause');await until(()=>!playing,'pause');const rest=Android.clock420();await sleep(560);
   if(Math.abs(Android.clock420()-rest)>40)throw Error('unstable pause');
   send('speed',{value:1});await until(()=>speed===1,'speed reset');
   changeMode('queue');await settle();if(mode!=='queue')throw Error('queue');
   changeMode('lyric');await settle();await seekRow(1);log('PASS pause queue and seek');
   await select(slow);await seekRow(4);log('done control421');return;
  }
  if(trial.startsWith('probe')){
   prefs.readColumn=false;applyPrefs();delete lyricStyles[fast.id];await select(fast);await seekRow(2);
   if(trial.includes('still')){prefs.backgroundMotion='off';applyPrefs()}
   if(trial.includes('plain'))highlightRow=()=>{};
   if(trial.includes('warm')){const ss=document.createElement('style');ss.textContent='#lines button{will-change:transform,opacity}';document.head.append(ss)}
   if(trial.includes('noanim')){prefs.transitions='off';syncMotion()}
   if(trial.includes('smooth'))lyricBudgetLimited=()=>true;
   prefs.hideTransport=true;applyPrefs();
   if(trial.includes('float')){
    const tile=$('backdrop');
    tile.animate([{transform:'scale(1.08) translate(-2%,1%)'},{transform:'scale(1.08) translate(2%,-1%)'}],{duration:12800,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
   }
   if(trial.includes('prep')){
    const ss=document.createElement('style');ss.textContent='#lines button[data-index][data-depth], #lines button[data-index].active{will-change:transform,opacity}';document.head.append(ss)
   }
   if(trial.includes('quiet')){
    document.getElementById('transport').style.visibility='hidden';
   }
   await sleep(1200);
   const start=performance.now();
   const orig=cascadeTo;
   cascadeTo=(...args)=>{const t=performance.now();orig(...args);log('CUE '+active+' at '+Math.round(t-start)+' cost '+round(performance.now()-t)+' pos '+time+' count '+cascade.length)};
   Android.watch421(true);send('play',{id});await sleep(13750);send('pause');Android.watch421(false);await sleep(420);log('done '+trial+' '+time);return
  }
  await select(slow);
  await seekRow(0);geometry('first');await seekRow(4);geometry('tap');
  changeMode('cover');await settle();changeMode('lyric');await settle();geometry('reopen');
  const root=$('lines');
  if(trial==='layers'){
   const pos=()=>rows()[active].getBoundingClientRect().top,top=pos();
   const old=doc.raw;
   delete lyricStyles[id];prefs.fontsize=20;applySongStyle();paint(true);await settle();geometry('global');
   const metrics=(n)=>[rows()[n],...rows()[n].querySelectorAll('small')].map(el=>{
    const css=getComputedStyle(el);return [css.fontSize,css.fontWeight,css.scale,css.fontFamily,css.lineHeight]});
   const verify=label=>{
    const spec=metrics(active),other=metrics(active-1);
    log(label+' '+JSON.stringify(spec));
    if(spec.map(v=>v[1]).join(',')!=='800,600,500'||spec[0][0]!=='20px'||spec[0][2]!=='1'||JSON.stringify(spec)!==JSON.stringify(other))throw Error('metrics '+label+' '+JSON.stringify(other));
   };
   const layered=doc.rows.map((r,i)=>{
    const x=Math.round(r.start/10);
    return '['+String(Math.floor(x/6000)).padStart(2,'0')+':'+String(Math.floor(x/100)%60).padStart(2,'0')+'.'+String(x%100).padStart(2,'0')+']見本 '+i+'||미혼 '+i+'||예시 '+i;
   }).join('\n');
   loadLyrics(layered,0);await settle();geometry('layers');verify('LAYER');
   const base=pos();await seekRow(0);geometry('initialTriple');const first=pos();
   await seekRow(4);verify('again');
   if(Math.abs(first-base)>2||Math.abs(pos()-base)>2||Math.abs(pos()-top)>2)throw Error('anchor');
   Android.orient420(true);await until(()=>innerWidth>innerHeight,'rotate');await settle();geometry('wideLayers');verify('WIDE');
   Android.orient420(false);await until(()=>innerWidth<innerHeight,'rotate back');await settle();
   loadLyrics(old,0);await settle();geometry('original');
   if(Math.abs(pos()-top)>2)throw Error('original');
   log('PASS layers');return;
  }
  if(trial==='lifecycle'){
   const anchor=()=>rows()[active].getBoundingClientRect().top;
   const orig=anchor();
   Android.orient420(true);await until(()=>innerWidth>innerHeight,'rotate');await settle();geometry('wide');
   Android.orient420(false);await until(()=>innerWidth<innerHeight,'portrait');await settle();geometry('portrait');
   const before=anchor();
   let away=false;
   const event=window.receive;
   window.receive=(kind,msg)=>{if(kind==='environment'&&msg.visible===false)away=true;return event(kind,msg)};
   document.addEventListener('visibilitychange',()=>{if(document.hidden)away=true});
   root.dispatchEvent(new WheelEvent('wheel',{deltaY:-84}));root.scrollTop-=84;geometry('displaced');log('HOME_NOW');
   await until(()=>away&&!document.hidden,'resume',45000);await settle();geometry('homeReturn');
   if(Math.abs(anchor()-before)>2||Math.abs(orig-before)>2||hold||active!==4)throw Error('restore mismatch');
   log('PASS home rotation');return;
  }
  root.dispatchEvent(new WheelEvent('wheel',{deltaY:-84}));root.scrollTop-=84;
  window.receive('environment',{level:80,visible:false,saver:false,animationsOff:false});stopBrowsing();
  window.receive('environment',{level:80,visible:true,saver:false,animationsOff:false});await settle();geometry('resume');
  await seekRow(5);geometry('second');
  send('play',{id});await until(()=>playing&&Android.clock420()>doc.rows[5].start+200,'play');
  await sleep(1480);log('PLAY04 '+[time,Android.clock420(),active]);send('pause');await sleep(500);
  await select(fast);await seekRow(2);geometry('fast');
  if(trial==='hold'){log('done');return}
  send('play',{id});await until(()=>playing,'play09');let reduced=0,seen=new Set(),gaps=[],last=performance.now(),start=last,frames=0,prev=-1,late=[],jumps=[];
  while(performance.now()-start<12800){
   await frame();const now=performance.now(),gap=now-last;if(lyricBudgetLimited())reduced++;gaps.push(gap);last=now;frames++;
   if(active!==prev&&active>=0){
    seen.add(active);prev=active;const n=Android.clock420(),d=n-doc.rows[active].start;late.push(d);
    log('CUE '+[active,time,n,d,cascade.length]);
   }
  }
  send('pause');await sleep(650);geometry('paused');
  const sorted=gaps.sort((a,b)=>a-b);
  log('STATS '+JSON.stringify({frames,reduced,cues:seen.size,p50:round(sorted[Math.floor(frames*.5)]),p95:round(sorted[Math.floor(frames*.95)]),worst:round(sorted.at(-1)),long:gaps.filter(x=>x>80).length,late}));
  if(seen.size<4)throw Error('insufficient cues');
  await seekRow(3);geometry('back');log('done')
 }catch(e){send('pause');log('FAIL '+e.message+' '+e.stack)}
})();





