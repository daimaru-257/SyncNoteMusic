'use strict';
// Native scrolling owns momentum. Only the return to the current cue is animated.
let followTimer=0,followFrame=0,controlsTimer=0,lyricsTouched=false;
function cancelReturn(){
 cancelAnimationFrame(followFrame);followFrame=0
}
function stopBrowsing(){
 clearTimeout(followTimer);clearTimeout(controlsTimer);cancelReturn();
 hold=0;lyricsTouched=false;
 $('lines').classList.remove('browsing');$('player').classList.remove('scanning');$('follow').hidden=true
}
function followLyrics(){
 if(mode!=='lyric'||$('player').hidden){stopBrowsing();return}
 const root=$('lines'),start=root.scrollTop;
 stopBrowsing();stopCascade();resetControls();paint(true);
 const target=root.scrollTop,dist=target-start;
 if(Math.abs(dist)<3||quietMotion()||backdrop.eco||document.hidden)return;
 // Both writes occur before the first paint, including the no-active-line case.
 root.scrollTop=start;
 const at=performance.now(),ms=motionTiming(Math.abs(dist)>root.clientHeight*.6?370:280).duration;
 function frame(now){
  if(hold||mode!=='lyric'||$('player').hidden||document.hidden){cancelReturn();return}
  const p=clamp((now-at)/ms,0,1);
  root.scrollTop=start+dist*(1-Math.pow(1-p,3));
  followFrame=p<1?requestAnimationFrame(frame):0
 }
 followFrame=requestAnimationFrame(frame)
}
function renewBrowsing(){
 if(!hold||mode!=='lyric'||$('player').hidden)return;
 hold=Date.now()+5000;clearTimeout(followTimer);
 if(!lyricsTouched)followTimer=setTimeout(()=>{if(hold&&!lyricsTouched)followLyrics()},5000);
 const player=$('player');
 if(musicLayout()&&!immersive&&!quietMotion()&&prefs.hideTransport!==false&&!player.classList.contains('wideLyrics')){
  player.classList.add('scanning');clearTimeout(controlsTimer);
  controlsTimer=setTimeout(()=>player.classList.remove('scanning'),850)
 }
}
function installLyricScroll(){
 const lines=$('lines');
 function browse(){
  if(!doc.rows.length||mode!=='lyric'||$('player').hidden)return;
  stopCascade();hold=Date.now()+5000;
  lines.classList.add('browsing');$('follow').hidden=false;renewBrowsing()
 }
 const passive={passive:true};
 lines.addEventListener('touchstart',()=>{
  lyricsTouched=true;clearTimeout(followTimer);
  if(followFrame)browse()
 },passive);
 for(const kind of ['touchend','touchcancel'])lines.addEventListener(kind,e=>{
  lyricsTouched=!!e.touches?.length;if(!lyricsTouched)renewBrowsing()
 },passive);
 for(const kind of ['touchmove','wheel'])lines.addEventListener(kind,browse,passive);
 lines.addEventListener('scroll',renewBrowsing,passive);
 lines.addEventListener('keydown',e=>{
  if(['PageUp','PageDown','ArrowUp','ArrowDown','Home','End'].includes(e.key))browse()
 });
 click('follow',followLyrics);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopBrowsing()})
}

// Retain only the clicked cover's identity and rectangle, never the old shelf.
let albumSource=null,albumFlight=null;
function endAlbumFlight(){
 if(!albumFlight)return;
 const {tile,movement,fade}=albumFlight;albumFlight=null;
 movement.onfinish=movement.oncancel=null;movement.cancel();fade.cancel();tile.remove()
}
function installAlbumMotion(){
 const shelf=$('shelf');
 shelf.addEventListener('click',e=>{
  endAlbumFlight();
  const cover=e.target.closest('button')?.querySelector('.art');
  if(!cover||!detailLayout()||quietMotion()||prefs.stillCover)return;
  const entry=albumSource={key:cover.dataset.artId,rect:cover.getBoundingClientRect()};
  setTimeout(()=>{if(albumSource===entry)albumSource=null},0)
 },true);
 shelf.addEventListener('pointerdown',endAlbumFlight,{passive:true});
 window.addEventListener('resize',endAlbumFlight)
}
function albumTransition(source,back=false){
 endAlbumFlight();
 if(!source||!detailLayout()||quietMotion()||prefs.stillCover||document.hidden)return;
 const root=$('shelf'),bounds=root.getBoundingClientRect(),from=source.rect;
 const visible=r=>r.width>0&&r.height>0&&r.bottom>bounds.top&&r.top<bounds.bottom&&r.right>bounds.left&&r.left<bounds.right;
 if(!visible(from))return;
 let dest=root.querySelector('.albumHero .art');
 if(back){
  dest=null;let best=Infinity;
  for(const pic of root.querySelectorAll('.art[data-art-id]')){
   if(pic.dataset.artId!==source.key)continue;
   const box=pic.getBoundingClientRect(),d=Math.hypot(box.x-source.x,box.y-source.y);
   if(visible(box)&&d<best){best=d;dest=pic}
  }
 }
 if(!dest||dest.dataset.artId!==source.key)return;
 const to=dest.getBoundingClientRect();if(!visible(to))return;
 const tile=dest.cloneNode(true);tile.removeAttribute('id');tile.inert=true;tile.setAttribute('aria-hidden','true');
 tile.classList.add('flight','recordFlight');
 Object.assign(tile.style,{left:to.x+'px',top:to.y+'px',width:to.width+'px',height:to.height+'px'});
 document.body.append(tile);
 const at='translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px) scale('+(from.width/to.width)+','+(from.height/to.height)+')';
 const opts=motionTiming(back?240:260);
 const movement=tile.animate([{transform:at},{transform:'none'}],opts);
 const fade=dest.animate([{opacity:0},{opacity:0,offset:.86},{opacity:1}],opts);
 albumFlight={tile,movement,fade};movement.onfinish=movement.oncancel=endAlbumFlight
}

