'use strict';
// Use each native playback report as the authority. Interpolate only between
// reports, never advancing the player, LRC editor or seek field on a UI clock.
let fillFrame=0, idleTimer=0, queueReturn='cover', recentPlays=[], playingKey='';
const quietMotion=()=>prefs.transitions==='off'||backdrop.limited||!Element.prototype.animate;
const focusLyrics=()=>$('player').classList.contains('reading');
function fillWords(now){
 cancelAnimationFrame(fillFrame);
 const groups=[],smooth=!quietMotion()&&!backdrop.eco;
 for(const index of [...extraPlaying,active]){
  const line=$('lines').children[index];
  if(!line?.classList.contains('active'))continue;
  const row=doc.rows[index];
  const end=row.until??row.end??(cueRow===doc.rows&&cueIndex===active&&cuePlan?cuePlan.start:followingRow(doc,index)?.start)??(lengthMs-doc.adjust-delta);
  for(const span of line.querySelectorAll('[data-start]')){
   const start=+span.dataset.start,next=Number(span.nextElementSibling?.dataset.start);
   const finish=next>start?Math.min(next,end):end;
   const inRange=now>=start&&now<finish;
   span.classList.toggle('sung',now>=start);
   span.classList.toggle('singing',inRange&&smooth);
   if(inRange&&smooth)groups.push({span,start,finish});
   else if(span.style.getPropertyValue('--fill'))span.style.removeProperty('--fill');
  }
 }
 if(!groups.length||$('player').hidden||document.hidden)return;
 const stamp=performance.now();
 function frame(clock){
  const running=playing&&!seeking&&statsReady&&mode==='lyric'&&!document.hidden&&!$('player').hidden;
  const elapsed=running?clamp(clock-stamp,0,180):0;
  for(const {span,start,finish} of groups){
   const amount=clamp((now+elapsed*speed-start)/(finish-start),0,1);
   span.style.setProperty('--fill',(amount*100).toFixed(2)+'%');
  }
  if(running&&elapsed<180)fillFrame=requestAnimationFrame(frame);
 }
 frame(stamp);
}
function alignLyrics(line,force,tapped=false){
 cascadeTo(line,force,tapped);
}
function reading(on){
 if(on===focusLyrics())return;
 const player=$('player');
 // Only expose more of the existing scrolling surface. The text origin never
 // depends on the height or visibility of the playback controls.
 player.classList.toggle('reading',on);
 for(const key of ['transport','translate']){
  const el=$(key);
  el.setAttribute('aria-hidden',String(on));el.toggleAttribute('inert',on);
  el._wake?.cancel();
  if(!on&&!quietMotion()&&!player.hidden&&mode==='lyric'&&!immersive)
   el._wake=el.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],motionTiming(280));
 }
}
function canRead(){
 return playing&&!listening&&!$('player').classList.contains('wideLyrics')&&mode==='lyric'&&!immersive&&!$('player').hidden&&!document.hidden&&!sheetType&&
  !seeking&&!hold&&doc.rows.length&&prefs.hideTransport!==false&&!matchMedia('(orientation:landscape) and (max-height:620px)').matches;
}
function resetControls(){
 clearTimeout(idleTimer);$('player').classList.remove('dimming');reading(false);
 if(canRead())idleTimer=setTimeout(()=>{
  if(!canRead()||$('player').matches(':active')||$('transport').querySelector(':focus-visible'))return;
  if(quietMotion()){reading(true);return}
  $('player').classList.add('dimming');
  idleTimer=setTimeout(()=>{
   $('player').classList.remove('dimming');
   if(canRead())reading(true);
  },235);
 },4500);
}
function stageEvents(){
 const player=$('player');
 // Preserve seeking on text. Blank space between lines only restores the controls.
 let wakeOnly=false;
 player.addEventListener('pointerdown',e=>{
  clearTimeout(idleTimer);player.classList.remove('dimming');
  const line=e.target.closest('#lines button[data-index]');
  wakeOnly=false;
  if(focusLyrics()&&line){
   const walker=document.createTreeWalker(line,NodeFilter.SHOW_TEXT),range=document.createRange();
   wakeOnly=true;
   while(walker.nextNode()){
    range.selectNodeContents(walker.currentNode);
    if([...range.getClientRects()].some(r=>e.clientX>=r.left-4&&e.clientX<=r.right+4&&e.clientY>=r.top-4&&e.clientY<=r.bottom+4)){
     wakeOnly=false;break;
    }
   }
  }
 },{passive:true});
 player.addEventListener('click',e=>{
  if(wakeOnly&&e.detail&&e.target.closest('#lines')){
   e.preventDefault();e.stopPropagation();
  }
  wakeOnly=false;
 },true);
 for(const event of ['pointerup','pointercancel','keydown'])player.addEventListener(event,resetControls);
 installLyricScroll();installAlbumMotion();
 document.addEventListener('visibilitychange',resetControls);
 window.addEventListener('resize',resetControls);
 click('nowInfo',()=>{if(song&&!immersive&&performance.now()>=suppressJumpUntil)jumpMenu(song)});
 click('queue',()=>{
  if(mode==='queue')changeMode(queueReturn);
  else{queueReturn=mode;changeMode('queue')}
 });
 click('queueManage',openQueue);
 click('queueAuto',()=>{
  if(autoContinue){send('continuation');toast('자동 재생 끔');return}
  if(!recordingVisible(song)||song.missing)return toast('보관함에서 이용 가능한 곡을 선택해 주세요.');
  const pool=tracks.filter(t=>inShelf(t)&&!t.missing&&isDemo(t)===isDemo(song));
  if(pool.length<2)return toast('자동 재생에는 두 곡 이상이 필요합니다.');
  send('continuation',{ids:pool.map(t=>t.id===recordingId(id)?id:t.id)});
  toast('목록이 끝나면 '+(isDemo(song)?'체험곡':'보관함의 곡')+'을 이어 듣습니다.'+(repeat?' 반복은 꺼집니다.':''));
 });
 click('queueMix',()=>$('shuffle').click());
 click('queueRepeat',()=>$('repeat').click());
 click('queueClear',()=>{recentPlays=[];drawQueue()});
}
let travel=[],lastPane='',lastKey='',suppressJumpUntil=0;
function endTravel(){
 clearGlide();
 for(const item of travel){item.animation.cancel();if(item.temporary)item.el.remove()}
 travel=[];
}
function animateStage(el,steps,duration=350,temporary=false,timing=motionTiming(duration)){
 const animation=el.animate(steps,timing);
 const item={animation,el,temporary};travel.push(item);
 animation.onfinish=()=>{if(temporary)el.remove();travel=travel.filter(x=>x!==item)};
}
function visibleArt(){return mode==='cover'||$('player').matches('.wideLyrics,.wideQueue')?$('cover'):$('thumb')}
function artFlight(source,dest,ms,timing=motionTiming(ms)){
 if(prefs.stillCover)return;
 const target=dest.getBoundingClientRect();
 if(!source.width||!target.width)return;
 const tile=(dest===$('thumb')?$('cover'):dest).cloneNode(true);tile.removeAttribute('id');tile.setAttribute('aria-hidden','true');tile.tabIndex=-1;
 tile.classList.add('flight');
 Object.assign(tile.style,{left:target.x+'px',top:target.y+'px',width:target.width+'px',height:target.height+'px'});
 document.body.append(tile);
 const start='translate('+(source.x-target.x)+'px,'+(source.y-target.y)+'px) scale('+(source.width/target.width)+','+(source.height/target.height)+')';
 const radius=getComputedStyle(dest).borderTopLeftRadius;
 const initial=dest===$('miniArt')?'4%':'16%';
 animateStage(tile,[{transform:start,borderRadius:initial},{transform:'none',borderRadius:radius}],ms,true,timing);
 animateStage(dest,[{opacity:0},{opacity:0,offset:.94},{opacity:1}],ms,false,timing);
}
function travelView(open,from,rect,canvas){
 const target=open?visibleArt():$('miniArt');
 if(!target.getBoundingClientRect().width)return;
 const clip='inset('+rect.y+'px '+(innerWidth-rect.right)+'px '+(innerHeight-rect.bottom)+'px '+rect.x+'px round 22px)';
 const a={clipPath:clip,opacity:.75},b={clipPath:'inset(0px 0px 0px 0px round 0px)',opacity:1};
 if(!open)document.body.append(canvas);
 animateStage(canvas,open?[a,b]:[b,a],390,!open);
 if(open)animateStage($('player'),[{opacity:0,transform:'translateY(9%)'},{opacity:1,transform:'none'}],390);
 artFlight(from,target,390);
}
function switchPane(name){
 endAlbumFlight();if(name==='library'&&!splitView()){endQueueDrag();stopBrowsing()}
 abortScrub();
 if(name==='library'&&view==='player'&&!splitView()){lastPane=mode;lastKey=id}
 if(view===name||splitView()||immersive||quietMotion()||!song||$('mini').hidden){
  view=name;panes();resetControls();return;
 }
 const open=name==='player',progress=glidePosition(open?0:1);
 const pic=travel.find(t=>t.temporary&&t.el.classList.contains('flight'))?.el||(open?$('miniArt'):visibleArt());
 const from=pic.getBoundingClientRect();
 endTravel();
 if(musicLayout()&&!document.hidden){
  document.body.classList.add('gliding');
  view=name;panes();resetControls();glidePlayer(open,progress,from);return;
 }
 let canvas=$('backdrop');
 if(!open){
  const copy=canvas.cloneNode(false);copy.removeAttribute('id');copy.className='leaving';
  copy.getContext('2d').drawImage(canvas,0,0);canvas=copy;
 }
 const rect=open?$('mini').getBoundingClientRect():null;
 view=name;panes();resetControls();
 travelView(open,from,rect||$('mini').getBoundingClientRect(),canvas);
}
// Only copy visible text into the outgoing layer. Keep controls and the real
// scroll container live, with a single focus target and one copy of each ID.
function outgoingStageText(lyrics){
 const layer=document.createElement('div');
 layer.className='stageFade';layer.setAttribute('aria-hidden','true');layer.inert=true;
 const lines=$('lines'),bounds=lines.getBoundingClientRect(),items=[$('title'),$('artist')];
 if(lyrics&&bounds.height){
  // Use hit testing to start near the visible window even for very long songs.
  let row=null;
  for(const f of [.3,.5,.7]){
   row=document.elementFromPoint(bounds.x+bounds.width*.5,bounds.y+bounds.height*f)?.closest('#lines button[data-index]');
   if(row)break
  }
  if(row){
   while(row.previousElementSibling&&row.getBoundingClientRect().top>bounds.top)row=row.previousElementSibling;
   for(;row&&row.getBoundingClientRect().top<bounds.bottom;row=row.nextElementSibling)items.push(row)
  }
 }
 for(const el of items){
  const b=el.getBoundingClientRect();if(!b.width||!b.height)continue;
  const css=getComputedStyle(el),copy=document.createElement('div');
  const isRow=el.parentElement===lines;
  const text=isRow?[...el.childNodes].filter(n=>n.nodeName!=='SMALL').map(n=>n.textContent).join(''):el.textContent;
  copy.textContent=text;
  Object.assign(copy.style,{position:'absolute',left:b.x+'px',top:b.y+'px',width:b.width+'px',height:b.height+'px',
   font:css.font,lineHeight:css.lineHeight,letterSpacing:css.letterSpacing,color:css.color,opacity:css.opacity,
   textAlign:css.textAlign,padding:css.padding,overflow:'hidden',whiteSpace:css.whiteSpace,textOverflow:'ellipsis',
   overflowWrap:css.overflowWrap,wordBreak:css.wordBreak});
  if(isRow)copy.style.clipPath='inset('+Math.max(0,bounds.top-b.top)+'px 0 '+Math.max(0,b.bottom-bounds.bottom)+'px 0)';
  layer.append(copy);
 }
 return layer;
}
function switchStage(next){
 endQueueDrag();stopBrowsing();
 abortScrub();stopCascade();
 if(mode==='queue'&&next!==mode)rememberUpNext();
 const previous=mode,animate=previous!==next&&!quietMotion()&&!immersive&&!$('player').hidden;
 // Sample the actual in-flight tile before cancellation, including a rapid reversal.
 const inFlight=travel.find(t=>t.temporary&&t.el.classList.contains('flight'))?.el;
 const source=animate?(inFlight||visibleArt()).getBoundingClientRect():null;
 const morph=animate&&musicLayout()&&!listening&&!splitView()&&!prefs.stillCover&&
  ((previous==='cover'&&next==='lyric')||(previous==='lyric'&&next==='cover'));
 const oldControls=morph?$('transport').getBoundingClientRect():null;
 const outgoing=morph&&!inFlight?outgoingStageText(previous==='lyric'):null;
 if(previous!==next)endTravel();
 cancelAnimationFrame(fillFrame);
 mode=next;
 const cover=next==='cover',lyrics=next==='lyric',list=next==='queue';
 const p=$('player');
 p.classList.toggle('lyric',!cover);
 p.classList.toggle('sleeve',cover);
 p.classList.toggle('queueMode',list);
 $('lines').hidden=!lyrics;$('follow').hidden=true;$('stageQueue').hidden=!list;
 for(const [el,value] of [[$('lyricMode'),lyrics],[$('queue'),list]]){
  el.classList.toggle('on',value);el.setAttribute('aria-pressed',value);
 }
 $('cover').setAttribute('aria-label',lyrics?'앨범 표지 보기':'가사 보기');
 $('lyricMode').setAttribute('aria-label',lyrics?'앨범 표지 보기':'가사 보기');
 $('queue').setAttribute('aria-label',list?'대기열 닫기':'대기열');
 hold=0;panes();backdrop.scene(next);resetControls();
 if(list)drawQueue();
 if(morph){
  const factor=prefs.transitions==='fast'?.65:1;
  const ms=Math.round((inFlight?270:350)*factor);
  // The tablet switches between a centered player and a two-column rail.
  // Follow that change without dragging a stationary phone toolbar.
  const nextControls=$('transport').getBoundingClientRect();
  if(oldControls.width&&nextControls.width){
   const dx=oldControls.x-nextControls.x+(oldControls.width-nextControls.width)/2,dy=oldControls.y-nextControls.y;
   if(Math.abs(dx)+Math.abs(dy)>2)animateStage($('transport'),[{translate:dx+'px '+dy+'px'},{translate:'0 0'}],ms,false,{duration:ms,easing:motionEase});
  }
  const fade={duration:ms,easing:'linear'};
  if(outgoing){
   document.body.append(outgoing);
   animateStage(outgoing,[{opacity:1},{opacity:0}],ms,true,{duration:Math.round(145*factor),easing:'ease-out'});
  }
  // Move the sleeve itself. The text fades independently and transport stays still.
  artFlight(source,visibleArt(),ms,{duration:ms,easing:'cubic-bezier(.21,.72,.23,1)'});
  const incoming=[{opacity:0},{opacity:.03,offset:.21},{opacity:.8,offset:.68},{opacity:1}];
  for(const el of [$('nowInfo'),$('heart'),$('more')])animateStage(el,incoming,ms,false,fade);
  if(lyrics){
   animateStage($('lines'),[{opacity:0},{opacity:.06,offset:.2},{opacity:1}],ms,false,fade);
   animateStage($('translate'),incoming,ms,false,fade);
  }
  if(!$('transport').hidden)animateStage($('scrub'),[{opacity:.82},{opacity:.4,offset:.32},{opacity:1}],ms,false,fade);
 }else if(animate){
  const panel=cover?$('visual'):list?$('stageQueue'):$('lines');
  const lateral=listening&&!cover&&previous!=='cover';
  const shift=lateral?'translateX('+(list?'5%':'-5%')+')':'translateY(15px)';
  if(!cover)animateStage(panel,[{opacity:0,transform:shift},{opacity:0,offset:.12},{opacity:1,transform:'none'}],lateral?280:380);
  if(cover||previous==='cover'){
   artFlight(source,visibleArt(),400);
   animateStage($('nowInfo'),[{opacity:.1,transform:cover?'translateY(-16px)':'translateY(16px)'},{opacity:1,transform:'none'}]);
  }
 }
 requestAnimationFrame(()=>paint(true));
}

