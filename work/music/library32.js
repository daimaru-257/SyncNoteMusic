// Each rescan produces fresh track objects. Weak keys release obsolete search text.
const searchText32=new WeakMap(),sorter32=new Intl.Collator('ko',{numeric:true,sensitivity:'base'});
const initials32=s=>s.replace(/[가-힣]/g,c=>'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((c.charCodeAt(0)-44032)/588)]);
const terms32=q=>q.toLowerCase().normalize('NFC').trim().split(/\s+/).filter(Boolean);
function matches32(t,terms){
 if(!terms.length)return true;
 let value=searchText32.get(t);
 if(!value){
  const full=[t.title,t.artist,t.album,t.albumArtist,t.folderName,t.filename,t.genre,t.format,...(labels35[t.id]||[])].filter(Boolean).join(' ').normalize('NFC').toLowerCase();
  value={full,initials:initials32(full).replace(/[\s\p{P}]/gu,'')};searchText32.set(t,value);
 }
 return terms.every(x=>value.full.includes(x)||(/^[ㄱ-ㅎ]+$/.test(x)&&value.initials.includes(x)));
}
let lastCollection32,byId32;
function lookup32(id){
 if(songs!==lastCollection32||byId32?.size!==songs.length){
  lastCollection32=songs;byId32=new Map(songs.map(t=>[t.id,t]));
 }
 return byId32.get(id);
}
// Keep only the viewport and a few extra rows mounted, preserving native scrollbars.
const views32=new Map();
function releaseView32(box){
 const view=views32.get(box);
 if(view){view.observer.disconnect();box.removeEventListener('scroll',view.onScroll);cancelAnimationFrame(view.frame);views32.delete(box)}
 box.classList.remove('virtual32');
}
function rowsView32(box,values,render,cards=false,after=null){
 const top=box.scrollTop;
 releaseView32(box);box.replaceChildren();
 const create=i=>{
  const node=render(values[i],i);node.dataset.pos32=i;
  return node;
 };
 if(values.length<=144){
  const batch=document.createDocumentFragment();
  for(let i=0;i<values.length;i++)batch.append(create(i));
  box.append(batch);box.scrollTop=top;after?.();return;
 }
 const layer=make('div','layer32','');
 box.classList.add('virtual32');box.append(layer);
 const v={cols:1,pitch:64,start:-1,end:-1,rows:new Map(),frame:0,layer};
 views32.set(box,v);
 function measure(){
  if(!box.clientWidth)return;
  const style=getComputedStyle(box),gap=parseFloat(style.columnGap)||0;
  const cols=cards?Math.max(1,style.gridTemplateColumns.split(' ').length):1;
  const width=(layer.clientWidth-gap*(cols-1))/cols;
  const height=cards?Math.round(width)+Math.ceil(parseFloat(style.fontSize)*3.15)+12:
   box.id==='shelf'?Math.ceil(clamp(innerWidth*.04,44,60))+20:box.id==='queueRows'?62:56;
  const pitch=height+(parseFloat(style.rowGap)||0);
  if(width===v.width&&pitch===v.pitch&&cols===v.cols)return;
  const anchor=Math.floor(box.scrollTop/v.pitch)*v.cols;
  Object.assign(v,{width,height,pitch,cols,gap,start:-1});
  layer.style.height=Math.ceil(values.length/cols)*pitch+'px';
  box.scrollTop=Math.floor(anchor/cols)*pitch;
 }
 function paint(){
  if(views32.get(box)!==v||!box.clientWidth)return;
  const start=Math.max(0,Math.floor(box.scrollTop/v.pitch)-4)*v.cols;
  const end=Math.min(values.length,(Math.ceil((box.scrollTop+box.clientHeight)/v.pitch)+5)*v.cols);
  if(start===v.start&&end===v.end)return;
  v.start=start;v.end=end;
  for(const [i,el] of v.rows)if((i<start||i>=end)&&!el.classList.contains('dragging')){
   el.remove();v.rows.delete(i);
  }
  let last=null;
  for(let i=end-1;i>=start;i--){
   let el=v.rows.get(i);
   if(!el){el=create(i);v.rows.set(i,el);layer.insertBefore(el,last)}
   el.style.top=Math.floor(i/v.cols)*v.pitch+'px';
   el.style.left=(i%v.cols)*(v.width+v.gap)+'px';
   el.style.width=Math.max(0,v.width)+'px';el.style.height=v.height+'px';
   last=el;
  }
  after?.();
 }
 v.jump=(i,center)=>{
  const y=Math.floor(i/v.cols)*v.pitch;
  if(center)box.scrollTop=y-(box.clientHeight-v.height)/2;
  else if(y<box.scrollTop)box.scrollTop=y;
  else if(y+v.height>box.scrollTop+box.clientHeight)box.scrollTop=y+v.height-box.clientHeight;
  paint();return v.rows.get(i);
 };
 v.onScroll=()=>{if(!v.frame)v.frame=requestAnimationFrame(()=>{v.frame=0;paint()})};
 v.observer=new ResizeObserver(()=>{measure();paint()});
 v.observer.observe(box);box.addEventListener('scroll',v.onScroll,{passive:true});
 measure();box.scrollTop=top;paint();
}
function jumpRow32(box,index,center=false){
 if(index==null||index<0)return;
 const v=views32.get(box);if(v)return v.jump(index,center);
 const row=box.children[index];row?.scrollIntoView({block:center?'center':'nearest'});return row;
}
function locate32(){
 if(!nowTrack)return;
 switchTo('library');showPage('songs');const i=listing.findIndex(live);
 if(i<0)return toast('현재 곡은 숨김 상태입니다. 중복 관리에서 복원할 수 있습니다.');
 const entry=jumpRow32($('shelf'),i,true);
 entry?.querySelector('.entryMain')?.focus({preventScroll:true});
 if(entry&&motionAllowed28())entry.animate([{background:'var(--tint)'},{background:'transparent'}],{duration:1200});
}
let sessionDeck32=null,sessionBase32=null,sessionKey32='',sessionError32=false;
function writeSession32(state){
 if(deck.length<=144){
  storePref('session28',{...state,ordered:deck.map(t=>t.id),base:queue.map(t=>t.id)});
  if(sessionKey32||localStorage.getItem('queue32'))clearOrder32();
  return;
 }
 try{
  if(sessionDeck32!==deck||sessionBase32!==queue){
   const key=Date.now()+'-'+performance.now();
   const index=new Map(deck.map((t,i)=>[t.id,i]));
   const base=queue.map(t=>index.get(t.id)??t.id);
   localStorage.setItem('queue32',JSON.stringify({key,ordered:deck.map(t=>t.id),base}));
   sessionDeck32=deck;sessionBase32=queue;sessionKey32=key;
  }
  localStorage.setItem('session28',JSON.stringify({...state,key:sessionKey32}));
  sessionError32=false;
 }catch{
  if(!sessionError32)toast('저장 공간이 부족해 긴 대기열을 복원할 수 없습니다.');
  sessionError32=true;
 }
}
function clearOrder32(){localStorage.removeItem('queue32');sessionDeck32=sessionBase32=null;sessionKey32=''}
function expandSession32(state){
 if(!state?.key)return state;
 const order=getPref('queue32',null);
 if(order?.key!==state.key||!Array.isArray(order.ordered)||!Array.isArray(order.base))return null;
 return {...state,ordered:order.ordered,base:order.base.map(x=>typeof x==='number'?order.ordered[x]:x)};
}
function setupLibrary32(){
 const input=$('search');let frame=0;
 const update=()=>{input.delay35=0;frame=0;$('shelf').scrollTop=0;fill()};
 input.oninput=()=>{
  if(frame)cancelAnimationFrame(frame);clearTimeout(input.delay35);
  if(songs.length<144)update();else if(songs.length>=10000)input.delay35=setTimeout(update,110);else frame=requestAnimationFrame(update);
 };
 input.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'){
   if(input.delay35){clearTimeout(input.delay35);input.delay35=0;update()}else if(frame){cancelAnimationFrame(frame);update()}
   document.body.classList.remove('openSide');
   if(input.value.trim()&&listing.length===1)playItem(listing[0],listing);
  }
 };
 for(const id of ['shelf','queueRows']){
  const box=$(id);
  box.addEventListener('keydown',e=>{
   if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)||e.ctrlKey||e.altKey)return;
   const row=e.target.closest('[data-pos32]');if(!row)return;
   const n=id==='shelf'?visibleCount32:deck.length,cols=views32.get(box)?.cols||(box.classList.contains('cards')?getComputedStyle(box).gridTemplateColumns.split(' ').length:1);
   const i=e.key==='Home'?0:e.key==='End'?n-1:clamp(+row.dataset.pos32+(e.key==='ArrowDown'?cols:-cols),0,n-1);
   e.preventDefault();jumpRow32(box,i)?.querySelector('.entryMain,.qPlay')?.focus({preventScroll:true});
  });
 }
 $('queueDialog').addEventListener('close',()=>{if(!$('queueDialog').open){releaseView32($('queueRows'));$('queueRows').replaceChildren()}});
}
let visibleCount32=0;
