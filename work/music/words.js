// Word times in the panel always use the audio clock. Convert back only on apply.
let beat=null;
const wordChanged=()=>!!beat&&beat.original!==JSON.stringify(beat.units);
function splitWords(text,kind){
 if(kind==='spaces')return text.match(/\S+\s*/gu)||[];
 const parts=[];
 for(const {segment:s} of new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(text)){
   if(parts.length&&/^[\s\p{P}]+$/u.test(s))parts[parts.length-1]+=s;
   else parts.push(s);
 }
 return parts;
}
function wordSource(text,start,shift){
 const cut=text.search(/\s+\|\|\s+/);
 const core=cut<0?text:text.slice(0,cut),suffix=cut<0?'':text.slice(cut);
 const content=plain(core);
 let pos=0,anchor=start,terminal=null,units=[];
 for(const m of core.matchAll(wordPattern)){
  const raw=parseTime(m[1]);if(!Number.isFinite(raw))continue;
  const chunk=core.slice(pos,m.index);
  if(chunk)units.push({text:chunk,time:anchor});
  anchor=raw+shift;pos=m.index+m[0].length;
 }
 let kind='original';
 if(!pos){
  kind='spaces';
  units=splitWords(content,kind).map(text=>({text,time:null}));
 }else if(pos<core.length)units.push({text:core.slice(pos),time:anchor});
 else terminal=anchor;
 return {content,suffix,units,terminal,kind};
}
function buildBeat(i){
 const row=doc.rows[i];
 if(!row||!duration)throw Error('먼저 음원과 시간 표시가 있는 가사를 열어 주세요.');
 if(doc.sub)throw Error('이 자막을 LRC로 저장한 뒤 단어 싱크를 열어 주세요.');
 const lo=timing(i),shift=doc.adjust+delta;
 const source=wordSource(row.text,lo,shift);
 if(!source.content.trim())throw Error('가사 내용이 있는 줄을 선택하세요.');
 if(source.content.length>1500)throw Error('한 줄에 1,500자 이하로 나누어 주세요.');
 const j=doc.rows.findIndex((other,n)=>n>i&&other.start>row.start);
 let hi=j<0?duration:Math.min(timing(j),duration);
 if(source.terminal!==null&&source.terminal>lo)hi=Math.min(hi,source.terminal);
 if(lo<0||lo>=hi)throw Error('이 줄의 시작 시각을 먼저 음원 범위 안으로 조정하세요.');
 return {...source,i,lo,hi,shift,from:Math.max(0,lo-1000),index:0,undo:[],redo:[],
  original:JSON.stringify(source.units),frame:-1,repeat:false};
}
function wordInfo(msg=''){
 $('beatMsg').classList.toggle('beatWarning',!!msg);
 show('beatMsg',msg||'Space로 재생하고 각 단어가 시작될 때 Enter를 누르세요. ← → 키로 0.05초씩 이동합니다.');
}
function wordNeighbor(dir){
 for(let i=beat.i+dir;i>=0&&i<doc.rows.length;i+=dir)
  if(plain(doc.rows[i].text).trim())return i;
 return -1;
}
function openWords(i){
 let b;
 try{b=buildBeat(i)}catch(e){
   if(beat)wordInfo(e.message);
   else if($('single').open)show('lineError',e.message);
   else toast(e.message);
   return false;
 }
 if($('single').open)$('single').close();
 if(mode!=='edit')switchTo('edit');
 if(!beat){clearRange();stopLoop();dropWarm();finishFade()}
 audio.pause();
 b.oldSpeed=beat?.oldSpeed??audio.playbackRate;
 b.returnTime=beat?.returnTime??msNow();
 b.repeat=beat?.repeat??false;
 beat=b;
 const el=$('beatStudio');
 if(!el.open)el.showModal();
 show('beatSong',label(nowTrack));show('beatNum',(i+1)+' / '+doc.rows.length+'줄');
 show('beatTranslation',plain(b.suffix.replace(/^\s+\|\|\s+/,'')));
 $('beatTranslation').hidden=!b.suffix;
 $('beatSpeed').value=String(audio.playbackRate);
 if(!$('beatSpeed').value)$('beatSpeed').value=Array.from($('beatSpeed').options).find(o=>+o.value===audio.playbackRate)?.value||'1';
 $('beatRepeat').setAttribute('aria-pressed',b.repeat);
 $('beatPrev').disabled=wordNeighbor(-1)<0;
 $('beatNext').disabled=wordNeighbor(1)<0;
 $('beatSeek').min=b.from;$('beatSeek').max=b.hi;
 show('beatIn',clock(b.lo,true));show('beatOut',clock(b.hi,true));
 wordInfo();paintWords();seek(b.from);$('beatMark').focus({preventScroll:true});
 return true;
}
function leaveWords(applied=false){
 if(!beat||!applied&&wordChanged()&&!confirm('아직 적용하지 않은 단어 시각을 버리고 닫을까요?'))return;
 const b=beat;beat=null;audio.pause();audio.playbackRate=b.oldSpeed;
 $('beatStudio').close();seek(applied?b.lo:b.returnTime);render(true);
}
function changeBeatLine(dir){
 const i=wordNeighbor(dir);if(i<0)return;
 if(wordChanged()&&!confirm('현재 줄에서 적용하지 않은 단어 시각을 버리고 이동할까요?'))return;
 openWords(i);
}
function beatSnapshot(){
 return {kind:beat.kind,index:beat.index,units:beat.units.map(u=>({...u}))};
}
function saveBeatStep(){
 beat.undo.push(beatSnapshot());if(beat.undo.length>100)beat.undo.shift();
 beat.redo=[];wordInfo();
}
function beatUndo(redo=false){
 const from=redo?beat.redo:beat.undo;
 if(!from.length)return;
 audio.pause();
 (redo?beat.undo:beat.redo).push(beatSnapshot());
 const entry=from.pop(),old=beat.units[entry.index]?.time;
 Object.assign(beat,entry);
 paintWords();wordInfo();
 const t=beat.units[entry.index]?.time??old;
 if(t!=null)seek(Math.max(beat.from,t-400));
}
function divideWords(kind){
 if(beat.kind===kind)return;
 const parts=splitWords(beat.content,kind);
 if(!parts.length||parts.join('')!==beat.content){wordInfo('본문을 보존할 수 없어 분할하지 않았습니다.');return}
 const anchors=new Map();let pos=0;
 for(const u of beat.units){anchors.set(pos,u.time);pos+=u.text.length}
 saveBeatStep();pos=0;beat.kind=kind;beat.units=parts.map(text=>{
  const time=anchors.get(pos)??null;pos+=text.length;return {text,time};
 });
 beat.index=Math.max(0,beat.units.findIndex(u=>u.time===null));paintWords();
}
function distributeWords(reset){
 const b=beat;
 if(!reset&&b.hi-b.lo<b.units.length){wordInfo('구간이 너무 짧습니다. 줄 시각을 먼저 확인하세요.');return}
 saveBeatStep();b.index=0;
 b.units.forEach((u,i)=>u.time=reset?null:b.lo+Math.round((b.hi-b.lo)*i/b.units.length));
 audio.pause();paintWords();seek(b.from);
 if(!reset)wordInfo('구간을 같은 길이로 나눴습니다. 실제 발음에 맞춰 조절하세요.');
}
function validWord(b,i,t){
 if(t===null)return '아직 시간을 찍지 않은 단어가 있습니다.';
 if(t<b.lo||t>=b.hi||!Number.isFinite(t))return '이 줄의 시작부터 끝나기 전까지의 시각을 선택하세요.';
 for(let j=i-1;j>=0;j--)if(b.units[j].time!==null){
   if(t<=b.units[j].time)return '앞 단어의 '+clock(b.units[j].time,true)+'보다 늦어야 합니다.';
   break;
 }
 for(let j=i+1;j<b.units.length;j++)if(b.units[j].time!==null){
   if(t>=b.units[j].time)return '다음 단어의 '+clock(b.units[j].time,true)+'보다 빨라야 합니다.';
   break;
 }
 return '';
}
function markWord(by=0){
 const b=beat,i=b.index,u=b.units[i];if(!u)return;
 const t=by?(u.time??msNow())+by:msNow();
 const problem=validWord(b,i,t);
 if(problem){wordInfo(problem);return}
 saveBeatStep();u.time=t;
 if(by){audio.pause();seek(t)}
 else{
   const unset=b.units.findIndex((w,j)=>j>i&&w.time===null);
   const first=b.units.findIndex(w=>w.time===null);
   b.index=unset>=0?unset:first>=0?first:Math.min(i+1,b.units.length-1);
   if(first<0&&i===b.units.length-1)audio.pause();
 }
 paintWords();
}
function wordText(b){
 let out='';
 for(let i=0;i<b.units.length;i++){
   const u=b.units[i],problem=validWord(b,i,u.time);
   if(problem)throw Error((i+1)+'번째 단어 · '+problem);
   out+='<'+clock(u.time-b.shift,true)+'>'+u.text;
 }
 if(b.terminal!==null&&b.terminal>b.units.at(-1).time)out+='<'+clock(b.terminal-b.shift,true)+'>';
 return out+b.suffix;
}
function applyWords(advance){
 const b=beat,row=doc.rows[b.i],next=wordNeighbor(1);
 let text;
 try{text=wordText(b)}catch(e){wordInfo(e.message);return}
 const updated=editRow(doc,b.i,row.start,text);
 if(updated.rows.length!==doc.rows.length||updated.rows.some((r,i)=>r.start!==doc.rows[i].start||plain(r.text)!==plain(doc.rows[i].text))){
   wordInfo('가사 본문이나 줄 시각이 달라져 적용을 중단했습니다.');return;
 }
 audio.pause();doc=updated;dirty=true;drawList();
 if(advance&&next>=0&&openWords(next))return;
 leaveWords(true);toast('단어 싱크를 적용했습니다. LRC 저장으로 파일에 반영하세요.');
}