// Drag only upcoming rows. The list moves under a stationary finger near an edge.
let queueDrag=null;
function endQueueDrag(commit=false){
 const d=queueDrag;if(!d)return;
 queueDrag=null;cancelAnimationFrame(d.frame);
 if(!d.live)return;
 const {row,rows,root,index,target,handle}=d;
 handle.suppressTap=true;
 const y=row.getBoundingClientRect().top;
 root.classList.remove('previewOrder');row.classList.remove('moving');
 for(const item of rows)item.style.transform='';
 if(commit&&target!==index&&d.current===id&&queue.length===d.keys.length&&d.keys.every((key,i)=>key===queue[i])){
  const next=queue.slice();next.splice(target,0,next.splice(index,1)[0]);
  if(commitOrder(next))pulse(false,false,true)
 }
 const final=Array.from(root.children).find(el=>el.dataset.queueId===d.keys[index]);
 if(final&&!quietMotion()&&!document.hidden){
  const diff=y-final.getBoundingClientRect().top;
  if(Math.abs(diff)>1)final.animate([{transform:'translateY('+diff+'px)'},{transform:'none'}],motionTiming(190))
 }
}
function slideQueue(d){
 const {row,rows,box,root}=d;
 const y=d.y-d.start+box.scrollTop-d.scroll;
 if(!d.live){
  if(Math.abs(y)<6)return;
  d.live=true;row.classList.add('moving');root.classList.add('previewOrder');
  if(!quietMotion())pulse(true)
 }
 // Heights can differ with font size. Use the actual row centers.
 const here=rows.indexOf(row),height=row.offsetHeight;
 const offset=clamp(y,-d.centers[here]+d.centers[0],d.centers.at(-1)-d.centers[here]);
 const mid=d.centers[here]+offset;
 let slot=here;
 while(slot<rows.length-1&&mid>=(d.centers[slot]+d.centers[slot+1])/2)slot++;
 while(slot>0&&mid<(d.centers[slot-1]+d.centers[slot])/2)slot--;
 row.style.transform='translateY('+offset+'px)';
 const target=Number(rows[slot].dataset.queueIndex);
 if(target!==d.target){
  d.target=target;
  rows.forEach((item,i)=>{
   if(i===here)return;
   const move=i>here&&i<=slot?-height:i<here&&i>=slot?height:0;
   item.style.transform=move?'translateY('+move+'px)':''
  })
 }
}
function extendQueueDrag(d){
 const more=d.root.lastElementChild;
 if(!more?.classList.contains('queueMore'))return;
 const last=d.rows.at(-1);
 // Append in place to preserve pointer capture and the transforms of existing rows.
 more.click();
 for(let el=last.nextElementSibling;el?.classList.contains('upRow');el=el.nextElementSibling){
  d.rows.push(el);d.centers.push(el.offsetTop+el.offsetHeight/2)
 }
}
function scrollQueueEdge(d,now){
 if(queueDrag!==d||!d.live)return;
 if(!d.row.isConnected||mode!=='queue'||$('player').hidden||sheetType){endQueueDrag();return}
 const rect=d.box.getBoundingClientRect(),band=Math.min(48,rect.height*.22);
 const speed=clamp((d.y-rect.bottom+band)/band,0,1)-clamp((rect.top+band-d.y)/band,0,1);
 if(speed){
  if(speed>0&&d.box.scrollHeight-d.box.clientHeight-d.box.scrollTop<=d.row.offsetHeight)
   extendQueueDrag(d);
  const before=d.box.scrollTop;
  d.box.scrollTop+=Math.sign(speed)*Math.max(1,Math.abs(speed)*Math.min(34,now-d.tick)*.48);
  if(d.box.scrollTop!==before)slideQueue(d)
 }
 d.tick=now;d.frame=requestAnimationFrame(t=>scrollQueueEdge(d,t))
}
function installQueueHandle(handle,row,index){
 const box=$('upScroll'),root=$('nextTracks');
 handle.addEventListener('click',e=>{
  if(handle.suppressTap&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
  handle.suppressTap=false
 },true);
 handle.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||queueDrag)return;
  handle.suppressTap=false;
  const rows=Array.from(root.querySelectorAll('.upRow'));
  // A second grab can arrive while the previous drop is still settling.
  // Measure layout positions, not animated screen coordinates.
  for(const item of rows)item.getAnimations?.().forEach(effect=>effect.cancel());
  const centers=rows.map(el=>el.offsetTop+el.offsetHeight/2);
  handle.setPointerCapture(e.pointerId);
  queueDrag={pointer:e.pointerId,box,root,rows,row,handle,index,target:index,centers,keys:queue.slice(),
   current:id,start:e.clientY,y:e.clientY,scroll:box.scrollTop,live:false,frame:0}
 };
 handle.onpointermove=e=>{
  const d=queueDrag;if(!d||d.pointer!==e.pointerId||d.handle!==handle)return;
  d.y=e.clientY;slideQueue(d);
  if(d.live&&!d.frame){d.tick=performance.now();d.frame=requestAnimationFrame(t=>scrollQueueEdge(d,t))}
 };
 function finish(e){
  if(queueDrag?.handle===handle&&queueDrag.pointer===e.pointerId)endQueueDrag(e.type==='pointerup')
 }
 handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=finish
}
window.addEventListener('resize',()=>endQueueDrag());
document.addEventListener('visibilitychange',()=>{if(document.hidden)endQueueDrag()});