// Session history follows actual playback, not the order of a shuffled queue.
function notePlaying(){
 if(!playing||!id||playingKey===id)return;
 if(playingKey)recentPlays=[...recentPlays,playingKey].slice(-50);
 playingKey=id;
}
function queueRow(t,index){
 const row=node('div','upRow'),pic=node('i');art(pic,t);
 const play=btn('',()=>{
  if(t.missing)return reconnect(t);
  if(!queue.includes(t.id)){
   const same=k=>recordingId(k)===recordingId(t.id);
   if(queue.some(same)){
    // Switch versions atomically, including the currently playing slot.
    const swap=keys=>playbackKeys(keys.map(k=>same(k)?t.id:k),t.id);
    rememberQueue();
    send('open',{id:t.id,queue:swap(queue),linear:shuffled?swap(linear):[],shuffled});
    return
   }
   const next=queue.slice();next.splice(next.indexOf(id)+1,0,t.id);commitOrder(next);
  }
  send('open',{id:t.id});
 },null,'playRow');
 play.append(pic,desc(t.title,t.artist));row.append(play);
 if(musicLayout())queueChoices(row,t,index);
 if(index>=0){
  const handle=iconBtn('grip','순서 변경',()=>openQueue());
  row.dataset.queueId=t.id;row.dataset.queueIndex=index;
  installQueueHandle(handle,row,index);
  row.append(handle);
 }
 return row;
}
function syncQueueButtons(){
 const mix=$('queueMix'),again=$('queueRepeat');
 $('queueAuto').classList.toggle('lit',autoContinue);
 $('queueAuto').setAttribute('aria-pressed',autoContinue);
 mix.classList.toggle('lit',shuffled);mix.setAttribute('aria-pressed',shuffled);
 again.classList.toggle('lit',repeat>0);icon(again,repeat===2?'one':'repeat',['반복 끔','전체 반복','한 곡 반복'][repeat]);
}
// Remember an intentional departure from the "Up next" heading only for
// the same track and order. History can grow between two visits.
let queueBookmark=null;
function rememberUpNext(){
 const box=$('upScroll');
 if(!box.clientHeight)return;
 const offset=box.scrollTop-box.querySelector('h3').offsetTop;
 queueBookmark=Math.abs(offset)<2?null:{id,order:queue.slice(),offset,shown:$('nextTracks').querySelectorAll('.upRow').length};
}
function drawQueue(keep=false){
 if(mode==='queue')syncQueueButtons();
 if(mode==='queue'&&keep&&queueDrag&&queueDrag.current===id&&queue.length===queueDrag.keys.length&&queueDrag.keys.every((key,i)=>key===queue[i]))return;
 endQueueDrag();
 if(mode!=='queue')return;
 const box=$('upScroll'),heading=box.querySelector('h3');
 const saved=queueBookmark;
 const resume=!keep&&saved&&saved.id===id&&saved.order.length===queue.length&&saved.order.every((key,i)=>key===queue[i]);
 const shown=keep?$('nextTracks').querySelectorAll('.upRow').length:resume?saved.shown:0;
 const pos=keep&&box.dataset.track===id?box.scrollTop-heading.offsetTop:resume?saved.offset:0;
 queueBookmark=null;box.dataset.track=id;
 const history=recentPlays.map(lookup).filter(recordingVisible);
 $('queueClear').hidden=!history.length;$('queueClear').parentElement.hidden=!history.length;
 $('pastTracks').replaceChildren(...history.map(t=>queueRow(t,-1)));
 const root=$('nextTracks'),start=queue.indexOf(id)+1;
 paintQueueTime();root.replaceChildren();$('nextTitle').textContent='다음 곡  ·  '+(queue.length-start);
 let i=start;
 function more(){
  const end=Math.min(i+(i===start?Math.max(50,shown):50),queue.length);
  while(i<end){const t=lookup(queue[i]);if(t)root.append(queueRow(t,i));i++}
  if(i<queue.length){
   const b=btn('더 보기',()=>{b.remove();more()},'down');
   b.classList.add('queueMore');root.append(b);
  }
 }
 more();
 if(start===queue.length)root.append(node('p','',autoContinue&&!sleepAfter?'이 곡이 끝나면 보관함에서 이어 듣습니다.':'다음에 재생할 곡이 없습니다.'));
 // Even a single remaining track must be able to reach the viewport top.
 box.classList.toggle('hasHistory',!!history.length);
 const place=()=>{
  if(mode!=='queue'||!box.clientHeight)return;
  box.style.setProperty('--queue-heading',heading.offsetHeight+'px');
  box.scrollTop=Math.max(0,heading.offsetTop+pos);
 };
 if(box.clientHeight)place();else requestAnimationFrame(place);
}
function songBadge(t,menu=false){
 const badge=node('div','songBadge'),pic=node('i');art(pic,t);
 const names=desc(t.title,t.artist);
 names.append(node('small','',t.album||'앨범 정보 없음'));badge.append(pic,names);
 if(menu){
  const time=node('time','runtime',t.duration>0?short(t.duration):'시간 정보 없음');
  time.setAttribute('aria-label','재생 시간 '+time.textContent);names.append(time);
  const star=iconBtn('star','좋아요',()=>{favorite(t);star.setAttribute('aria-pressed',likedRecording(t.id))});
  star.setAttribute('aria-pressed',likedRecording(t.id));badge.append(star);
 }
 return badge;
}
function jumpMenu(t){
 const box=sheet('보관함에서 보기','jump');
 for(const [kind,title] of [['artist','아티스트로 이동'],['album','앨범으로 이동']]){
  const b=btn('',()=>openDetail(t,kind),null,'action jumpRow'),pic=node('i');art(pic,t);
  b.append(pic,desc(title,t[kind]||'정보 없음'),svg('right'));box.append(b);
 }
}
function openDetail(t,kind){
 const sourceKey=t?.id;t=libraryEntry(t);
 if(!t)return;
 closeSheet();
 const previous=snapshotShelf(),originTab=musicDestination();
 const source=kind==='album'&&albumSource?.key===sourceKey?albumSource:null;
 if(source)previous.coverOrigin={key:t.id,x:source.rect.x,y:source.rect.y};
 // Repeated album/artist links must not grow an unbounded history.
 let cursor=previous;
 for(let n=0;cursor?.inside?.parent;n++,cursor=cursor.inside.parent){
  if(n>=9){cursor.inside.parent=null;break}
 }
 tab=kind==='album'?1:4;
 inside={detail:kind,originTab,name:t[kind]||(kind==='album'?'앨범 정보 없음':'아티스트 정보 없음'),ref:t.id,group:pinGroup(t,kind),parent:previous};
 $('searchbox').hidden=true;$('query').value='';
 chooseView('library');renderLibrary();fadeShelf();albumTransition(source);
}
function exitDetail(){
 const prev=inside?.parent||playlistParent();
 searchListReturn=null;
 if(prev){
  const pic=prev.coverOrigin&&$('shelf').querySelector('.albumHero .art');
  const origin=pic?{...prev.coverOrigin,rect:pic.getBoundingClientRect()}:null;
  restoreShelf(prev);fadeShelf();albumTransition(origin,true);return
 }
 if(inside?.curated){musicGo('library');return}
 if(musicLayout()&&inside?.hub){musicGo('home');return}
 inside=null;
 renderLibrary();if(tab===4&&!inside)send('statistics');
}
function detailReplacement(page){
 const ref=libraryEntry(lookup(page.ref));
 if(ref)return detailTracks(ref,page.detail)[0];
 return page.group&&collection.find(t=>inShelf(t)&&pinGroup(t,page.detail)===page.group)
}
function detailTracks(ref,kind){
 if(!ref)return [];
 const key=albumKey(ref);
 return tracks.filter(t=>inShelf(t)&&isDemo(t)===isDemo(ref)&&(kind==='artist'?t.artist===ref.artist:albumKey(t)===key));
}
function detailPage(root,items,top,expanded=0,side=0,albumOrder=null){
 const kind=inside.detail,artist=kind==='artist',ref=lookup(inside.ref);
 if(!ref){root.append(node('p','empty','보관함에서 곡을 찾을 수 없습니다.'));return}
 root.className='detailPage';
 const hero=node('section','detailHero'+(artist?' musician':'')),pic=node('i');art(pic,ref);
 if(ref.cover&&(!isDemo(ref)||ref.custom))pic.style.backgroundImage='url("art/'+ref.id+'?v='+ref.cover+'")';
 const heading=node('h2','',inside.name);
 if(!artist)hero.classList.add('albumHero');
 hero.append(pic,heading);
 pic.setAttribute('role','button');pic.tabIndex=0;pic.setAttribute('aria-label','표지 확대');
 pic.onclick=()=>zoomArt(ref);pic.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')zoomArt(ref)};
 const pin=iconBtn('pin','홈에 고정',()=>togglePin(ref,kind));
 pin.setAttribute('aria-pressed',!!pinnedRef(ref,kind));pin.className='detailPin';hero.append(pin);
 if(!artist){
  const more=iconBtn('dots','앨범 메뉴',()=>collectionMenu(ref,'album'));more.className='detailMenu';hero.append(more)
 }
 if(!artist)hero.append(btn(ref.artist||'아티스트 정보 없음',()=>openDetail(ref,'artist'),'right','artistLink'));
 const duration=items.reduce((n,t)=>n+(t.duration||0),0);
 hero.append(node('small','',(artist?new Set(items.map(albumKey)).size+'개 앨범 · ':'')+items.length+'곡'+(duration?'  ·  '+Math.floor(duration/60000)+'분 '+Math.floor(duration/1000%60)+'초':'')));
 if(!artist){
  const tags=[...new Set(items.map(t=>t.genre).filter(Boolean))];
  const formats=[...new Set(items.map(t=>formatOf(t).toUpperCase()).filter(Boolean))];
  const bits=[tags.slice(0,2).join(' / '),formats.slice(0,3).join(' · '),'가사 '+lyricSongs(items).length+' / '+items.length+'곡'];
  const badge=btn(bits.filter(Boolean).join('  ·  ')+'  ›',()=>creditsPanel(ref),null,'albumTags');
  badge.setAttribute('aria-label','대표 곡 크레딧과 음질');hero.append(badge);
 }
 const actions=group(hero);
 for(const [key,label,ico] of [['all','재생','play'],['mix','셔플','shuffle']]){
  const b=btn(label,()=>$(key).click(),ico);b.disabled=!items.length;actions.append(b);
 }
 if(artist)hero.append(artistStar(ref));
 if(artist)hero.append(btn('아티스트 정보',()=>artistInfo(ref),'right','artistInfo'));
 if(!artist&&items.length)group(hero).append(btn('트랙 순서',()=>arrangeAlbum(ref),'list'),btn('표지 일괄 적용',()=>coverPanel(detailTracks(ref,'album')),'folder'));
 const modern=detailLayout();
 if(modern)recordHeader(hero,ref,albumOrder||items);
 root.append(hero);
 if(artist){
  const albums=new Map();
  for(const t of items)if(!albums.has(albumKey(t)))albums.set(albumKey(t),t);
  const rail=node('div','albumRail'),all=[...albums.values()];
  const albumLabels=new Map();
  if(items.length)albumOrdering(root,all,ref,albumLabels);
  if(modern){
   rail.classList.add('recordGrid');
   if(prefs.artistAlbumOrder==='title')for(const t of items){
    const k=albumKey(t);
    if(releaseNumber(t.releaseDate)>releaseNumber(albumLabels.get(k)))albumLabels.set(k,t.releaseDate)
   }
  }
  let pos=0;
  function moreAlbums(){
   const end=Math.min(Math.max(pos+24,modern?side:Math.ceil(side/114)+10),all.length);
   while(pos<end){
    const t=all[pos++],card=btn('',()=>openDetail(t,'album')),artwork=node('i');art(artwork,t);
    card.holdMenu=()=>collectionMenu(t,'album');card.append(artwork,node('b','truncate',t.album||'앨범 정보 없음'));
    if(modern){
     const year=albumLabels.get(albumKey(t));
     if(year)card.append(node('small','',String(year).slice(0,4)))
    }else if(prefs.artistAlbumOrder==='date')card.append(node('small','',String(albumLabels.get(albumKey(t))||'날짜 없음').slice(0,10)));
    rail.append(card);
   }
   if(modern)rail.dataset.visible=String(pos);
   if(pos<all.length){const b=btn('더 보기',()=>{b.remove();moreAlbums()},'right');rail.append(b)}
  }
  moreAlbums();
  if(items.length){root.append(rail);if(!modern)rail.scrollLeft=side}
 }
 if(artist||!modern)root.append(node('h3','',artist?'보관함에 있는 곡':'수록곡'));
 const numbers=albumOrder&&items!==albumOrder?new Map(albumOrder.map((t,i)=>[t.id,i])):null;
 if(albumOrder)root.style.setProperty('--number-width',Math.max(18,String(albumOrder.length).length*8+2)+'px');
 else root.style.removeProperty('--number-width');
 let count=0;
 function moreTracks(){
  const tail=modern?root.querySelector('.recordFooter'):null;
  const end=Math.min(Math.max(expanded,count+80),items.length);root.dataset.limit=String(end);
  while(count<end){
   root.insertBefore(artist?row(items[count],items):albumLine(items[count],items,numbers?.get(items[count].id)??count),tail);count++;
  }
  if(count<items.length){const b=btn('곡 더 보기',()=>{b.remove();moreTracks()},'down','action');root.insertBefore(b,tail)}
 }
 moreTracks();
 if(modern&&!artist&&items.length)recordFooter(root,ref,hero);
 if(!items.length)root.append(node('p','empty','검색 결과가 없습니다.'));
 root.scrollTop=top;
}