function paintWords(){
 const b=beat,area=$('beatTokens'),line=$('beatLine');
 area.replaceChildren();area.classList.toggle('byChar',b.kind==='chars');line.replaceChildren();
 let done=0;
 b.units.forEach((u,i)=>{
   if(u.time!==null)done++;
   const text=make('span','',u.text);
   line.append(text);
   const token=elementButton('wordToken','',()=>{
    audio.pause();b.index=i;paintWords();wordInfo();
    if(u.time!==null)seek(clamp(u.time,b.from,b.hi));
   });
   token.append(make('strong','',u.text.trim()||'␣'),make('time','',u.time===null?'--:--.--':clock(u.time,true)));
   token.title=u.text;token.setAttribute('aria-pressed',i===b.index);
   token.classList.toggle('recorded',u.time!==null);area.append(token);
 });
 show('beatCounter',done+' / '+b.units.length+'개 기록');
 $('beatSpaces').setAttribute('aria-pressed',b.kind==='spaces');
 $('beatChars').setAttribute('aria-pressed',b.kind==='chars');
 $('beatUndo').disabled=!b.undo.length;$('beatRedo').disabled=!b.redo.length;
 $('beatApply').disabled=done!==b.units.length;
 $('beatContinue').disabled=done!==b.units.length||wordNeighbor(1)<0;
 $('beatMark').querySelector('span').textContent=b.units[b.index].time===null?'시간 찍기':'다시 기록';
 centerWord();
 b.frame=-1;b.current=-2;beatClock();
}
function centerWord(){
 if(!beat)return;
 const area=$('beatTokens'),focus=area.children[beat.index];
 if(!focus)return;
 area.scrollTop=focus.offsetTop-(area.clientHeight-focus.offsetHeight)/2;
 area.scrollLeft=focus.offsetLeft-(area.clientWidth-focus.offsetWidth)/2;
}
function beatReplay(){
 seek(beat.from);start();
}
function beatClock(){
 const b=beat;if(!b)return;
 const now=msNow();
 if(!audio.paused&&now>=b.hi&&!audio.seeking){
  if(b.repeat){audio.currentTime=b.from/1000;return}
  audio.pause();
 }
 if(b.paused!==audio.paused){
  b.paused=audio.paused;
  buttonIcon('beatPlay',b.paused?'play':'pause',b.paused?'재생 (Space)':'일시 정지 (Space)');
 }
 let active=-1;
 if(now>=b.lo&&now<b.hi)for(let i=0;i<b.units.length;i++){
  if(b.units[i].time!==null&&b.units[i].time<=now)active=i;
 }
 if(active!==b.current){
   b.current=active;
   Array.from($('beatLine').children).forEach((span,i)=>{
    span.classList.toggle('beatOn',active===i);span.classList.toggle('beatPast',i<active);
   });
 }
 $('beatSeek').value=now;show('beatTime',clock(now,true));
 const cv=$('beatWave'),d=devicePixelRatio||1,w=Math.round(cv.clientWidth*d),h=Math.round(cv.clientHeight*d);
 if(!w||!h)return;
 const x=t=>(t-b.from)*w/(b.hi-b.from),pos=Math.round(x(now));
 if(pos===b.frame&&cv.width===w&&cv.height===h&&peaks===b.peaks)return;
 b.frame=pos;b.peaks=peaks;
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 const g=cv.getContext('2d');
 g.clearRect(0,0,w,h);
 g.fillStyle='#ffffff08';g.fillRect(0,0,x(b.lo),h);
 const count=Math.max(1,Math.floor(w/(3*d)));
 for(let i=0;i<count;i++){
   const t=b.from+(b.hi-b.from)*i/count;
   const v=peaks?.[Math.min(peaks.length-1,Math.floor(t/duration*peaks.length))]||0;
   const l=Math.max(d*2,Math.min(.8,v*1.15)*h);
   g.fillStyle=t<b.lo?'#49495c':t<=now?'#b69bff':'#69677d';
   g.fillRect(w*i/count,(h-l)/2,w/count*.65,l);
 }
 b.units.forEach((u,i)=>{
   if(u.time===null)return;
   const px=x(u.time);g.fillStyle=i===b.index?'#ffcf87':'#71ebc6';
   g.fillRect(px,0,1.4*d,h);g.beginPath();g.moveTo(px-d*4,0);g.lineTo(px+d*5,0);g.lineTo(px,d*7);g.fill();
 });
 g.fillStyle='white';g.fillRect(clamp(pos,0,w-2*d),0,2*d,h);
}
function initWords(){
 const launch=()=>openWords(Math.max(0,at));
 on('syncWords',launch);
 on('lineWords',()=>{
  if($('word').value!==doc.rows[editIndex].text||$('stamp').value!==clock(timing(editIndex),true)){
   show('lineError','먼저 이 줄의 수정 사항을 적용해 주세요.');return;
  }
  openWords(editIndex);
 });
 on('beatClose',()=>leaveWords());
 $('beatStudio').oncancel=e=>{e.preventDefault();leaveWords()};
 on('beatPrev',()=>changeBeatLine(-1));on('beatNext',()=>changeBeatLine(1));
 on('beatSpaces',()=>divideWords('spaces'));on('beatChars',()=>divideWords('chars'));
 on('beatReset',()=>distributeWords(true));on('beatEven',()=>distributeWords(false));
 on('beatUndo',()=>beatUndo());on('beatRedo',()=>beatUndo(true));
 on('beatMark',()=>markWord());on('beatMinus',()=>markWord(-10));on('beatPlus',()=>markWord(10));
 on('beatReplay',beatReplay);
 on('beatPlay',()=>{if(audio.paused&&(msNow()>=beat.hi||msNow()<beat.from))beatReplay();else toggle()});
 on('beatRepeat',()=>{beat.repeat=!beat.repeat;$('beatRepeat').setAttribute('aria-pressed',beat.repeat)});
 $('beatSeek').oninput=e=>seek(+e.target.value);
 $('beatSpeed').innerHTML=$('speed').innerHTML;
 $('beatSpeed').onchange=e=>{audio.playbackRate=+e.target.value;e.target.blur()};
 on('beatApply',()=>applyWords(false));on('beatContinue',()=>applyWords(true));
 new ResizeObserver(beatClock).observe($('beatWave'));
 new ResizeObserver(centerWord).observe($('beatTokens'));
 document.addEventListener('keydown',e=>{
  if(e.isComposing||e.altKey||e.metaKey)return;
  if(e.ctrlKey&&e.code==='KeyK'&&!document.querySelector('dialog[open]')){
    e.preventDefault();if(!e.repeat)launch();return;
  }
  if(!beat||e.target.matches('select'))return;
  let fn;
  if(e.ctrlKey){
   if(e.code==='KeyZ')fn=()=>beatUndo(e.shiftKey);
   if(e.code==='KeyY')fn=()=>beatUndo(true);
  }else if(e.key==='Enter')fn=()=>markWord();
  else if(e.code==='Space')fn=()=>$('beatPlay').click();
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight')fn=()=>{
   audio.pause();seek(clamp(msNow()+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?10:50),beat.from,beat.hi));
  };
  if(fn){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat||e.key.startsWith('Arrow'))fn()}
 },true);
}

