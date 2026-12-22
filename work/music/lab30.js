let lab30=null;
const tip30=s=>show('msg30',s),signed30=n=>(n>0?'+':'')+n+' ms';
function labPending30(){return !!lab30&&(lab30.editing||lab30.rows!==lab30.initial||$('text30').value!==lab30.initialText)}
function rows30(d,offset=0){
 const shift=d.adjust+offset;
 return d.rows.map(r=>({start:r.start+shift,end:r.end==null?null:r.end+shift,text:shiftWords(r.text,shift)}));
}
async function open30(tab=0){
 if(lab30||pendingLrc||beat||$('syncMaker').open)return;
 if(!nowTrack||!duration)return toast('먼저 보관함에서 곡을 열어 주세요.');
 audio.pause();finishFade();dropWarm();
 const initial=rows30(doc,delta);
 const l=lab30={initial,rows:initial,ref:initial,refName:'편집 전',track:nowTrack,time:msNow(),selected:new Set(initial.length?[Math.max(0,at)]:[]),anchor:Math.max(0,at),undo:[],redo:[],buffers:[],reports:[],initialText:initial.map(r=>plain(r.text)).filter(Boolean).join('\n')};
 $('text30').value=l.initialText;show('track30',label(nowTrack));
 $('progress30').value=0;show('split30','보컬 분리 및 분석');$('split30').disabled=false;
 $('source30').value='0';for(const o of $('source30').options)o.disabled=o.value!=='0';
 $('archives30').replaceChildren(new Option('백업과 비교',''));
 $('pan30').max=duration;$('pan30').value=0;
 show('status30','파형 준비 중…');$('single30').disabled=false;show('scan30','보관함 일괄 검사');show('play30','재생');
 openArchive33(l);$('lab30').showModal();tab30(tab);refresh30();seek30(l.time);
 if(!hasDemo(nowTrack))native28('versions',{key:nowTrack.id}).then(v=>{
  if(l===lab30)for(const entry of v.lyrics)$('archives30').add(new Option(entry.date,entry.name));
 }).catch(()=>{});
 try{
  if(duration>600000)throw Error('파형과 분리 재생은 10분 이내의 음원에서 지원합니다.');
  const file=isDemo?generated.audio:await asFile('/music/'+nowTrack.id,nowTrack.filename);
  const buffer=await new OfflineAudioContext(2,1,44100).decodeAudioData(await file.arrayBuffer());
  if(l!==lab30)return;
  l.buffers=[buffer];draw30();show('status30','로컬 처리 · 음원 길이에 따라 수 분 걸릴 수 있습니다.');
 }catch(e){if(l===lab30){show('status30',e.message);tip30(e.message);$('split30').disabled=true}}
}
function close30(apply=false,discard=false){
 const l=lab30;
 if(!l)return;
 if(l.busy){l.cancel=true;tip30('분리 작업이 중단되면 다시 닫아 주세요.');return}
 if(!apply&&!discard&&labPending30()&&!confirm('스튜디오의 변경 사항을 버리고 닫으시겠어요?'))return;
 if(apply&&doc.notes.length&&!confirm('원본에서 읽지 못한 줄이 있을 수 있습니다. 시간과 가사를 읽은 줄만 적용할까요?'))return;
 if(apply&&!l.rows.length)return tip30('시간이 있는 가사를 먼저 만들어 주세요.');
 if(apply&&l.rows.some(r=>r.start<0))return tip30('0초보다 앞선 시작 시간을 수정해 주세요.');
 if(apply&&l.track.id!==nowTrack?.id)return tip30('현재 곡이 바뀌었습니다. 편집본을 별도 파일로 내보내세요.');
 finishArchive33(l,apply);pause30();l.ctx?.close();$('lab30').close();$('text30').value='';for(const id of ['grid30','cues30','reports30','diff30'])$(id).replaceChildren();lab30=null;
 if(apply){
  const text=exportLyrics({...doc,adjust:0,rows:l.rows},0);
  doc=parseLyrics(text);delta=0;dirty=true;embedded=false;lyricName=nowTrack.title+'.lrc';stopLoop();setTrack();drawList();switchTo('edit');render(true);
  toast('편집을 적용했습니다. Ctrl+S로 LRC를 저장하세요.');
 }
 if(l.track.id===nowTrack?.id)seek(l.time);
}
function tab30(k){
 const l=lab30;if(l.review)pause30();l.tab=k;
 all('#tabs30 button').forEach((b,i)=>b.classList.toggle('active30',k===i));
 all('#lab30 .pane30').forEach((p,i)=>p.hidden=i!==k);
 tip30(['블록 양끝을 끌어 시작과 끝을 조절하세요. 가운데는 이동, Ctrl은 여러 줄, Shift는 연속 선택입니다.','분리한 음원은 창을 닫으면 메모리에서 지워집니다. 반주나 코러스가 섞일 수 있습니다.','파일과 백업은 비교에만 사용합니다. 차이는 현재 편집본 기준입니다.','일괄 검사는 파일의 시간과 형식을 검사합니다. 보컬 분석은 현재 편집본 검사에 반영됩니다.','두 기준점 사이를 비례 보정합니다. 검수는 미리보기 기준이며 소리의 시작점이 실제 노래와 다를 수 있습니다.','이 PC에만 보관합니다. 불러온 뒤 편집 적용을 누르면 현재 곡에서 확인할 수 있습니다.'][k]);
 $('tabs30').children[k]?.scrollIntoView({block:'nearest',inline:'nearest'});
 if(k===4)startPins33();
 if(k===5)listArchive33(l);
 if(k===0){center30(time30());draw30()}
 if(k===1)renderCues30();
 if(k===2)compare30();
 if(k===3&&!l.scanning){if(l.batch)renderReports30();else single30()}
}
function time30(){
 const l=lab30;return l.node?Math.min(duration,Math.round((l.ctx.currentTime-l.origin)*1000)):l.time;
}
function pause30(){
 const l=lab30;l.time=time30();cancelAnimationFrame(l.frame);
 if(l.review){l.review=null;show('review33','의심 구간 연속 듣기');$('review33').disabled=!l.problems?.length}
 if(l.node){l.node.onended=null;l.node.stop();l.node.disconnect();l.node=null}
 show('play30','재생');
}
function play30(){
 const l=lab30;if(l.node)return pause30();
 const buffer=l.buffers[+$('source30').value];if(!buffer)return tip30('음원을 준비한 뒤 재생할 수 있습니다.');
 l.ctx??=new AudioContext();l.ctx.resume();
 if(l.time>=duration)l.time=0;
 const gain=l.gain??=l.ctx.createGain();gain.gain.value=audio.muted?0:Math.min(1,+$('volume').value/100);gain.connect(l.ctx.destination);
 l.node=l.ctx.createBufferSource();l.node.buffer=buffer;l.node.connect(gain);if(l.review)l.node.start(0,l.time/1000,3.2);else l.node.start(0,l.time/1000);
 l.origin=l.ctx.currentTime-l.time/1000;l.node.onended=()=>{if(l.review)return nextReview33(l.review);pause30();seek30(duration)};
 show('play30','일시 정지');
 function update(){
  if(l!==lab30||!l.node)return;
  const t=time30();if(t>pan30()+span30()*.94||t<pan30())center30(t);
  draw30();l.frame=requestAnimationFrame(update);
 }
 update();
}
const zoom30=()=>+$('zoom30').value/1000,span30=()=>$('wave30').clientWidth/zoom30(),pan30=()=>+$('pan30').value;
function center30(t){$('pan30').value=clamp(t-span30()*.32,0,Math.max(0,duration-span30()))}
function seek30(t){
 const playing=!!lab30.node;pause30();lab30.time=clamp(t,0,duration);
 center30(t);draw30();if(playing)play30();
}
function draw30(){
 const l=lab30;if(!l)return;
 const t=time30();show('clock30',clock(t)+' / '+shortTime(duration));
 if(l.tab!==0)return;
 const el=$('wave30'),w=el.clientWidth,h=el.clientHeight;
 if(!w||!h)return;
 const ratio=devicePixelRatio;
 if(el.width!==Math.round(w*ratio)||el.height!==Math.round(h*ratio)){el.width=Math.round(w*ratio);el.height=Math.round(h*ratio)}
 const g=el.getContext('2d');g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
 $('pan30').max=Math.max(0,duration-span30());
 const z=zoom30(),p=pan30(),x=ms=>(ms-p)*z,y=h-41,mid=(y+21)/2;
 const step=z<.045?5000:z<.08?2000:1000;
 g.font='12px Segoe UI, Malgun Gothic';
 for(let m=Math.ceil(p/step)*step;m<=p+w/z;m+=step){
  g.fillStyle='#30313c';g.fillRect(x(m),19,1,h-19);g.fillStyle='#a5abc1';g.fillText(shortTime(m),x(m)+4,15);
 }
 const buf=l.buffers[+$('source30').value];
 if(buf){
  if(!buf.preview30){
   const a=buf.getChannelData(0),b=buf.getChannelData(buf.numberOfChannels-1),arr=new Float32Array(Math.ceil(a.length/128));
   for(let i=0;i<a.length;i++)arr[i>>7]=Math.max(arr[i>>7],Math.abs(a[i]),Math.abs(b[i]));
   buf.preview30=arr;
  }
  const f=buf.sampleRate/128000;
  for(let i=0;i<w;i++){
   let peak=0;for(let k=Math.floor((p+i/z)*f);k<(p+(i+1)/z)*f;k++)peak=Math.max(peak,buf.preview30[k]||0);
   const v=Math.max(.6,Math.sqrt(peak)*(y-24)*.48);
   g.fillStyle=i<x(t)?'#77d9c0':'#797d9f';g.fillRect(i,mid-v,1,2*v);
  }
 }
 if(l.analysis){g.fillStyle='#e9be76';for(const v of l.analysis.cues)g.fillRect(x(v),y-9,2,7)}
 l.blocks=[];
 l.rows.forEach((r,i)=>{
  const selected=l.selected.has(i),d=l.drag,dx=selected&&(!d?.side||d.i===i)?d?.diff||0:0;
  const a=x(r.start+(d?.side==='end'?0:dx)),b=x((r.end??l.rows[i+1]?.start??duration)+(d?.side==='start'?0:dx));
  if(b<0||a>w)return;
  l.blocks.push({a,b,i});g.save();g.beginPath();g.roundRect(a,y,Math.max(4,b-a-3),34,6);g.clip();
  g.fillStyle=selected?'#bba9ff':'#343447';g.fill();g.fillStyle=selected?'#201839':'#ebeaf5';
  g.fillText(previewText(r.text)||'♪',Math.max(0,a)+14,y+22);
  if(b-a>=32){g.fillStyle=selected?'#4c368b':'#ada4e5';g.fillRect(a+5,y+8,3,18);g.fillRect(b-11,y+8,3,18)}
  g.restore();
 });
 const here=x(t);g.fillStyle='#ff9885';g.fillRect(here,0,2,h);g.fillRect(here-3,0,8,6);
}
function select30(i,e,keep=false){
 const l=lab30;
 if(e.shiftKey){l.selected.clear();for(let j=Math.min(i,l.anchor);j<=Math.max(i,l.anchor);j++)l.selected.add(j)}
 else if(e.ctrlKey||e.target.type==='checkbox'){if(l.selected.has(i))l.selected.delete(i);else l.selected.add(i)}
 else if(!keep||!l.selected.has(i))l.selected=new Set([i]);
 l.anchor=i;updateSel30();
}
function updateSel30(){
 const l=lab30;show('sel30',l.selected.size+'줄 선택');
 Array.from(all('#grid30 .row30'),(el,i)=>{const selected=l.selected.has(i);el.classList.toggle('chosen30',selected);el.firstChild.checked=selected});
 draw30();
}
function refresh30(){
 const l=lab30,grid=$('grid30'),top=grid.scrollTop;grid.replaceChildren();
 l.rows.forEach((r,i)=>{
  const el=make('div','row30',''),box=document.createElement('input');box.type='checkbox';box.ariaLabel=(i+1)+'행 선택';
  box.onclick=e=>select30(i,e);
  el.append(box,elementButton('',clock(r.start,true),e=>{select30(i,e);seek30(r.start)}));
  const role=document.createElement('select');role.ariaLabel=(i+1)+'행 파트';
  for(const [value,label] of [['','기본'],['A','A'],['B','B'],['AB','함께']])role.add(new Option(label,value));
  role.value=role33(r.text);
  role.onchange=()=>{const next=l.rows.slice();next[i]={...next[i],text:prefix33(role.value)+unrole33(next[i].text)};change30(next,false)};
  const parts=unrole33(r.text).split(/\s+\|\|(?:\s+|$)/);if(parts.length===2)parts.splice(1,0,'');
  const fields=[parts[0],parts[1]||'',parts.slice(2).join(' || ')].map((value,k)=>{
   const input=document.createElement('input');input.value=value;input.ariaLabel=(i+1)+'행 '+['원문','발음','번역'][k];
   input.oninput=()=>{l.editing=true;schedule33(l);$('apply30').disabled=false};
   input.onchange=()=>{
    l.editing=false;
    const [a,b,c]=fields.map(f=>f.value.trim());
    const text=field33(role.value,a,b,c);
    if(text!==l.rows[i].text)change30(l.rows.map((old,j)=>j===i?{...old,text}:old),false);
   };
   return input;
  });
  el.append(...fields,role);grid.append(el);
 });
 if(!l.rows.length)grid.append(make('p','','가사가 없습니다. 자동 싱크 탭에서 일반 가사를 입력하세요.'));
 grid.scrollTop=top;updateSel30();if(l.tab===4)startPins33();buttons30();if(l.tab===1)renderCues30();if(l.tab===2)compare30();if(l.tab===3&&!l.scanning&&!l.batch)single30();
}
function buttons30(){
 const l=lab30;
 $('undo30').disabled=!l.undo.length;$('redo30').disabled=!l.redo.length;
 $('apply30').disabled=l.rows===l.initial;$('export30').disabled=!l.rows.length;
}
function change30(rows,redraw=true){
 const l=lab30;l.undo.push(l.rows);if(l.undo.length>80)l.undo.shift();
 l.redo=[];l.rows=rows;schedule33(l);
 if(redraw)refresh30();else{buttons30();draw30()}
}
function history30(redo){
 const l=lab30,from=redo?l.redo:l.undo;if(!from.length)return;
 (redo?l.undo:l.redo).push(l.rows);l.rows=from.pop();l.selected.clear();l.anchor=0;schedule33(l);refresh30();
}
function move30(diff){
 const l=lab30;if(!l.selected.size)return tip30('보정할 줄을 선택해 주세요.');
 if(!diff)return;
 const moved=new Set(),rows=l.rows.map((r,i)=>{
  if(!l.selected.has(i))return r;
  const next={start:r.start+diff,end:r.end===null?null:r.end+diff,text:shiftWords(r.text,diff)};
  moved.add(next);return next;
 });
 if([...moved].some(r=>r.start<0||r.start>=duration))return tip30('선택한 줄의 시작 시간이 음원 범위를 벗어납니다.');
 try{for(const i of l.selected)checkTimes33(rows,i,i,duration,l.rows)}catch(e){return tip30(e.message)}
 rows.sort((a,b)=>a.start-b.start);l.selected=new Set(rows.flatMap((r,i)=>moved.has(r)?[i]:[]));
 l.anchor=l.selected.values().next().value;change30(rows);tip30(moved.size+'줄을 '+signed30(diff)+' 이동했습니다.');
}
function initLab30(){
 on('mkAuto30',async()=>{
  const text=$('mkText').value;
  leaveMaker();if(maker)return;
  const job=open30(1);if(lab30&&text.trim())$('text30').value=text;await job;
 });
 on('launch30',()=>open30());on('prefsLab30',()=>{$('prefs').close();open30()});
 on('batch30',async()=>{await open30(3);if(lab30)batch30()});
 on('close30',()=>close30());on('apply30',()=>close30(true));
 $('lab30').oncancel=e=>{e.preventDefault();close30()};
 all('#tabs30 button').forEach((b,i)=>b.onclick=()=>tab30(i));
 on('undo30',()=>history30(false));on('redo30',()=>history30(true));
 on('all30',()=>{lab30.selected=new Set(lab30.rows.map((r,i)=>i));updateSel30()});
 on('prev30',()=>move30(-clamp(Math.round(+$('step30').value),1,60000)));
 on('next30',()=>move30(clamp(Math.round(+$('step30').value),1,60000)));
 on('play30',play30);$('source30').onchange=()=>seek30(time30());
 $('zoom30').oninput=()=>{center30(time30());draw30()};$('pan30').oninput=draw30;
 const canvas=$('wave30');new ResizeObserver(draw30).observe(canvas);
 canvas.onpointerdown=e=>{
  const l=lab30,block=e.offsetY>=canvas.clientHeight-41&&l.blocks.find(b=>e.offsetX>=b.a&&e.offsetX<=b.b);
  if(!block){const t=pan30()+e.offsetX/zoom30();seek30(t);return}
  const side=side33(block,e.offsetX);
  select30(block.i,e,!side);
  $('grid30').children[block.i]?.scrollIntoView({block:'nearest'});
  if(!l.selected.has(block.i))return;
  if(e.isTrusted)canvas.setPointerCapture(e.pointerId);l.drag={i:block.i,side,x:e.clientX,diff:0};
 };
 canvas.onpointermove=e=>{const d=lab30?.drag;if(d){d.diff=Math.round((e.clientX-d.x)/zoom30());tip30((d.side==='start'?'시작':d.side==='end'?'끝':'선택 이동')+' '+signed30(d.diff));draw30()}else{
   const b=e.offsetY>=canvas.clientHeight-41&&lab30?.blocks?.find(b=>e.offsetX>=b.a&&e.offsetX<b.b);
   canvas.style.cursor=!b?'crosshair':side33(b,e.offsetX)?'ew-resize':'grab'
  }};
 canvas.onpointerup=e=>{const l=lab30;if(!l.drag)return;const d=l.drag;l.drag=null;finishDrag33(l,d);draw30()};
 canvas.onpointercancel=()=>{if(lab30){lab30.drag=null;draw30()}};
 on('split30',split30);on('txt30',()=>$('plain30').click());
 $('plain30').onchange=async e=>{
  const l=lab30;try{const s=await readLyricText(e.target.files[0]);if(l===lab30)$('text30').value=s}catch(err){tip30(err.message)}
  e.target.value='';
 };
 on('draft30',async()=>{
  const l=lab30;if(!$('text30').value.trim())return tip30('먼저 일반 가사를 입력해 주세요.');if(l.busy)return tip30('보컬 분석이 끝나면 다시 눌러 주세요.');
  if(!l.analysis)await split30();if(l!==lab30||!l.analysis)return;
  try{
   const rows=sync30($('text30').value,l.analysis);
   l.selected=new Set([0]);l.anchor=0;change30(rows);tab30(0);seek30(rows[0].start);$('grid30').scrollTop=0;
   tip30('초안 '+rows.length+'줄 · 재생하며 확인하세요. Ctrl+Z로 되돌릴 수 있습니다.');
  }catch(e){tip30(e.message)}
 });
 on('export30',async()=>{
  const l=lab30,name=$('kind30').value.toLowerCase();
  try{
   if(await native28('export30',{name,content:write30(l.rows,name,duration)}))tip30(name.toUpperCase()+' 사본을 저장했습니다.');
  }catch(e){tip30(e.message)}
 });
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.code==='KeyJ'&&!document.querySelector('dialog[open]')){e.preventDefault();open30();return}
  if(!lab30||e.target.matches('input,textarea,select')||e.isComposing)return;
  if(e.code==='Space'&&!e.target.closest('button:focus-visible')){e.preventDefault();if(!e.repeat)play30()}
  if(e.ctrlKey&&['KeyZ','KeyY'].includes(e.code)){e.preventDefault();history30(e.code==='KeyY'||e.shiftKey)}
 });
 initReports30();initSync33();
}
