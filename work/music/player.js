const $=id=>document.getElementById(id);
let audio=$('audio');
const list=$('list'),wave=$('wave'),canvas=wave.querySelector('canvas');
const on=(id,fn)=>$(id).addEventListener('click',fn);
const show=(id,s)=>$(id).textContent=s;
const make=(tag,cls,txt)=>{const el=document.createElement(tag);el.className=cls;el.textContent=txt;return el};
let doc=parseLyrics(demoText),delta=0,at=-2,peaks=null,loop=-1,duration=0,virtualTime=0,url='',trackName='',lyricName='',isDemo=true,generated,editIndex=0,issues,timer,frame,dirty=false,serial=0,spans=[],followHold=0,seekStart=0;
function toast(s){show('toast',s);$('toast').style.display='block';clearTimeout(timer);timer=setTimeout(()=>$('toast').style.display='none',3600)}
function buttonIcon(id,k,label){if(document.documentElement.dataset.ready40)label=tr40(label);const el=$(id);el.innerHTML=icon(k);el.title=label;el.setAttribute('aria-label',label)}
const msNow=()=>duration?Math.round(audio.currentTime*1000):virtualTime;
const timing=i=>doc.rows[i].start+doc.adjust+delta;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function scrollLine(i,smooth=false){
 const el=list.children[i];if(!el||!doc.rows.length)return;
 const y=el.getBoundingClientRect().top-list.getBoundingClientRect().top+list.scrollTop;
 list.scrollTo({top:y+el.offsetHeight/2-list.clientHeight*.46,behavior:smooth&&!reduced.matches?'smooth':'instant'});
}
function drawList(){
 const fragment=document.createDocumentFragment();
 doc.rows.forEach((r,i)=>{
  const row=make('div','row',''),seek=make('button','seek',''),pen=make('button','bare','');
  pen.innerHTML=icon('pen');pen.title='이 줄 편집';pen.setAttribute('aria-label',(i+1)+'번째 줄 편집');
  seek.append(make('time','',''),make('span','',plain(r.text)||'♪'));
  seek.onclick=()=>jump(i);pen.onclick=()=>openLine(i);
  row.innerHTML='<span class="eq"><i></i><i></i><i></i></span>';row.prepend(seek,pen);fragment.append(row);
 });
 if(!doc.rows.length)fragment.append(make('div','empty','가사 파일을 열거나 가사 편집을 눌러\n시간이 표시된 가사를 입력하세요.'));
 list.replaceChildren(fragment);at=-2;followHold=0;show('count',doc.rows.length+'줄');
 $('save').disabled=!doc.rows.length;
 for(const id of ['prev','next','earlier','later','offset','reset'])$(id).disabled=!doc.rows.length;
 checkTimes();render(true);
}
function checkTimes(){
 issues=inspectWords(doc,doc.adjust+delta,duration,diagnose(doc,delta,duration));
 const n=issues.messages.length;
 $('check').innerHTML=icon(n?'warn':'ok')+(n?'시간 확인 '+n+'건':doc.rows.length?'시간 오류 없음':'가사 없음');
 $('check').classList.toggle('warn',!!n);$('check').disabled=!doc.rows.length;
 $('check').title='시간 검사 결과 보기';
 doc.rows.forEach((r,i)=>{
  const row=list.children[i];row.querySelector('time').textContent=clock(timing(i),true);row.classList.toggle('bad',issues.bad.has(i));
  row.querySelector('time').title='이 시점으로 이동';
 });
 $('offset').value=(delta>0?'+':'')+(delta/1000).toFixed(delta%10?3:2);
 $('offset').style.width=Math.max(68,$('offset').value.length*13)+'px';
 $('loop').disabled=!doc.rows.length||!duration;paintRange();
 markState();
 $('syncWords').disabled=!duration||!doc.rows.length;
}
function showLine(i,inGap){
 const rows=doc.rows;
 spans=[];let cur=$('current');cur.replaceChildren();
 const valid=!inGap&&i>=0,center=valid?rows[i].start:null;
 let first=i,last=i;
 if(valid){
  while(first>0&&rows[first-1].start===center)first--;
  for(let j=first;j<=i;j++){
   const row=rows[j];if(j>first)cur.append('\n');
   const [original,...extra]=row.text.split(/\s+\|\|(?:\s+|$)/);
   appendWords(cur,original);
   if(extra.length&&config.showSub)for(const part of extra)if(part)cur.append(make('span','editorSub',plain(part)));
  }
 }
 if(!cur.textContent)cur.textContent=rows.length?'♪':'가사 파일을 열어 주세요';
 const prev=rows[valid?first-1:i],next=rows[last+1];
 show('before',prev?previewText(prev.text):'');show('after',next?previewText(next.text):'');
 cur.scrollTop=0;
 cur.style.fontSize=cur.textContent.length>48?'clamp(16px, 2.7cqw, 32px)':cur.textContent.length>24?'clamp(18px, 3.4cqw, 36px)':'';
}
let wasGap=false;
function render(force=false){
 const ms=msNow(),t=ms-delta-doc.adjust-latency33();
 const i=activeIndex(doc.rows,t),row=doc.rows[i],gap=!!(row&&row.end!==null&&t>=row.end);
 const interlude=breakAt(i,t);
 if(interlude!==lastBreak){lastBreak=interlude;force=true}
 if(force||i!==at||gap!==wasGap){
  if(at>=0)list.children[at]?.classList.remove('active');
  if(i>=0&&!gap)list.children[i].classList.add('active');
  if(i<0&&at>=0&&$('follow').checked)list.scrollTop=0;
  showLine(i,gap);
  if($('follow').checked&&performance.now()>=followHold&&i>=0&&!document.querySelector('dialog[open]'))scrollLine(i,!force);
  at=i;wasGap=gap;
 }
 for(const w of spans){
   paintWord28(w,t,i);
   w.node.classList.toggle('sung',w.time<=t);
   w.node.classList.toggle('singing',w.time<=t&&t<w.end);
 }
 if(beat)beatClock();
 show('now',clock(ms));show('total',clock(duration));
 const percent=duration?clamp(ms/duration,0,1):0;
 $('cursor').style.left=percent*100+'%';wave.setAttribute('aria-valuenow',(ms/1000).toFixed(2));
 if(force||Math.floor(percent*canvas.width)!==lastPx)paint(percent);
}
function samplePeaks(data){
 const n=Math.min(3500,data.length),out=new Float32Array(n);let max=.00001;
 for(let i=0;i<n;i++){
  let p=0;const end=Math.floor((i+1)*data.length/n);
  for(let k=Math.floor(i*data.length/n);k<end;k++)p=Math.max(p,Math.abs(data[k]));
  out[i]=p;max=Math.max(max,p);
 }
 return out.map(x=>x/max);
}
let lastPx=-1,barShape=[];
function sizeWave(){
 const ratio=devicePixelRatio||1,w=wave.clientWidth,h=wave.clientHeight;
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);barShape=[];
 const n=Math.max(1,Math.floor(w/4.3));
 if(peaks)for(let i=0;i<n;i++){
  let acc=0,count=0;
  for(let k=Math.floor(peaks.length*i/n);k<peaks.length*(i+1)/n;k++){acc+=peaks[k];count++}
  barShape.push(Math.pow(acc/count,.72));
 }
 const max=Math.max(.001,...barShape);barShape=barShape.map(x=>x/max);
 paint(duration?msNow()/duration:0);
}
function paint(p){
 const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;lastPx=Math.floor(p*w);
 g.clearRect(0,0,w,h);
 if(!barShape.length){
  g.fillStyle='#474653';g.fillRect(0,h/2-2,w,4);g.fillStyle='#a17aff';g.fillRect(0,h/2-2,w*p,4);return;
 }
 const step=w/barShape.length;
 barShape.forEach((v,i)=>{
  const x=step*i,len=Math.max(h*.065,v*h*.96);
  g.fillStyle=x<=w*p?'#ab85ff':'#5c5b70';
  g.beginPath();g.roundRect(x,(h-len)/2,step*.63,len,step*.33);g.fill();
 });
}
new ResizeObserver(sizeWave).observe(wave);
function stopLoop(){loop=-1;$('loop').setAttribute('aria-pressed','false')}
function bounds(i){
 const row=doc.rows[i],start=timing(i),next=doc.rows.findIndex(r=>r.start>row.start);
 const a=Math.max(0,start-1000),b=Math.min(duration,next>=0?timing(next):duration,row.end!==null?row.end+doc.adjust+delta:Infinity);
 return [a,b];
}
function seek(ms,keep=false){
 finishFade();
 if(!keep){
  stopLoop();
  if(abB!==null&&(ms<abA||ms>=abB))clearRange();
 }
 if(duration)audio.currentTime=clamp(ms,0,duration)/1000;
 else virtualTime=Math.max(0,ms);
 render();
}
function jump(i){
 if(!doc.rows.length)return;
 i=clamp(i,0,doc.rows.length-1);const t=timing(i);
 if(duration&&t>=duration){toast('이 줄은 음원 길이를 벗어납니다. 연필 버튼으로 시간을 수정하세요.');return}
 if(loop>=0)startLoop(i);else seek(t);
}
function startLoop(i){
 if(!duration||!doc.rows.length)return;
 const [a,b]=bounds(i);
 if(b-a<80||timing(i)>=duration){stopLoop();return toast('반복할 구간이 너무 짧거나 음원 범위 밖입니다.')}
 clearRange();loop=i;$('loop').setAttribute('aria-pressed','true');seek(a,true);start();
}
on('loop',()=>loop>=0?stopLoop():startLoop(Math.max(0,at)));
function tick(){
 if(audio.paused)return;
 rangeTick();
 if(loop>=0){
  const [a,b]=bounds(loop);
  if(msNow()>=b)seek(a,true);
 }
 render();frame=requestAnimationFrame(tick);
}
function start(){
 if(!duration){$('musicInput').click();return}
 if(abB!==null&&(msNow()<abA||msNow()>=abB))seek(abA,true);
 else if(audio.ended||msNow()>=duration)seek(0);
 audio.play().catch(e=>{if(e.name!=='AbortError')toast('재생할 수 없습니다. 음원 형식을 확인하세요.')});
}
function toggle(){if(audio.paused)start();else audio.pause()}
function wirePlayer(){
audio.onplay=()=>{buttonIcon('play','pause','일시 정지 (Space)');document.body.classList.add('playing');cancelAnimationFrame(frame);tick()};
audio.onpause=()=>{buttonIcon('play','play','재생 (Space)');document.body.classList.remove('playing');cancelAnimationFrame(frame);render()};
audio.onended=()=>{if(loop>=0)startLoop(loop);else render()};
audio.onseeked=()=>render();
audio.ontimeupdate=()=>{
 if(document.hidden&&loop>=0&&!audio.paused){
  const [a,b]=bounds(loop);
  if(msNow()>=b)seek(a,true);
 }
 if(document.hidden||audio.paused)render();
};
}
wirePlayer();
on('play',toggle);on('prev',()=>jump((loop>=0?loop:at)-1));on('next',()=>jump((loop>=0?loop:at)+1));
on('back',()=>seek(msNow()-5000));on('forward',()=>seek(msNow()+5000));
$('speed').onchange=()=>audio.playbackRate=+$('speed').value;
function volume(){
 const v=+$('volume').value;audio.volume=v/100;
 $('volume').style.background='linear-gradient(to right,#c3c1d0 '+v+'%,#494856 '+v+'%)';
 buttonIcon('mute',!v||audio.muted?'muted':'volume',!v||audio.muted?'음소거 해제':'음소거');
}
$('volume').oninput=()=>{audio.muted=false;volume()};
on('mute',()=>{if(+$('volume').value===0){$('volume').value=70;audio.muted=false}else audio.muted=!audio.muted;volume()});volume();
function dragWave(e){
 if(!duration)return;
 const x=clamp(e.clientX-wave.getBoundingClientRect().left,0,wave.clientWidth),ms=x/wave.clientWidth*duration;
 $('hover').style.left=clamp(x,32,wave.clientWidth-32)+'px';$('hover').style.display='block';show('hover',clock(ms));
 if(wave.hasPointerCapture(e.pointerId))seek(ms);
}
wave.onpointerdown=e=>{if(e.button===0){wave.setPointerCapture(e.pointerId);dragWave(e)}};
wave.onpointermove=dragWave;wave.onpointerleave=wave.onpointerup=()=>$('hover').style.display='none';
$('follow').onchange=()=>{followHold=0;if($('follow').checked)scrollLine(at,true)};
for(const event of ['wheel','touchstart','pointerdown'])list.addEventListener(event,()=>followHold=performance.now()+2300,{passive:true});
function offset(value){
 if(!doc.rows.length)return;
 delta=clamp(Math.round(value),-9999999,9999999);
 if(loop>=0){const [a,b]=bounds(loop);if(b-a<80||timing(loop)>=duration)stopLoop()}
 rememberOffset();checkTimes();render(true);
}
on('earlier',()=>offset(delta-100));on('later',()=>offset(delta+100));on('reset',()=>offset(0));
$('offset').onchange=e=>{const v=Number(e.target.value.replace(',','.'));if(isFinite(v))offset(v*1000);else{checkTimes();toast('초 단위 숫자를 입력하세요.')}};
$('offset').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
on('expand',()=>{
 const big=document.body.classList.toggle('big');
 buttonIcon('expand',big?'shrink':'expand',big?'미리보기 축소 (Esc)':'미리보기 확대');
 if(!big)render(true);
});
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||e.target.matches('textarea,input:not([type=checkbox]),select'))return;
 if(e.key==='Escape'&&document.body.classList.contains('big')){$('expand').click();return}
 if(e.key===' '&&e.target.matches('input[type=checkbox]'))return;
 const id={' ':'play',ArrowLeft:'back',ArrowRight:'forward',ArrowUp:'prev',ArrowDown:'next','[':'earlier',']':'later'}[e.key];
 if(id){e.preventDefault();if(!e.repeat||id!=='play')$(id).click()}
});