// Validate word boundaries on import, after offset changes and during manual edits.
function inspectWords(data,shift,length,report){
 let next=Infinity;
 const limits=new Array(data.rows.length);
 for(let i=data.rows.length-1;i>=0;i--){
   const following=data.rows[i+1];
   if(following&&following.start>data.rows[i].start)next=following.start;
   limits[i]=next;
 }
 data.rows.forEach((row,i)=>{
  if(!row.text.includes('<'))return;
  const end=Math.min(limits[i],length?length-shift:Infinity);
  for(const part of row.text.split(/\s+\|\|\s+/)){
   let previous=-Infinity;
   for(const tag of part.matchAll(wordPattern)){
    const t=parseTime(tag[1]),terminal=!part.slice(tag.index+tag[0].length).trim();
    let msg='';
    if(!Number.isFinite(t))msg='단어 시각을 읽을 수 없습니다.';
    else if(t<row.start)msg='단어가 가사 줄보다 먼저 시작합니다.';
    else if(t<previous)msg='단어 시각이 이전 단어보다 빠릅니다.';
    else if(t>end||(!terminal&&t===end))msg='단어 시각이 이 줄의 범위를 벗어납니다.';
    if(msg){
      report.bad.add(i);
      report.messages.push(clock(row.start+shift,true)+'  '+msg+'  '+tag[0]+' '+plain(part).slice(0,28));
      break;
    }
    previous=t;
   }
  }
 });
 return report;
}
