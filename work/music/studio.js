// One graph serves both gapless decks, EQ and stereo routing.
const bandHz=[31,63,125,250,500,1000,2000,4000,8000,16000];
const toneProfiles={
 '플랫':[0,0,0,0,0,0,0,0,0,0],
 '저음 강조':[5,5,4,2,0,-1,0,0,0,0],
 '보컬':[-3,-2,-1,0,1,3,4,2,0,-1],
 '선명하게':[-2,-1,-1,-1,0,1,2,3,3,2],
 '부드럽게':[1,2,2,1,0,0,-1,-2,-3,-4],
 '록':[3,3,2,0,-1,-1,1,3,3,2],
 '사용자 설정':getPref('customBands',Array(10).fill(0))
};
const eqPref={enabled:false,bypass:true,profile:'플랫',...getPref('equalizer',{})};
if(!Object.hasOwn(toneProfiles,eqPref.profile))eqPref.profile='플랫';
let activeGraph=null,eqWarning='',previewBank;
const sources=new WeakMap();
function createBank(ctx){
 return bandHz.map(hz=>{
   const f=ctx.createBiquadFilter();
   f.type='peaking';f.frequency.value=Math.min(hz,ctx.sampleRate*.485);f.Q.value=1.35;
   return f;
 });
}
function bankResponse(bank,values){
 const hz=Float32Array.from({length:241},(_,i)=>31*Math.pow(16000/31,i/240));
 const amp=new Float32Array(hz.length),phase=amp.slice(),db=amp.slice();
 bank.forEach((node,k)=>{
   node.gain.value=values[k];node.getFrequencyResponse(hz,amp,phase);
   amp.forEach((v,i)=>{if(v>0)db[i]+=20*Math.log10(v)});
 });
 return db;
}
function makeGraph(ctx){
 const inGain=ctx.createGain(),bank=createBank(ctx);
 let node=inGain;for(const filter of bank){node.connect(filter);node=filter}
 const matrix=makeOutput(ctx,node);
 return {ctx,inGain,bank,matrix};
}
function connectAudio(el){
 if(!activeGraph||sources.has(el))return;
 const input=activeGraph.ctx.createMediaElementSource(el);
 el.level31=activeGraph.ctx.createGain();input.connect(el.level31);el.level31.connect(activeGraph.inGain);sources.set(el,input);
}
function releaseSource(el){
 el.level31?.disconnect();
 if(sources.has(el)){sources.get(el).disconnect();sources.delete(el)}
}
function eqActive(){return eqPref.enabled&&!(mode==='edit'&&eqPref.bypass)}
function setGraph(graph,values,trim,instant=false){
 const {inGain,ctx,bank}=graph;
 function apply(param,n){
   if(instant){param.cancelScheduledValues(ctx.currentTime);param.value=n}
   else{param.cancelScheduledValues(ctx.currentTime);param.setTargetAtTime(n,ctx.currentTime,.014)}
 }
 apply(inGain.gain,10**(-trim/20));
 bank.forEach((f,i)=>apply(f.gain,values[i]));
}
function eqCurve(values){
 if(!previewBank)previewBank=createBank(new OfflineAudioContext(1,1,activeGraph?.ctx.sampleRate||48000));
 return bankResponse(previewBank,values);
}
function paintCurve(db){
 const cv=$('responseChart'),g=cv.getContext('2d'),w=cv.width,h=cv.height,mid=h/2;
 const accent=eqActive()?'#b397ff':'#9695ad';
 g.clearRect(0,0,w,h);g.lineWidth=1;g.strokeStyle='#ffffff1c';
 for(let i=0;i<10;i++){const x=w*(i+.5)/10;g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke()}
 g.strokeStyle='#ffffff4f';g.setLineDash([6,6]);g.beginPath();g.moveTo(0,mid);g.lineTo(w,mid);g.stroke();g.setLineDash([]);
 const y=v=>mid-clamp(v,-14,14)*mid/15;
 g.beginPath();g.moveTo(0,y(db[0]));
 db.forEach((v,i)=>g.lineTo(w*(.05+.9*i/(db.length-1)),y(v)));
 g.lineTo(w,y(db.at(-1)));g.strokeStyle=accent;g.lineWidth=3.5;g.stroke();
 g.lineTo(w,mid);g.lineTo(0,mid);g.fillStyle=accent+'38';g.fill();
 for(let i=0;i<10;i++){g.beginPath();g.arc(w*(i+.5)/10,y(db[Math.round(i*240/9)]),5.5,0,2*Math.PI);g.fillStyle=accent;g.fill()}
}
function syncEQ(save=true){
 const values=toneProfiles[eqPref.profile];
 if((eqActive()||outputActive())&&!activeGraph){
   try{
    activeGraph=makeGraph(new AudioContext());previewBank=null;
    connectAudio(audio);if(tail)connectAudio(tail.el);
   }catch{eqPref.enabled=false;eqWarning='이 기기에서 이퀄라이저를 열지 못했습니다.'}
 }
 if(activeGraph?.ctx.state==='suspended'&&(eqActive()||outputActive()))activeGraph.ctx.resume().catch(()=>{});
 const response=eqCurve(values),trim=Math.ceil(Math.max(0,...response)*10)/10;
 if(activeGraph)setGraph(activeGraph,eqActive()?values:toneProfiles['플랫'],eqActive()?trim:0,audio.paused&&!tail);
 if(activeGraph)applyOutput(activeGraph,bypass26()?{pan:0,mono:false,trim:0}:output26,audio.paused&&!tail);
 if(save)storePref('equalizer',eqPref);
 const enabled=eqActive();
 $('eqQuick').classList.toggle('toggled',enabled);$('eqPower').setAttribute('aria-pressed',eqPref.enabled);
 $('eqPower').querySelector('span').textContent=eqPref.enabled?'사용 중':'사용 안 함';
 $('eqBypass').checked=eqPref.bypass;
 show('eqCaption',eqPref.enabled&&!enabled?'편집 중 · 효과 일시 해제':enabled?'출력 보정  '+(trim?'−'+trim.toFixed(1):'0')+' dB':outputActive()&&!bypass26()?'출력 조절 중':'원음 재생');
 show('eqMessage',eqWarning||'증폭한 음역에 맞춰 전체 출력을 낮춥니다. 조절 막대를 두 번 누르면 해당 음역을 0 dB로 되돌립니다.');
 all('#presets button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===eqPref.profile));
 all('#bands input').forEach((input,i)=>{
   const v=values[i];input.value=v;input.setAttribute('aria-valuetext',v+' dB');
   input.previousElementSibling.textContent=(v>0?'+':'')+v;
   input.style.setProperty('--level',((v+12)/24*100)+'%');
 });
 paintCurve(response);
}
function configureEQ(){
 for(const key of Object.keys(toneProfiles))$('presets').append(elementButton('',key,()=>{
   eqPref.profile=key;eqPref.enabled=true;syncEQ();
 }));
 bandHz.forEach((hz,i)=>{
  const label=make('label','',''),input=make('input','','');
  input.type='range';input.min=-12;input.max=12;input.step=1;
  input.setAttribute('aria-label',hz+' Hz');
  input.oninput=()=>{
    const vals=toneProfiles[eqPref.profile].slice();vals[i]=+input.value;
    toneProfiles['사용자 설정']=vals;eqPref.profile='사용자 설정';eqPref.enabled=true;
    storePref('customBands',vals);syncEQ();
  };
  input.ondblclick=()=>{input.value=0;input.oninput()};
  label.append(make('b','','0'),input,make('span','',hz>=1000?hz/1000+'k':hz));$('bands').append(label);
 });
 on('eqPower',()=>{eqPref.enabled=!eqPref.enabled;syncEQ()});
 on('eqReset',()=>{eqPref.profile='플랫';syncEQ()});
 $('eqBypass').onchange=()=>{eqPref.bypass=$('eqBypass').checked;syncEQ()};
 for(const id of ['eqQuick','eqFromPrefs'])on(id,()=>{$('equalizer').showModal();syncEQ(false)});
 if(eqPref.enabled)syncEQ(false);
}

// Keep one entry per track, including when a whole album is added again.
const orderHistory=[];
function commitOrder(next,focus,remember=true){
 if(!next.some(live))return;
 if(remember){
   orderHistory.push(deck.slice());
   if(orderHistory.length>20)orderHistory.shift();
 }
 const top=$('queueRows').scrollTop;
 deck=next;step=deck.findIndex(live);queue=deck.slice();
 dropWarm();
 if($('queueDialog').open){
   paintQueue();$('queueRows').scrollTop=top;
   const row=$('queueRows').children[focus];
   row?.scrollIntoView({block:'nearest'});
   row?.querySelector('.qPlay')?.focus({preventScroll:true});
 }
}
function insertSongs(items,atEnd){
 const added=items.filter(t=>!live(t));
 if(!added.length)return toast('현재 재생 중인 곡입니다.');
 const ids=new Set(added.map(t=>t.id)),line=deck.filter(t=>!ids.has(t.id));
 if(!line.some(live)&&nowTrack)line.unshift(nowTrack);
 line.splice(atEnd?line.length:line.findIndex(live)+1,0,...added);
 commitOrder(line);toast(atEnd?'대기열 맨 뒤에 추가했습니다.':'다음에 재생합니다.');
}
function moveQueued(from,to){
 if(from===to||from<0||to<0||from>=deck.length||to>=deck.length)return;
 const next=deck.slice();next.splice(to,0,next.splice(from,1)[0]);commitOrder(next,to);
}
let draggedTrack=null;
function queueTransition(){
 const j=nextSlot(),next=deck[j];
 let state='일반 재생';
 if(repeatMode===2)state='한 곡 반복';
 else if(!next)state='다음 곡 없음';
 else if(!canAdvance())state='자동 전환 일시 중지';
 else if(tail)state='크로스페이드 중';
 else if(warmSlot?.reserved)state=warmSlot.overlap?'크로스페이드 준비 완료':'무간격 재생 준비 완료';
 else if(config.warm&&!warmSlot?.failed){
  if(config.fade&&!(config.keepAlbum&&albumKey(next)===albumKey(nowTrack))&&
     Math.min(audio.duration,warmSlot?.el?.duration??Infinity)>2*config.fade)state='크로스페이드 '+config.fade+'초';
  else if(config.gapless&&audio instanceof PcmDeck&&audio.playbackRate===1&&
     (!warmSlot?.el||warmSlot.el instanceof PcmDeck))state='무간격 재생 대기';
  else if(warmSlot?.el)state='다음 곡 준비됨';
 }
 if($('queueTransition').textContent!==state)show('queueTransition',state);
}
function paintQueue(){
 queueTransition();
 $('queueUndo').disabled=!orderHistory.at(-1)?.some(live);
 const box=$('queueRows'),list=document.createDocumentFragment();
 show('queueCount',(step+1)+' / '+deck.length);
 $('trimQueue').disabled=deck.length<=1;$('queueSave').disabled=!deck.length;
 deck.forEach((t,i)=>{
   const row=make('div','qRow'+(live(t)?' qCurrent':''),'');
   const grip=make('span','grip','');grip.innerHTML=icon('grip');grip.title='끌어서 순서 바꾸기';
   row.draggable=true;
   row.ondragstart=e=>{draggedTrack=t;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',t.id);row.classList.add('dragging')};
   row.ondragend=()=>{draggedTrack=null;row.classList.remove('dragging');all('.qTarget').forEach(x=>x.classList.remove('qTarget'))};
   row.ondragover=e=>{
     if(!draggedTrack)return;
     e.stopPropagation();e.preventDefault();e.dataTransfer.dropEffect='move';
     row.classList.toggle('qTarget',draggedTrack!==t);
   };
   row.ondragleave=e=>{if(!row.contains(e.relatedTarget))row.classList.remove('qTarget')};
   row.ondrop=e=>{
     if(!draggedTrack)return;
     e.stopPropagation();e.preventDefault();document.body.classList.remove('drag');
     moveQueued(deck.indexOf(draggedTrack),deck.indexOf(t));draggedTrack=null;
   };
   const main=elementButton('qPlay','',async()=>{
     $('queueDialog').close();
     if(live(t)){toggle();return}
     if(await choose(t))step=deck.indexOf(t);
   },null,t.title+' · '+t.artist);
   const img=make('span','cover','');art(img,t);
   const words=make('span','qInfo','');
   words.append(make('strong','',t.title),make('span','',t.artist));
   if(live(t))words.append(make('em','',audio.paused?'현재 곡':'재생 중'));
   else if(i===nextSlot())words.append(make('em','qNext','다음 곡'));
   main.append(img,words);
   const up=elementButton('qUp','',()=>moveQueued(i,i-1),'moveUp',t.title+' 위로 이동');
   const down=elementButton('qDown','',()=>moveQueued(i,i+1),'moveDown',t.title+' 아래로 이동');
   const remove=elementButton('qRemove','',()=>commitOrder(deck.filter(x=>x!==t),i),'close',t.title+' 대기열에서 빼기');
   up.disabled=i===0;down.disabled=i===deck.length-1;remove.disabled=!!live(t);
   row.append(grip,main,up,down,remove);list.append(row);
 });
 box.replaceChildren(list);
}
function openQueue(){
 paintQueue();$('queueDialog').showModal();
 $('queueRows').children[step]?.scrollIntoView({block:'center'});
}
function configureQueue(){
 on('queueUndo',()=>{
  const previous=orderHistory.at(-1);
  if(previous?.some(live))commitOrder(orderHistory.pop(),previous.findIndex(live),false);
 });
 $('queueDialog').addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.key.toLowerCase()==='z'){e.preventDefault();$('queueUndo').click()}
 });
 setInterval(()=>{if($('queueDialog').open)queueTransition()},250);
 on('queueSave',()=>{$('queueDialog').close();editPlaylist(null,deck.slice())});
 on('trimQueue',()=>{if(nowTrack&&confirm('현재 곡을 제외한 모든 곡을 대기열에서 뺄까요?'))commitOrder([nowTrack],0)});
}
function syncOpenQueue(){
 if($('queueDialog').open)queueMicrotask(()=>{
   if(!$('queueDialog').open)return;
   const top=$('queueRows').scrollTop;
   paintQueue();$('queueRows').scrollTop=top;
 });
}

