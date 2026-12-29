'use strict';
const motionEase='cubic-bezier(.22,.78,.21,1)';
function motionTiming(ms){
 const base=ms<=245?180:ms<=330?260:360;
 return {duration:quietMotion()?0:Math.round(base*(prefs.transitions==='fast'?.65:1)),easing:motionEase}
}
function revealPane(el){
 el._reveal?.cancel();
 if(quietMotion()||document.hidden)return;
 el._reveal=el.animate([{opacity:.55,transform:'translateY(7px)'},{opacity:1,transform:'none'}],motionTiming(205));
}
// A battery-only restriction can still afford a short, compositor-only scroll.
function lyricSlideEnabled(){
 return prefs.transitions!=='off'&&!backdrop.reduceLyrics&&!!Element.prototype.animate&&!document.hidden;
}
function syncMotion(hidden=false){
 const body=document.body;
 body.dataset.speed=quietMotion()?'off':prefs.transitions||'normal';
 body.style.setProperty('--motion',motionTiming(260).duration+'ms');
 body.style.setProperty('--ease',motionEase);
 if(quietMotion()||hidden){
  resetPlaybackFeedback();endTravel();endAlbumFlight();endQueueDrag();if(hidden||!lyricSlideEnabled())stopCascade();resetMenuMotion();$('musicNav').clearPress?.();
  for(const el of [$('shelf'),$('content'),$('transport')])el.getAnimations?.().forEach(a=>a.cancel());
  for(const a of coverChanges)a.cancel();
  coverChanges=[];document.querySelectorAll('.retiringArt').forEach(el=>el.remove());
 }
}
function pulse(tick=false,preview=false,confirm=false){
 if(prefs.haptics!==false&&window.Android)send('haptic',{tick:tick||prefs.feedback==='gentle',preview,confirm});
}
document.addEventListener('click',e=>{
 if(!e.isTrusted||!e.detail||!e.target.closest)return;
 const b=e.target.closest('#tabs button,#mini button,#controls button,.tools button,#library header button,#more,#listen,#fold,#up,#library .shelfCard');
 if(!b||b.disabled)return;
 const confirm=b.matches('#play,#miniPlay,#next,#prev,#miniNext,#miniPrev');
 pulse(!confirm,false,confirm)
},true);
function refreshMotionStatus(){
 const el=$('motionStatus');if(!el)return;
 const s=backdrop.status();
 el.textContent=[s.power,'배경 '+s.label,backdrop.limited?(lyricSlideEnabled()?'가사만 가볍게 이동':'화면 전환 효과 꺼짐'):s.paused?'정지 중 효과 없음':''].filter(Boolean).join('   ·   ');
}
function motionPanel(){
 const box=sheet('모션과 제스처','motion');
 const status=node('div','motionStatus');status.id='motionStatus';status.setAttribute('role','status');box.append(status);
 const grid=node('div','motionGrid');box.append(grid);
 function options(key,title,values,selected,save){
  const card=node('section','motionGroup');grid.append(card);
  card.append(node('h3','',title));
  const g=group(card);g.id='setting-'+key;g.setAttribute('role','group');g.setAttribute('aria-label',title);
  for(const [value,label] of values){
   const b=btn(label,()=>{
    if(!saveAppearance(save?save(value):{[key]:value}))return;
    for(const n of g.children){
     n.setAttribute('aria-pressed',n===b);n.classList.toggle('on',n===b)
    }
    if(key==='transitions')revealPane(status);
    if(key==='feedback')showFeedback();
    pulse(false,false,true)
   },null,value===selected?'on':'');
   b.setAttribute('aria-pressed',value===selected);g.append(b)
  }
 }
 options('transitions','화면 전환',[['normal','기본'],['fast','빠르게'],['off','끄기']],prefs.transitions||'normal');
 options('feedback','터치 진동',[['normal','기본'],['gentle','가볍게'],['off','끄기']],prefs.haptics===false?'off':prefs.feedback||'normal',v=>{
  return v==='off'?{haptics:false}:{haptics:true,feedback:v}
 });
 options('backgroundMotion','앨범 배경 움직임',[['auto','기본'],['eco','절약'],['off','끄기']],prefs.backgroundMotion||'auto');
 options('idleMotion','일시정지 중 배경',[ [true,'천천히 움직임'],[false,'정지'] ],prefs.idleMotion!==false);
 options('autoEco','전원 분리 시 자동 절약',[ [0,'끔'],[20,'20%'],[30,'30%'],[50,'50%'] ],prefs.autoEco??20);
 const test=btn('터치 진동 확인',()=>{test.textContent='확인 중…';pulse(false,true,true)},null,'feedbackTest');
 test.id='feedbackTest';test.setAttribute('aria-live','polite');grid.append(test);
 function showFeedback(){
  test.disabled=prefs.haptics===false;test.textContent=test.disabled?'터치 진동 꺼짐':'터치 진동 확인'
 }
 box.append(node('p','','배터리가 선택한 잔량 이하이면 기본 배경을 절약 모드로 바꿉니다. 절약 중에는 재생할 때만 배경이 느리게 움직입니다. 기기 절전 또는 동작 줄이기가 우선합니다.'));
 const rows=settingsSection(box,'표지와 배경');
 settingFlag(rows,'stillCover','표지 움직임 끄기','표지 확대와 곡 전환 애니메이션을 줄입니다.');
 settingFlag(rows,'slowBackground','배경 속도 낮추기','기본 속도의 35%로 움직입니다. 절전 설정이 우선합니다.');
 settingFlag(rows,'gestures','표지 제스처','표지를 좌우로 밀어 곡을 바꿉니다.',true);
 box.append(node('p','prefFoot','미니 플레이어를 위로 밀어 열고 곡 정보를 아래로 밀어 접을 수 있습니다. 진행 막대를 잡고 위로 올릴수록 세밀하게 탐색합니다. 앨범 표지를 왼쪽으로 밀면 다음 곡, 오른쪽으로 밀면 이전 곡을 재생합니다. 위로 밀면 전체 화면 가사, 아래로 밀면 일반 화면에서는 재생 또는 일시 정지하고, 전체 화면 감상 중에는 화면을 접습니다. 한 번 누르면 가사가 열립니다.'));
 showFeedback();refreshMotionStatus()
}
function layoutPlayer(){
 if($('player').hidden&&document.body.classList.contains('gliding'))return;
 const player=$('player');
 const tall=player.clientWidth>=650&&player.clientHeight>player.clientWidth*1.08;
 const wide=!listening&&!tall&&!immersive&&!player.hidden&&player.clientWidth>=710&&player.clientHeight>=600;
 player.classList.toggle('portraitTablet',tall&&!immersive&&!listening);
 player.classList.toggle('readColumn',prefs.readColumn===true&&mode==='lyric'&&!immersive);
 player.classList.toggle('wideLyrics',wide&&mode==='lyric'&&!prefs.readColumn);
 player.classList.toggle('wideQueue',wide&&mode==='queue'&&!detailLayout());
 player.classList.toggle('noDepth',prefs.lyricDepth===false||quietMotion()||backdrop.eco);
}
let coverID='',coverChanges=[];
function transitionArt(track){
 const key=[track.id,track.custom,track.cover,track.demo].join(':');
 if(key===coverID)return;
 for(const a of coverChanges)a.cancel();
 coverChanges=[];
 const moving=coverID&&!prefs.stillCover&&!quietMotion()&&!document.hidden;
 coverID=key;
 for(const k of ['cover','miniArt','thumb']){
  const el=$(k),rect=moving&&el.getBoundingClientRect(),old=rect?.width?el.cloneNode(true):null;
  art(el,track);
  if(!old)continue;
  old.removeAttribute('id');old.setAttribute('aria-hidden','true');old.tabIndex=-1;
  old.classList.add('retiringArt');
  Object.assign(old.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',borderRadius:getComputedStyle(el).borderRadius});
  document.body.append(old);
  const opts=motionTiming(390);
  const fade=old.animate([{opacity:1},{opacity:0,transform:'translateX(-5%) scale(.94)'}],opts);
  fade.onfinish=fade.oncancel=()=>old.remove();
  coverChanges.push(fade,el.animate([{opacity:.1,transform:'translateX(4%) scale(.95)'},{opacity:1,transform:'none'}],opts));
 }
}
let cascade=[],depthNodes=[],lyricPress=null,lyricWipe=null;
// Recover after a visibility change even when the native clock is paused
// and the active row number therefore never changes.
let lyricAway=false,lyricRestore=0;
function lyricVisibility(visible){
 if(!visible){
  lyricAway=true;cancelAnimationFrame(lyricRestore);lyricRestore=0;
  stopBrowsing();stopCascade();return;
 }
 if(!lyricAway||document.hidden)return;
 lyricAway=false;
 lyricRestore=requestAnimationFrame(()=>{
  lyricRestore=0;lyricZoom=0;applySongStyle();
  if(mode==='lyric'&&!$('player').hidden&&!hold&&!seeking&&!lyricsTouched)paint(true);
 });
}
let nextBoundaryKey='',boundaryTime=-1;
function requestLyricBoundary(now){
 if(!playing||seeking||now<boundaryTime||now-boundaryTime>780)nextBoundaryKey='';
 boundaryTime=now;
 if(!window.Android?.cueAt||!playing||seeking||hold||mode!=='lyric'||$('player').hidden||document.hidden||
    !doc.rows.length||lyricAway)return;
 const row=doc.rows[activeIndex(doc.rows,now)+1];if(!row)return;
 const ahead=(row.start-now)/Math.max(.1,speed||1);
 if(ahead>470||ahead<=0)return;
 const ms=Math.round(playbackTime(row.start+doc.adjust+delta));
 const key=id+'@'+ms;
 if(key!==nextBoundaryKey){nextBoundaryKey=key;Android.cueAt(ms)}
}
let pressureUntil=0,pressureFrame=0,pressureTimer=0;
function lyricBudgetLimited(){return pressureUntil>performance.now()}
function monitorLyricBudget(){
 if(pressureFrame||!playing||mode!=='lyric'||document.hidden||$('player').hidden)return;
 const start=performance.now();
 let count=0,slow=0,prev=start;
 function sample(now){
  pressureFrame=0;
  if(!playing||mode!=='lyric'||document.hidden||$('player').hidden)return;
  if(now-prev>62)slow++;
  prev=now;
  if(slow>=2){
   pressureUntil=performance.now()+8000;document.body.classList.add('lyricLight');
   clearTimeout(pressureTimer);
   pressureTimer=setTimeout(()=>document.body.classList.remove('lyricLight'),8050);return;
  }
  if(++count<12){pressureFrame=requestAnimationFrame(sample);return}
  if(!lyricBudgetLimited())document.body.classList.remove('lyricLight');
 }
 pressureFrame=requestAnimationFrame(sample);
}
function highlightRow(line,tapped){
 if(lyricBudgetLimited()||!line||!lyricSlideEnabled()||backdrop.eco||backdrop.limited||document.body.classList.contains('contrast')||
    line.matches('.cloze,.timed')||line.querySelector('[data-start]')||!CSS.supports('mask-position','0% 0%'))return;
 // Word-synced rows retain their author-supplied clock. Untimed words brighten once per line.
 const reverse=getComputedStyle(line).direction==='rtl';
 const mask='linear-gradient('+(reverse?'270':'90')+'deg,#000 39%,#0007 59%)';
 const frame=x=>({maskImage:mask,maskSize:'260% 100%',maskPosition:x+'% 0%',maskRepeat:'no-repeat'});
 const rate=(prefs.transitions==='fast'?.67:1)/Math.sqrt(Math.max(1,speed||1));
 lyricWipe=line.animate([frame(reverse?0:100),frame(reverse?100:0)],{
  duration:Math.round((displayEnabled('Flow')?(tapped?220:375):(tapped?310:540))*rate),delay:Math.round((tapped?0:displayEnabled('Flow')?30:95)*rate),
  fill:'backwards',easing:'cubic-bezier(.28,.1,.3,1)'});
 lyricWipe.onfinish=e=>{if(lyricWipe===e.target)lyricWipe=null};
}
function stopCascade(){
 cancelReturn();lyricWipe?.cancel();lyricWipe=null;lyricPress?.cancel();lyricPress=null;
 for(const a of cascade)a.cancel();
 cascade=[];
}
function lyricsDepth(i){
 const root=$('lines');
 root.classList.toggle('browsing',!!hold);
 for(const b of depthNodes)b.removeAttribute('data-depth');
 depthNodes=[];
 if(i<0)return;
 const first=i>0&&root.children[i-1]?.classList.contains('active')?i-1:i;
 for(let n=Math.max(0,first-2);n<=Math.min(i+2,root.childElementCount-1);n++){
  const b=root.children[n];if(b.classList.contains('active'))continue;
  b.dataset.depth=n<first?first-n:n-i;depthNodes.push(b);
 }
}
function cascadeTo(line,force,tapped=false){
 const root=$('lines'),player=$('player');
 // Sample interrupted rows before disposing of their transforms. Never base a new
 // scroll target on the previous cascade's animated rectangle.
 const carry=new Map();
 if(!force)for(const a of cascade){
  const row=a.effect.target;
  if(row.isConnected&&a.playState!=='finished')carry.set(row,row.getBoundingClientRect().top);
 }
 stopCascade();
 const bounds=root.getBoundingClientRect(),prev=root.scrollTop;
 if(!bounds.height)return;
 const anchor=immersive?bounds.height*.36:listening?bounds.height*.38:
  player.classList.contains('wideLyrics')?bounds.height*.39:
  Math.min(player.clientHeight*.126,bounds.height*.29);
 const target=Math.max(0,prev+line.getBoundingClientRect().top-bounds.top-anchor);
 // On a saturated renderer, let WebView animate one native scroll instead of
 // rasterizing a separate moving surface for every visible row.
 if(!force&&!tapped&&!hold&&!seeking&&lyricBudgetLimited()&&lyricSlideEnabled()&&
    Math.abs(target-prev)>2&&Math.abs(target-prev)<bounds.height&&root.scrollTo){
  monitorLyricBudget();root.scrollTo({top:target,behavior:'smooth'});return;
 }
 root.scrollTop=target;
 const dy=root.scrollTop-prev;
 if(force||!lyricSlideEnabled()||hold||seeking)return;
 if(tapped){
  // Even a tap on the already aligned row has a visible response.
  lyricPress=line.animate([{backgroundColor:'#ffffff29'},{backgroundColor:'#ffffff00'}],
    {duration:prefs.transitions==='fast'?160:280,easing:'ease-out'});
  lyricPress.onfinish=e=>{if(lyricPress===e.target)lyricPress=null}
 }
 monitorLyricBudget();
 if(Math.abs(dy)>=2||tapped)highlightRow(line,tapped);
 const distant=Math.abs(dy)>bounds.height*1.2;
 if(distant&&!displayEnabled('Flow'))return;
 // A remote seek should hint at direction without flying through off-screen rows.
 const travelY=distant?Math.sign(dy)*Math.min(56,bounds.height*.16):dy;
 if(Math.abs(dy)<2&&!carry.size)return;
 const index=Number(line.dataset.index),moves=[];
 // Measure the real distance, including pronunciation, translations and line wraps.
 // The lead row moves first. Keep the lag bounded even on a tablet.
 const light=backdrop.eco||backdrop.limited||lyricBudgetLimited();
 const rate=(prefs.transitions==='fast'?.66:1)/Math.sqrt(Math.max(1,speed||1));
 const flow=displayEnabled('Flow'),gap=doc.rows[index+1]?.start-doc.rows[index]?.start;
 const ceiling=gap>0?Math.max(80,gap*.72/Math.max(1,speed||1)):Infinity;
 const duration=flow?Math.round(Math.min(ceiling,(tapped?300:light?310:355)*rate)):
  Math.round(clamp(280+Math.abs(dy)*.78,310,light?330:410)*rate);
 backdrop.deferLyricFrame(duration);
 const beat=flow?Math.min(light?9:16,duration*.05):duration*(light?.03:.038);
 const separate='translate' in line.style;
 // Walk out from the anchor, stopping at the first row outside both
 // viewports. Read all geometry before starting any compositor work.
 const count=root.childElementCount;
 for(const step of [-1,1]){
  for(let i=step<0?index-1:index;i>=0&&i<count;i+=step){
   const item=root.children[i],rect=item.getBoundingClientRect();
   const shift=!distant&&carry.has(item)?carry.get(item)-rect.top:travelY;
   if(step>0&&Math.min(rect.top,rect.top+shift)>bounds.bottom||
      step<0&&Math.max(rect.bottom,rect.bottom+shift)<bounds.top)break;
   if(Math.abs(shift)<.5)continue;
   // Never freeze a moving line to reapply the stagger during a rapid cue.
   const delay=carry.size?0:flow?clamp((i-index)*Math.sign(dy),0,2)*beat:clamp((tapped?0:1)+(i-index)*Math.sign(dy),0,5)*beat;
   moves.push({item,shift,delay});
  }
 }
 moves.sort((a,b)=>a.delay-b.delay);
 for(const {item,shift,delay} of moves){
  // Individual translate is applied outside the emphasis scale, so a wrapped
  // row starts at its exact previous position even when it was interrupted.
  const from=separate?{translate:'0 '+shift+'px'}:{transform:'translateY('+shift+'px)'};
  const to=separate?{translate:'0 0'}:{transform:'translateY(0)'};
  if(!carry.size&&light&&item.classList.contains('active')&&!document.body.classList.contains('contrast')){
   from.opacity=.58;to.opacity=1;
  }
  const anim=item.animate([from,to],{duration,delay,fill:'backwards',easing:carry.size?'cubic-bezier(.21,.52,.25,1)':'cubic-bezier(.19,.48,.23,1)'});
  cascade.push(anim);
  anim.onfinish=()=>{const n=cascade.indexOf(anim);if(n>=0)cascade.splice(n,1)};
 }
}
// No vocal detection. Explicit ends and blank timestamps take precedence;
// unmarked long LRC intervals use a conservative visual cue only.
function cueWindow(rows,at){
 const i=activeIndex(rows,at),row=rows[i],next=rows[i+1];
 if(!next)return null;
 let start=0;
 if(row){
  if(row.until!=null||row.end!=null)start=row.latestEnd??row.until??row.end;
  else if(!plain(row.text).replace(/[|♪♫…·.\s]/g,''))start=row.start;
  else{
   if(next.start-row.start<10000)return null;
   start=row.start+5500;
   for(const m of row.text.matchAll(wordPattern)){
    const t=parseTime(m[1]);if(Number.isFinite(t))start=Math.max(start,t+1800);
   }
  }
 }
  start=Math.max(start,row?.latestEnd??0);
 for(const n of row?.others||[])start=Math.max(start,rows[n].until??rows[n].end??0);
 return next.start-start>=3000&&at>=start&&at<next.start?{start,end:next.start}:null;
}
let cueRow=null,cuePlan=null,cueIndex=-2;
function showInterlude(now){
 const box=$('interlude'),rows=doc.rows,root=$('lines');
 function hide(){box.hidden=true;root.classList.remove('inGap')}
 if(!rows.length||prefs.cues===false||mode!=='lyric'||$('player').hidden||hold||seeking||document.hidden){hide();return}
 const n=activeIndex(rows,now);
 if(rows!==cueRow||n!==cueIndex){
  cueRow=rows;cueIndex=n;
  cuePlan=rows[n+1]?cueWindow(rows,rows[n+1].start-1):null;
 }
 const gap=cuePlan;
 if(!gap||now<gap.start||now>=gap.end){hide();return}
 if(box.hidden||box._origin!==root.offsetTop){
  box._origin=root.offsetTop;
  box.style.setProperty('--cue-top',box._origin+'px');
 }
 root.classList.add('inGap');box.hidden=false;
 const progress=clamp((now-gap.start)/(gap.end-gap.start),0,1);
 const left=Math.ceil((gap.end-now)/1000),stage=Math.min(2,Math.floor(3*progress));
 // Use the player's clock for each dot so pausing and seeking never drift.
 for(let i=0;i<3;i++){
  const p=clamp(progress*3-i,0,1),dot=box.children[i];
  dot.style.setProperty('--level',(.35+.65*p).toFixed(3));
  dot.style.setProperty('--rise',(-4*Math.sin(Math.PI*p)).toFixed(2)+'px');
  dot.style.setProperty('--size',(1+.34*Math.sin(Math.PI*p)).toFixed(3));
 }
 box.classList.toggle('pulse',playing&&!quietMotion()&&!backdrop.eco);
 if(box.dataset.left!==String(left)){
  box.dataset.left=left;box.lastElementChild.textContent=short(left*1000);
  box.setAttribute('aria-label','다음 가사까지 '+left+'초');
 }
 box.dataset.stage=stage;
}
let scrub=null,previewPosition=0;
function abortScrub(){
 if(!scrub&&!seeking)return;
 $('scrubTip').style.left='';
 scrub=null;seeking=false;$('scrub').classList.remove('scrubbing');$('scrubTip').hidden=true;
}
function precision(distance){return distance>=103?12:distance>=45?4:1}
function previewSeek(ms,scale){
 const seekBar=$('seek'),tip=$('scrubTip');
 seeking=true;previewPosition=ms;
 if(mode==='queue'||sheetType==='queue')paintQueueTime();
 seekBar.value=Math.round(ms/Math.max(1,lengthMs)*10000);
 seekBar.style.setProperty('--pct',seekBar.value/100+'%');
 $('elapsed').textContent=short(ms);$('duration').textContent=remainingLabel(ms);
 $('scrub').classList.add('scrubbing');tip.hidden=false;
 const at=sourceTime(displayTime(ms)),index=paintsAt(doc,at).at(-1)??-1,line=doc.rows[index];
 const caption=index>=0&&index===hiddenLine&&!revealed?'•••':line&&(line.end==null||at<line.end)?lineText(line.text):'';
 tip.firstElementChild.textContent=clock(ms,true)+(scale>1?'　1/'+scale+'×':'');
 tip.lastElementChild.textContent=caption||(scale===1?'위로 밀어 정밀 탐색':'정밀 탐색');
 const width=scrub?.width||seekBar.clientWidth;
 const inset=Math.min(width/2,99);
 tip.style.left=clamp(width*ms/Math.max(1,lengthMs),inset,width-inset)+'px';
 seekBar.setAttribute('aria-valuetext',clock(ms,true));
}
function finishSeek(ms){
 abortScrub();seekResult(ms);pulse();resetControls();
}
function installScrub(){
 const pad=$('scrubPad'),range=$('seek');
 const move=e=>{
  if(!scrub||scrub.pointer!==e.pointerId)return;
  const d=scrub,scale=precision(d.y-e.clientY);
  const next=clamp(d.value+(e.clientX-d.x)*lengthMs/(scale*d.width),0,lengthMs);
  if(scale!==d.scale||Math.floor(next/10000)!==Math.floor(d.value/10000))pulse(true);
  d.x=e.clientX;d.value=next;d.scale=scale;previewSeek(Math.round(next),scale);
 };
 pad.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.isPrimary===false||!lengthMs||!id||scrub)return;
  const rect=range.getBoundingClientRect();
  if(!rect.width)return;
  e.preventDefault();pad.setPointerCapture(e.pointerId);
  const value=clamp((e.clientX-rect.left)/rect.width,0,1)*lengthMs;
  scrub={x:e.clientX,y:e.clientY,pointer:e.pointerId,width:rect.width,value,scale:1};
  previewSeek(Math.round(value),1);pulse(true);
 });
 pad.addEventListener('pointermove',move);
 pad.addEventListener('pointerup',e=>{
  if(!scrub||scrub.pointer!==e.pointerId)return;
  move(e);finishSeek(Math.round(scrub.value));
 });
 function cancel(e){
  if(scrub&&e?.pointerId!=null&&e.pointerId!==scrub.pointer)return;
  if(scrub||seeking){abortScrub();paint(true);resetControls()}
 }
 for(const event of ['pointercancel','lostpointercapture'])pad.addEventListener(event,cancel);
 document.addEventListener('visibilitychange',cancel);window.addEventListener('resize',cancel);
 range.oninput=()=>previewSeek(Math.round(lengthMs*range.value/10000),1);
 range.onchange=()=>finishSeek(Math.round(lengthMs*range.value/10000));
 range.onpointercancel=()=>{abortScrub();paint(true)};
}

