// Work on a separate per-track draft. No editor or file changes until explicit apply/save.
let maker=null,makerTimer=0,appliedDraft=null;
const mkOpen=()=>$('syncMaker').open;
const mkTapping=()=>mkOpen()&&$('syncMaker').dataset.phase==='tap';
const mkKey=id=>'tapDraft.v1.'+id;
function mkAlert(msg=''){show('mkError',msg)}
function plainLines(raw){
 return raw.replace(/^\uFEFF/,'').split(/\r\n?|\n/).map(s=>s.trim()).filter(Boolean);
}
function makerSource(raw){
 const lines=plainLines(raw);
 if(!lines.length)throw Error('한 줄 이상의 가사를 입력하세요.');
 if(lines.length>3000||raw.length>400000)throw Error('한 번에 3,000줄, 40만 자까지 작업할 수 있습니다.');
 const parsed=parseLyrics(raw);
 if(parsed.rows.length>3000)throw Error('3,000줄 이하의 가사로 작업해 주세요.');
 if(parsed.sub)throw Error('자막은 가사 편집에서 열어 주세요. 시간 찍기는 일반 텍스트와 LRC를 지원합니다.');
 if(parsed.rows.length){
  if(parsed.notes.length)throw Error('시간이 있는 줄과 없는 줄이 섞였거나 시각이 잘못됐습니다. 원문을 확인하세요.');
  return {lines:parsed.rows.map(r=>({text:r.text,base:r.start})),meta:parsed.meta,
    times:parsed.rows.map(r=>{const t=r.start+parsed.adjust;return t>=0&&t<duration?t:null})};
 }
 const meta=lines.filter(s=>/^\[(?:ti|ar|by|al|au|length|re|ve):.*\]$/i.test(s));
 const verses=lines.filter(s=>!meta.includes(s)&&!/^\[offset:[+-]?\d+\]$/i.test(s));
 if(!verses.length)throw Error('가사 본문을 입력하세요.');
 if(verses.some(s=>/^\[\d+[:.]/.test(s)||/<\d+:\d+/.test(s)))throw Error('잘못된 시각이 남아 있습니다. 원문을 확인하세요.');
 return {lines:verses.map(text=>({text,base:null})),meta,times:Array(verses.length).fill(null)};
}
function keepDraft(){
 clearTimeout(makerTimer);
 if(!maker||!maker.changed)return true;
 const m=maker;
 const stored={raw:$('mkText').value,baseText:m.baseText,times:m.times,index:m.index,
  revision:m.revision,phase:$('syncMaker').dataset.phase,position:msNow(),version:m.version};
 try{
  localStorage.setItem(m.key,JSON.stringify(stored));
  show('mkStatus','임시 저장됨');m.changed=false;return true;
 }catch{show('mkStatus','저장 공간 부족');mkAlert('임시 저장에 실패했습니다. 닫기 전에 작업을 완료하세요.');return false}
}
function draftChanged(){
 if(!maker)return;
 maker.changed=true;maker.version=Date.now();show('mkStatus','저장 중');
 clearTimeout(makerTimer);makerTimer=setTimeout(keepDraft,260);
}
function finishDraft(id){
 const key=mkKey(id);
 if(appliedDraft?.key===key&&getPref(key,null)?.version===appliedDraft.version){
  try{localStorage.removeItem(key)}catch{}
 }
 appliedDraft=null;
}
function makerInput(){
 const text=$('mkText').value,lines=plainLines(text).filter(t=>!/^\[(ti|ar|by|al|au|length|re|ve|offset):.*\]$/i.test(t));
 show('mkLines',lines.length+'줄');
 $('mkBegin').disabled=!lines.length;
 show('mkBegin',text===maker?.baseText&&lines.length?'이어서 찍기':'시간 찍기 시작');
}
function openMaker(text=null){
 if(!duration||!nowTrack){toast('먼저 재생할 음원을 열어 주세요.');return}
 if(mkOpen())return;
 const key=mkKey(nowTrack.id),draft=getPref(key,null);
 if(draft&&text!==null&&draft.raw!==text&&!confirm('이 곡에 임시 저장한 작업이 있습니다. 새 가사로 바꿀까요?'))return;
 if($('editor').open)$('editor').close();
 audio.pause();clearRange();stopLoop();dropWarm();finishFade();
 if(mode!=='edit')switchTo('edit');
 const keep=draft&&(text===null||text===draft.raw);
 maker={key,id:nowTrack.id,revision:revision(nowTrack),initial:msNow(),speed:audio.playbackRate,changed:false,
   baseText:keep?draft.baseText:'',times:keep?draft.times:[],index:keep?draft.index:0,undo:[],redo:[],
   version:keep?draft.version:0,frame:-1};
 const modal=$('syncMaker');
 modal.dataset.phase='input';
 show('mkTitle',label(nowTrack));show('mkStatus',keep?'임시본 불러옴':'');
 $('mkText').value=text??draft?.raw??'';
 $('mkCurrent').disabled=!doc.rows.length||doc.sub;
 $('mkCurrent').title=doc.sub?'SRT·VTT 자막은 가사 편집에서 수정하세요.':'보정된 현재 LRC를 가져옵니다.';
 $('mkSpeed').value=$('speed').value;
 $('mkSeek').max=duration;show('mkDuration',clock(duration));
 mkAlert();makerInput();modal.showModal();
 if(keep&&draft.revision!==maker.revision){
  mkAlert('음원 또는 연결 가사가 바뀌었습니다. 기존 임시본의 시각을 확인하세요.');
 }else if(keep&&draft.phase==='tap'&&draft.baseText===draft.raw){
  beginMarking();seek(clamp(draft.position||0,0,duration));
 }else {
  $('mkText').focus();$('mkText').setSelectionRange(0,0);$('mkText').scrollTop=0;
 }
 if(text!==null&&!keep)draftChanged();
}
async function makerFile(file){
 if(!file||!maker)return;
 const instance=maker;
 try{
  if(!/\.(txt|lrc)$/i.test(file.name))throw Error('TXT 또는 LRC 파일을 선택하세요.');
  const text=await readLyricText(file);
  if(instance!==maker||mkTapping())return;
  putText(text);
 }catch(e){if(instance===maker)mkAlert(e.message)}
}
function putText(text){
 if($('mkText').value.trim()&&text!==$('mkText').value&&!confirm('입력된 원문을 바꿀까요?'))return;
 $('mkText').value=text;$('mkText').setSelectionRange(0,0);$('mkText').scrollTop=0;
 makerInput();draftChanged();mkAlert();
}
function leaveMaker(discard=false){
 if(!maker)return;
 if(!discard&&mkTapping())maker.changed=true;
 if(!discard&&!keepDraft()&&!confirm('임시 저장에 실패했습니다. 그래도 닫을까요?'))return;
 const {initial,speed}=maker;
 audio.pause();audio.playbackRate=speed;
 clearTimeout(makerTimer);maker=null;$('syncMaker').close();
 seek(initial);render(true);
}
function beginMarking(){
 const m=maker,raw=$('mkText').value;let source;
 try{source=makerSource(raw)}catch(e){mkAlert(e.message);return}
 const same=m.baseText===raw&&m.times.length===source.lines.length;
 if(!same){
   if(m.baseText&&m.times.some(t=>t!==null)){
    const old=makerSource(m.baseText);
    if(source.lines.length===old.lines.length){
     source.times=source.times.map((time,i)=>time??m.times[i]);
    }else if(!confirm('줄 수가 바뀌어 이전에 찍은 시간은 초기화됩니다. 계속할까요?'))return;
   }
   m.times=source.times;m.undo=[];m.redo=[];
   const first=m.times.indexOf(null);m.index=first<0?0:first;
   seek(0);
 }
 m.lines=source.lines;m.meta=source.meta;m.baseText=raw;
 m.index=clamp(m.index,0,m.lines.length);
 m.times=m.times.map(t=>Number.isFinite(t)&&t>=0&&t<duration?t:null);
 m.frame=-1;mkAlert();$('syncMaker').dataset.phase='tap';
 const frag=document.createDocumentFragment();
 m.lines.forEach(({text},i)=>{
   const row=elementButton('mkRow','',()=>selectCue(i));
   row.append(make('span','mkNo',String(i+1).padStart(2,'0')),make('span','mkLyric',plain(text)||'♪'),make('time','',''));
   frag.append(row);
 });
 $('mkRows').replaceChildren(frag);updateCues(true);draftChanged();
 $('mkMark').focus({preventScroll:true});
}
function selectCue(i){
 audio.pause();const m=maker;m.index=i;
 if(m.times[i]!==null)seek(Math.max(0,m.times[i]-1000));
 updateCues();draftChanged();mkAlert();
}
function updateCues(allRows=false,changed=-1){
 const m=maker,n=m.lines.length,i=m.index,ready=i===n;
 const count=m.times.reduce((a,t)=>a+Number(t!==null),0);
 show('mkIndex',ready?'입력 완료':(i+1)+'번째 줄');show('mkProgress',count+' / '+n);
 $('mkDone').style.width=(count/n*100)+'%';
 const line=k=>m.lines[k]?plain(m.lines[k].text)||'♪':'';
 show('mkPrev',line(i-1));show('mkNow',ready?'모든 줄을 찍었습니다':line(i));
 show('mkNext',ready?'목록에서 다시 찍을 줄을 선택할 수 있습니다.':line(i+1));
 $('mkNow').classList.toggle('mkLong',line(i).length>25);
 const box=$('mkRows');
 const draw=k=>{
  const row=box.children[k];if(!row)return;
  row.classList.toggle('mkChosen',i===k);row.classList.toggle('mkTimed',m.times[k]!==null);
  row.lastChild.textContent=m.times[k]===null?'--:--.--':clock(m.times[k],true);
 };
 if(allRows)m.lines.forEach((_,j)=>draw(j));else new Set([changed,i,m.previous]).forEach(draw);
 m.previous=i;
 const target=box.children[Math.min(i,n-1)];
 if(target)box.scrollTop=target.offsetTop-(box.clientHeight-target.offsetHeight)/2;
 $('mkNow').scrollTop=0;
 $('mkUndo').disabled=!m.undo.length;$('mkRedo').disabled=!m.redo.length;
 $('mkMark').disabled=ready;$('mkApply').disabled=count!==n;$('mkListen').disabled=!count;
 $('mkMark').querySelector('span').textContent=ready?'시간 기록 완료':m.times[i]===null?'현재 시간 찍기':'이 줄 다시 찍기';
 m.frame=-1;makerClock();
}
function recordCue(){
 const m=maker,i=m.index,t=msNow();
 if(i>=m.lines.length)return;
 if(t<0||t>=duration){mkAlert('음원 끝보다 앞에서 시간을 찍어 주세요.');return}
 const prev=m.times.slice(0,i).findLast(v=>v!==null),after=m.times.slice(i+1).find(v=>v!==null);
 if(prev!==undefined&&t<=prev){mkAlert('앞줄의 '+clock(prev,true)+'보다 늦은 시각을 선택하세요.');return}
 if(after!==undefined&&t>=after){mkAlert('다음 줄의 '+clock(after,true)+'보다 앞에서 찍어 주세요.');return}
 const before=m.times[i];
 m.times[i]=t;
 let next=i+1;
 if(before!==null||next===m.lines.length){
   const pending=m.times.indexOf(null);
   if(pending>=0)next=pending;
   else if(before!==null)next=m.lines.length;
 }
 m.undo.push({i,before,t,next});m.redo=[];m.index=next;
 if(next===m.lines.length)audio.pause();
 mkAlert();updateCues(false,i);draftChanged();
}
function undoCue(redo=false){
 const m=maker,src=redo?m.redo:m.undo,dest=redo?m.undo:m.redo;
 if(!src.length)return;
 const op=src.pop();dest.push(op);audio.pause();
 m.times[op.i]=redo?op.t:op.before;m.index=redo?op.next:op.i;
 seek(Math.max(0,op.t-(redo?0:1000)));mkAlert();updateCues(false,op.i);draftChanged();
}
function listenCue(){
 const m=maker;let t=m.times.slice(0,m.index).findLast(t=>t!==null);
 if(t===undefined)t=m.times.find(t=>t!==null);
 if(t!==undefined){seek(Math.max(0,t-1000));start()}
}

function makerOutput(m){
 if(!m.lines?.length||m.times.some(t=>t===null))throw Error('모든 줄의 시간을 먼저 찍어 주세요.');
 const raw=m.meta.slice();
 m.lines.forEach(({text,base},i)=>{
   const t=m.times[i];
   if(!Number.isFinite(t)||t<0||t>=duration||i>0&&t<m.times[i-1])throw Error((i+1)+'번째 줄의 시각을 확인하세요.');
   raw.push('['+clock(t,true)+']'+(base===null?text:shiftWords(text,t-base)));
 });
 const data=parseLyrics(raw.join('\n'));
 if(data.notes.length||data.rows.length!==m.lines.length)throw Error('가사에 잘못된 시각 표시가 있습니다. 원문을 확인하세요.');
 return data;
}
function applyMaker(){
 const m=maker;if(!m||m.id!==nowTrack?.id)return;
 let data;try{data=makerOutput(m)}catch(e){mkAlert(e.message);return}
 if(dirty&&!confirm('편집기에 저장하지 않은 수정이 있습니다. 방금 찍은 가사로 바꿀까요?'))return;
 const pos=m.times[0];keepDraft();
 appliedDraft={key:m.key,version:m.version};
 leaveMaker(true);
 doc=data;dirty=true;delta=0;lyricName=nowTrack.title+'.lrc';embedded=false;
 setTrack();drawList();seek(Math.max(0,pos-1000));render(true);
 toast('시간을 반영했습니다. LRC 저장을 눌러 파일로 저장하세요.');
}
function makerClock(){
 if(!maker||!mkTapping())return;
 const el=$('mkPlay'),paused=audio.paused;
 if(maker.paused!==paused){maker.paused=paused;buttonIcon('mkPlay',paused?'play':'pause',paused?'재생 (Space)':'일시 정지 (Space)')}
 const time=msNow();show('mkElapsed',clock(time));$('mkSeek').value=time;
 const c=$('mkCanvas'),r=devicePixelRatio||1,w=Math.round(c.clientWidth*r),h=Math.round(c.clientHeight*r);
 if(!w||!h||!duration)return;
 const pos=Math.floor(w*time/duration);
 if(maker.frame===pos&&c.width===w&&c.height===h&&maker.peaks===peaks)return;
 maker.frame=pos;maker.peaks=peaks;
 if(c.width!==w||c.height!==h){c.width=w;c.height=h}
 const g=c.getContext('2d');g.clearRect(0,0,w,h);
 if(peaks){
   const n=Math.max(1,Math.floor(w/(3*r)));
   for(let i=0;i<n;i++){
    const x=i*w/n,l=Math.max(2,Math.min(1,peaks[Math.floor(i*peaks.length/n)]*1.25)*h);
    g.fillStyle=x<=pos?'#ba9bff':'#55536b';g.fillRect(x,(h-l)/2,1.75*r,l);
   }
 }else{g.fillStyle='#524f65';g.fillRect(0,h/2-2,w,4);g.fillStyle='#c6abff';g.fillRect(0,h/2-2,pos,4)}
 g.fillStyle='#84e4c8';for(const t of maker.times)if(t!==null)g.fillRect(t*w/duration,0,1.5*r,h*.27);
 g.fillStyle='#fff';g.fillRect(pos,0,2*r,h);
}
function initMaker(){
 on('makeSync',()=>openMaker());
 on('fromRaw',()=>openMaker($('raw').value||null));
 on('mkClose',()=>leaveMaker());
 $('syncMaker').addEventListener('cancel',e=>{e.preventDefault();leaveMaker()});
 $('mkText').oninput=()=>{mkAlert();makerInput();draftChanged()};
 on('mkLoad',()=>$('mkFile').click());
 $('mkFile').onchange=e=>{makerFile(e.target.files[0]);e.target.value=''};
 on('mkCurrent',()=>putText(exportLyrics(doc,delta)));
 on('mkDiscard',()=>{
   if(!confirm('이 곡에 임시 저장한 가사와 찍은 시간을 지울까요?'))return;
   try{localStorage.removeItem(maker.key)}catch{mkAlert('임시본을 삭제할 수 없습니다.');return}
   leaveMaker(true);
 });
 on('mkBegin',beginMarking);
 on('mkEdit',()=>{audio.pause();$('syncMaker').dataset.phase='input';makerInput();mkAlert();draftChanged();$('mkText').focus()});
 $('mkSpeed').innerHTML=$('speed').innerHTML;
 $('mkSpeed').onchange=()=>{audio.playbackRate=+$('mkSpeed').value;$('mkSpeed').blur()};
 $('mkSeek').oninput=e=>seek(+e.target.value);
 on('mkPlay',toggle);on('mkBack',()=>seek(msNow()-2000));on('mkAhead',()=>seek(msNow()+2000));
 on('mkListen',listenCue);on('mkMark',recordCue);on('mkUndo',()=>undoCue());on('mkRedo',()=>undoCue(true));on('mkApply',applyMaker);
 new ResizeObserver(()=>{if(mkTapping())makerClock()}).observe($('mkCanvas'));
 new ResizeObserver(()=>{if(mkTapping()&&maker.lines)updateCues()}).observe($('mkRows'));
 window.addEventListener('pagehide',keepDraft);
 document.addEventListener('keydown',e=>{
   if(e.isComposing||e.altKey||e.metaKey)return;
   if(e.ctrlKey&&e.code==='KeyT'&&!document.querySelector('dialog[open]')){
    e.preventDefault();if(!e.repeat)openMaker();return;
   }
   if(!mkTapping()||e.target.matches('select'))return;
   let fn;
   if(e.ctrlKey){
    if(e.code==='KeyZ')fn=()=>undoCue(e.shiftKey);
    if(e.code==='KeyY')fn=()=>undoCue(true);
   }else if(e.key==='Enter')fn=recordCue;
   else if(e.code==='Space')fn=toggle;
   else if(e.key==='ArrowLeft'||e.key==='ArrowRight')fn=()=>seek(msNow()+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?100:2000));
   if(fn){
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat||e.key.startsWith('Arrow'))fn();
   }
 },true);
}
