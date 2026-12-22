const desktop28={pin:true,size:42,lockText:false,tray:false,resume:true,motion:true,blur:true,autoCheck:false,autoFetch:false,...getPref('desk28',{})};
let compact28=false,floating28=false,saveWhen28=0,prevDesk28='';
const reduce28=matchMedia('(prefers-reduced-motion: reduce)');
function motionAllowed28(){return desktop28.motion&&!reduce28.matches}
function paintWord28(w,time,i){
 if(!motionAllowed28())return;
 if(w.onDesk===undefined)w.onDesk=!!w.node.closest('#desk .lyric');
 if(!w.onDesk)return;
 const end=Number.isFinite(w.end)?w.end:Math.min(doc.rows[i+1]?.start??Infinity,w.time+1200);
 const progress=clamp((time-w.time)/Math.max(1,end-w.time),0,1);
 const value=Math.round(progress*100);
 if(value===w.last28)return;
 w.last28=value;w.node.classList.add('sweep28');
 w.node.style.setProperty('--sweep28',value+'%');
}
function saveSession28(force=false){
 if(restoring35)return;
 if(!nowTrack||showDemo||!desktop28.resume||!duration||listen27)return;
 if(!force&&Date.now()-saveWhen28<1800)return;
 if(!live(deck[step])&&!deck.some(live))return;
 saveWhen28=Date.now();
 writeSession32({current:nowTrack.id,position:audio.ended?0:msNow(),shuffle,repeat:repeatMode});
}
function restorePlan28(state,tracks){
 if(!state||!Array.isArray(state.ordered)||!Array.isArray(state.base))return null;
 const byKey=new Map(tracks.map(t=>[t.id,t])),track=byKey.get(state.current);
 if(!track)return null;
 const select=ids=>[...new Set(ids.map(id=>byKey.get(id)).filter(Boolean))];
 const order=select(state.ordered),base=select(state.base);
 if(!order.includes(track))return null;
 return {track,order,base:base.includes(track)?base:order.slice(),position:Math.max(0,Number(state.position)||0)};
}
function resumeSession28(){
 if(!desktop28.resume)return false;
 const state=expandSession32(getPref('session28',null)),plan=restorePlan28(state,localSongs);
 if(!plan)return false;
 showDemo=false;songs=localSongs;queue=plan.base;deck=plan.order;step=deck.indexOf(plan.track);
 shuffle=!!state.shuffle;repeatMode=[0,1,2].includes(state.repeat)?state.repeat:0;
 drawOrder();showPage(getPref('startHome32',false)?'home':'albums');
 choose(plan.track,false,plan.position,true).then(ok=>{if(ok&&msNow()>=duration)seek(0)});
 return true;
}
function paintDesk28(force=false){
 if(!force&&!compact28&&!floating28&&!window34&&!player34.task)return;
 const ms=msNow(),time=ms-delta-doc.adjust-latency33(),i=activeIndex(doc.rows,time),rows=displayLines();
 const idx=rows.findIndex(r=>r.first<=i&&i<=r.last);
 const active=rows[idx],next=rows[idx+1];
 const silent=breakAt(i,time)||(doc.rows[i]?.end!=null&&time>=doc.rows[i].end);
 const text=silent?(i<0?'♪  전주':'♪  간주'):active?plain(active.text)+(active.partner?' / '+plain(active.partner.text):''):nowTrack?.title||'SyncNote Music';
 const packet={task34:player34.task,window34,mini:compact28,overlay:floating28,pin:desktop28.pin,lockText:desktop28.lockText,size:desktop28.size,tray:desktop28.tray,
  key:nowTrack?.id||'',demo:nowTrack?.demo??-1,title:nowTrack?.title||'SyncNote Music',artist:nowTrack?.artist||'',
  lyric:text||'♪',next:!silent&&config.showSub&&active?.translation?plain(active.translation):plain(next?.text||''),
  position:compact28||window34?Math.round(ms):player34.task?Math.floor(ms/500)*500:0,duration,paused:audio.paused};
 const body=JSON.stringify(packet);
 if(force||prevDesk28!==body)send('desk28:'+body);
 prevDesk28=body;
}
function syncDesk28(){
 $('mini28').setAttribute('aria-pressed',compact28);$('overlay28').setAttribute('aria-pressed',floating28);
 $('miniBtn28').classList.toggle('toggled',compact28);$('overlayBtn28').classList.toggle('toggled',floating28);
 for(const k of Object.keys(desktop28)){
  if(!$(k+'28'))continue;
  if(k==='size')$('size28').value=desktop28.size;else $(k+'28').checked=desktop28[k];
 }
 $('autoFetch28').disabled=!desktop28.autoCheck;
 show('sizeOut28',desktop28.size+' px');
 document.body.classList.toggle('motion28',motionAllowed28());
 document.body.classList.toggle('blur28',desktop28.blur);
 paintDesk28(true);
}
function changeDesk28(action){
 if(action==='window34'){if(window34)pop34();return}
 if(action==='mini')compact28=!compact28;
 else if(action==='overlay')floating28=!floating28;
 else if(action==='pin'||action==='lock'){
  const p=action==='pin'?'pin':'lockText';desktop28[p]=!desktop28[p];storePref('desk28',desktop28);
 }else if(action.startsWith('seek:')){
  if(!beat&&!$('syncMaker').open)seek(duration*Number(action.slice(5))/10000);return;
 }else return handleMedia(({prev:'previoustrack',next:'nexttrack'})[action]||action);
 syncDesk28();
}
function initDesk28(){
 for(const [id,op] of [['mini28','mini'],['miniBtn28','mini'],['overlay28','overlay'],['overlayBtn28','overlay']])on(id,()=>changeDesk28(op));
 for(const k of Object.keys(desktop28)){
   const el=$(k+'28');if(!el)continue;
   el.oninput=()=>{
    desktop28[k]=k==='size'?+el.value:el.checked;
    if(!desktop28.autoCheck)desktop28.autoFetch=false;
    if(!desktop28.resume){localStorage.removeItem('session28');clearOrder32()}
    storePref('desk28',desktop28);syncDesk28();render(true);
   };
 }
 reduce28.addEventListener('change',()=>{syncDesk28();render(true)});
 document.addEventListener('keydown',e=>{
  if(!e.ctrlKey||e.repeat||e.altKey||e.isComposing||document.querySelector('dialog[open]'))return;
  if(e.code==='KeyM'||e.code==='KeyL'&&e.shiftKey){e.preventDefault();changeDesk28(e.code==='KeyM'?'mini':'overlay')}
 },true);
 bridge.addEventListener('message',e=>{if(e.data?.type==='desk28')changeDesk28(e.data.action)});
 setInterval(()=>{paintDesk28();if(!audio.paused)saveSession28()},180);
 window.addEventListener('pagehide',()=>saveSession28(true));
 syncDesk28();
}