// Short menus can finish sliding out after logical dismissal. Keep the
// original controls inert until the last frame or the next sheet request.
let menuEffects=[],menuDrag=null;
function resetMenuMotion(){
 const shade=$('shade');
 for(const a of menuEffects){a.onfinish=a.oncancel=null;a.cancel()}
 menuEffects=[];menuDrag=null;
 if(shade.classList.contains('depart'))$('content').replaceChildren();
 shade.classList.remove('depart');shade.inert=false;
 $('sheet').style.transform='';shade.style.opacity='';
}
function bottomMenu(){
 return musicLayout()&&['songFilter','shelfOptions','nowMenu','musicSleep'].includes($('shade').dataset.page)
}
function moveMenu(out,dy=0){
 const shade=$('shade'),sheet=$('sheet');
 const start=dy?'translateY('+dy+'px)':getComputedStyle(sheet).transform;
 const alpha=getComputedStyle(shade).opacity;
 resetMenuMotion();
 if(quietMotion()||document.hidden||!bottomMenu())return false;
 const outside='translateY(calc(100% + var(--safe-bottom,0px)))';
 const opts=motionTiming(out||dy?180:260);
 if(out){shade.inert=true;shade.classList.add('depart');opts.easing='cubic-bezier(.4,0,.8,.5)'}
 const layer=shade.animate([{opacity:out||dy?alpha:0},{opacity:out?0:1}],opts);
 const pane=sheet.animate([{transform:out||dy?start:outside},{transform:out?outside:'none'}],opts);
 menuEffects=[pane,layer];
 pane.onfinish=pane.oncancel=resetMenuMotion;
 return true;
}
function installMenuMotion(){
 const header=$('sheet');
 header.addEventListener('pointerdown',e=>{
  if(!bottomMenu()||prefs.gestures===false||!e.target.closest('header,.songBadge')||e.target.closest('button')||!e.isPrimary||e.button)return;
  resetMenuMotion();header.setPointerCapture(e.pointerId);
  menuDrag={id:e.pointerId,y:e.clientY,dy:0,height:$('sheet').offsetHeight}
 });
 header.addEventListener('pointermove',e=>{
  const d=menuDrag;if(!d||d.id!==e.pointerId)return;
  d.dy=Math.max(0,e.clientY-d.y);
  $('sheet').style.transform='translateY('+d.dy+'px)';
  $('shade').style.opacity=String(1-clamp(d.dy/d.height,0,.85))
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(event,e=>{
  const d=menuDrag;if(!d||d.id!==e.pointerId)return;
  if(event==='pointerup'&&d.dy>Math.min(76,d.height*.28))closeSheet();
  else if(d.dy)moveMenu(false,d.dy);
  else resetMenuMotion()
 });
 window.addEventListener('resize',resetMenuMotion);
}

// A tap and a released drag settle the same two live surfaces. Hidden panes
// stay inert for the duration of the exit, without cloning a large library.
let glideEffects=[],glideState=null;
function glidePosition(fallback){
 if(!glideState)return fallback;
 const {run,start,goal}=glideState;
 const t=run.effect.getComputedTiming().progress??(run.playState==='finished'?1:0);
 return start+(goal-start)*t
}
function clearGlide(){
 const old=glideEffects;glideEffects=[];glideState=null;
 for(const effect of old){effect.onfinish=effect.oncancel=null;effect.cancel()}
 document.body.classList.remove('gliding');
 for(const el of [$('player'),$('library')])el.inert=false;
}
const liftY=p=>(1-p)*Math.max(200,innerHeight-82);
function liftFrame(p){
 return {transform:'translateY('+liftY(p)+'px)',opacity:clamp(p*3,0,1)}
}
function glidePlayer(open,start,from=null,velocity=0){
 if(quietMotion()||document.hidden||splitView()||immersive||!musicLayout()){clearGlide();return}
 const goal=open?1:0,remaining=Math.abs(start-goal);
 if(remaining<.001){clearGlide();return}
 const lib=$('library'),player=$('player'),mini=$('mini'),bg=$('backdrop');
 document.body.classList.add('gliding');
 lib.inert=open;player.inert=!open;
 const speed=clamp(velocity*(open?1:-1),0,2.5);
 const ms=Math.round(clamp(135+Math.sqrt(remaining)*(from?255:210)-speed*51,125,390)*(prefs.transitions==='fast'?.65:1));
 const timing={duration:ms,easing:speed>.5?'cubic-bezier(.12,.72,.2,1)':'cubic-bezier(.23,.74,.19,1)'};
 const tween=(el,step)=>{
  const effect=el.animate([step(start),step(goal)],timing);
  glideEffects.push(effect);return effect
 };
 // The destination must be read before its parent starts moving.
 if(from&&!prefs.stillCover){
  artFlight(from,open?visibleArt():$('miniArt'),ms,timing);
  tween(open?$('miniArt'):visibleArt(),()=>({opacity:0}));
 }
 const run=tween(player,liftFrame);
 glideState={run,start,goal};
 tween(bg,p=>({...liftFrame(p),borderRadius:(1-p)*32+'px '+(1-p)*32+'px 0 0'}));
 tween(lib,p=>({filter:'brightness('+(1-.31*p)+')'}));
 tween(mini,p=>({opacity:1-p}));
 run.onfinish=run.oncancel=clearGlide;
}
window.addEventListener('resize',()=>{if(glideEffects.length||travel.length)endTravel()});

// Use the two real panes while dragging so the text and controls follow the finger.
function installSheetDrag(){
 const player=$('player'),mini=$('miniOpen'),bg=$('backdrop');
 let drag=null,blockUntil=0;
 function frame(p){
  const dy=liftY(p);
  if(musicLayout()){
   drag.progress=p;
   document.body.style.setProperty('--lift-light',1-.31*p);
   document.body.style.setProperty('--mini-alpha',1-p);
  }
  player.style.transform='translateY('+dy+'px)';
  player.style.opacity=String(clamp(p*(musicLayout()?3:2),0,1));
  bg.style.transform=player.style.transform;
  bg.style.borderRadius=(1-p)*32+'px '+(1-p)*32+'px 0 0';
 }
 function end(commit,velocity=0){
  if(!drag)return;
  const d=drag;drag=null;
  if(!d.live)return;
  blockUntil=suppressJumpUntil=performance.now()+400;
  const open=commit?d.open:!d.open;
  const from=player.style.transform,opacity=player.style.opacity;
  player.style.transform=bg.style.transform=bg.style.borderRadius=player.style.opacity='';
  document.body.classList.remove('dragPane');
  document.body.style.removeProperty('--lift-light');
  document.body.style.removeProperty('--mini-alpha');
  if(musicLayout()&&!listening){
   if(commit&&!open){lastPane=mode;lastKey=id}
   if(!quietMotion()&&!document.hidden&&Math.abs(d.progress-(open?1:0))>=.001)document.body.classList.add('gliding');
   view=open?'player':'library';panes();resetControls();
   glidePlayer(open,d.progress,null,velocity*(d.open?1:-1));
   if(open)paint(true);
   if(commit)pulse();
   return;
  }
  if(listening){
   if(commit){setListening(false,true);if(musicLayout()&&!splitView())glidePlayer(false,d.progress,null,-velocity);pulse()}
   else{
    panes();
    if(!quietMotion())for(const el of [player,bg])animateStage(el,[{transform:from,opacity},{transform:'none',opacity:1}],205);
   }
   return;
  }
  if(!open){lastPane=mode;lastKey=id}
  view=open?'player':'library';panes();resetControls();
  if(!open&&!quietMotion()){
   const copy=bg.cloneNode(false);
   copy.removeAttribute('id');copy.hidden=false;copy.className='leaving';
   copy.getContext('2d').drawImage(bg,0,0);document.body.append(copy);
   animateStage(copy,[{transform:from,opacity,borderRadius:'20px'},{transform:'translateY(calc(100% - 76px)) scaleX(.94)',opacity:0,borderRadius:'26px'}],220,true);
   animateStage($('mini'),[{transform:'translateY(14px)',opacity:.6},{transform:'none',opacity:1}],250);
  }
  if(open){
   paint(true);
   if(!quietMotion())for(const el of [player,bg])animateStage(el,[{transform:from,opacity},{transform:'none',opacity:1}],250);
  }
  if(commit)pulse();
 }
 for(const target of [mini,$('info'),$('cover'),$('fold'),player.querySelector('header')]){
  const open=target===mini;
  const bar=target.tagName==='HEADER';
  const capture=target===$('info')?$('nowInfo'):target;
  target.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary||drag||immersive||splitView()||prefs.gestures===false||!song)return;
   // A new primary contact is intentional. Suppress only the synthetic click
   // following the previous drag, never the next independent tap.
   blockUntil=suppressJumpUntil=0;
   if(!listening&&(target===$('fold')||!musicLayout()&&(target===$('cover')||bar)))return;
   if(target===$('info')&&e.target.closest('button:not(#nowInfo)'))return;
   if(!bar||!e.target.closest('button'))capture.setPointerCapture(e.pointerId);
   drag={pointer:e.pointerId,open,x:e.clientX,y:e.clientY,at:performance.now(),live:false,distance:0,samples:[[performance.now(),0]]};
  });
  target.addEventListener('pointermove',e=>{
   const d=drag;if(!d||d.pointer!==e.pointerId)return;
   const dy=(open?-1:1)*(e.clientY-d.y);
   if(!d.live){
    if(Math.abs(e.clientX-d.x)>14&&Math.abs(e.clientX-d.x)>Math.abs(dy)){drag=null;return}
    if(dy<8||dy<Math.abs(e.clientX-d.x))return;
    if(bar)capture.setPointerCapture(e.pointerId);
    d.live=true;d.start=glidePosition(open?0:1);endTravel();
    if(open)changeMode(lastKey===id&&lastPane?lastPane:musicLayout()?'cover':doc.rows.length||song.lyrics?'lyric':'cover');
    document.body.classList.add('dragPane');$('library').hidden=player.hidden=false;
    backdrop.display(true,prefs.backgroundMotion,listening);layoutPlayer();
    if(open)requestAnimationFrame(()=>{const line=$('lines').children[active];if(drag===d&&line&&mode==='lyric')alignLyrics(line,true)});
   }
   d.distance=Math.max(0,dy);
   const now=performance.now(),s=d.samples;
   s.push([now,d.distance]);while(s.length>2&&now-s[1][0]>90)s.shift();
   const p=d.distance/Math.max(200,innerHeight-82);
   frame(clamp(d.start+(open?p:-p),0,1));
  });
  target.addEventListener('pointerup',e=>{
   if(!drag||drag.pointer!==e.pointerId)return;
   const n=drag.distance;
   if(musicLayout()){
    const now=performance.now(),samples=drag.samples;
    const [time,dist]=samples.find(([t])=>now-t<=110)||samples.at(-1);
    const dt=now-time;
    const speed=dt>=10&&dt<=110?(n-dist)/dt:0;
    const projected=n+clamp(speed,-1.5,1.5)*85;
    end(n>=16&&speed>-.36&&projected>Math.min(innerHeight*.095,36),speed);
   }else end(n>Math.min(innerHeight*.21,134)||n>44&&n/Math.max(1,performance.now()-drag.at)>.36);
  });
  for(const type of ['pointercancel','lostpointercapture'])target.addEventListener(type,e=>{if(drag?.pointer===e.pointerId)end(false)});
  target.addEventListener('click',e=>{if(e.detail&&performance.now()<blockUntil){e.stopImmediatePropagation();e.preventDefault()}},true);
 }
 window.addEventListener('resize',()=>end(false));
 document.addEventListener('visibilitychange',()=>end(false));
}