// Range markers refer to the audio clock and are independent of lyric offsets.
let abA=null,abB=null;
function paintRange(){
 $('abStart').disabled=!duration;
 $('abEnd').disabled=abA===null||!duration;
 $('abClear').disabled=abA===null;
 $('abStart').setAttribute('aria-pressed',abA!==null);
 $('abEnd').setAttribute('aria-pressed',abB!==null);
 show('abStart',abA===null?'A 시작':'A '+clock(abA));
 show('abEnd',abB===null?'B 종료':'B '+clock(abB));
 const region=$('abRegion');region.hidden=abA===null||!duration;
 if(!region.hidden){
  region.style.left=abA/duration*100+'%';
  region.style.width=((abB??abA)-abA)/duration*100+'%';
 }
}
function clearRange(){
 abA=abB=null;paintRange();
}
function setRangeStart(){
 const t=msNow();
 if(!duration||duration-t<200)return toast('곡이 끝나기 최소 0.2초 전에 시작점을 정하세요.');
 stopLoop();finishFade();dropWarm();abA=t;abB=null;paintRange();
}
function setRangeEnd(){
 if(abA===null)return toast('먼저 시작 지점에서 A를 누르세요.');
 if(msNow()-abA<200)return toast('시작점보다 최소 0.2초 뒤에서 B를 눌러 주세요.');
 abB=msNow();paintRange();seek(abA,true);start();
}
function rangeTick(){
 if(abB!==null&&!audio.paused&&!audio.seeking&&msNow()>=abB)seek(abA,true);
}
function initStudio(){
 configureEQ();configureQueue();paintRange();
 on('abStart',setRangeStart);on('abEnd',setRangeEnd);on('abClear',clearRange);
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.repeat||e.altKey||e.metaKey||e.isComposing||document.querySelector('dialog[open]')||e.target.matches('textarea,input:not([type=range]),select'))return;
  if(e.ctrlKey&&e.code==='KeyE'){e.preventDefault();$('eqQuick').click();return}
  if(mode!=='edit'||e.ctrlKey)return;
  const fn={KeyA:setRangeStart,KeyB:setRangeEnd,KeyX:clearRange}[e.code];
  if(fn){e.preventDefault();fn()}
 },true);
}