// Use a single press owner for primary pointer or keyboard input. Keep seek
// gestures and navigation ripples independent of button feedback.
let pressedPlayback=null;
const playbackFX=new Map();
function playbackTween(el,frames,ms){
 playbackFX.get(el)?.cancel();playbackFX.delete(el);
 if(quietMotion()||document.hidden||!el.getClientRects().length)return;
 const fx=el.animate(frames,{duration:ms*(prefs.transitions==='fast'?.7:1),easing:motionEase});
 playbackFX.set(el,fx);
 fx.onfinish=fx.oncancel=()=>{if(playbackFX.get(el)===fx)playbackFX.delete(el)};
}
function resetPlaybackFeedback(){
 pressedPlayback?.button.classList.remove('touching');pressedPlayback=null;
 for(const fx of playbackFX.values())fx.cancel();
 playbackFX.clear();
}
function animatePlaybackIcon(el,name){
 const sign=name==='pause'?1:-1;
 playbackTween(el.firstElementChild,[
  {opacity:.32,transform:'scale(.62) rotate('+sign*9+'deg)'},
  {opacity:1,transform:'scale(1.09)',offset:.68},
  {opacity:1,transform:'none'}
 ],216);
}
function installPlaybackFeedback(){
 const selector='#controls button,#mini button:not(#miniOpen),.tools button,#heart,#more,#listen,#translate,#quality,#back,#fold,.queueActions button';
 function down(e){
  if(e.type==='keydown'&&(e.repeat||!['Enter',' '].includes(e.key)))return;
  if(e.isPrimary===false||e.button>0)return;
  const button=e.target.closest?.(selector);if(!button||button.disabled)return;
  up();pressedPlayback={button,id:e.pointerId,x:e.clientX,y:e.clientY};button.classList.add('touching');
 }
 function up(e){
  const d=pressedPlayback;if(!d||e?.pointerId!=null&&d.id!==e.pointerId)return;
  d.button.classList.remove('touching');pressedPlayback=null;
 }
 document.addEventListener('pointerdown',down,true);
 document.addEventListener('keydown',down,true);
 document.addEventListener('pointermove',e=>{
  const d=pressedPlayback;if(d&&Math.hypot(d.x-e.clientX,d.y-e.clientY)>18)up(e)
 },{passive:true,capture:true});
 for(const event of ['pointerup','pointercancel','keyup','focusout'])document.addEventListener(event,up,true);
 window.addEventListener('blur',resetPlaybackFeedback);
 document.addEventListener('visibilitychange',resetPlaybackFeedback);
 document.addEventListener('click',e=>{
  const button=e.target.closest?.('#prev,#miniPrev,#next,#miniNext');
  const glyph=button?.querySelector('svg');if(!glyph||button.disabled)return;
  const dir=button.matches('#prev,#miniPrev')?-1:1;
  playbackTween(glyph,[{transform:'translateX(0)'},{transform:'translateX('+dir*6+'px) scale(.89)',offset:.34},
    {transform:'translateX('+(-dir*1.5)+'px) scale(1.04)',offset:.7},{transform:'none'}],260)
 },true);
}

