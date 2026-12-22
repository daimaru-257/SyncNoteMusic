// Local preferences and per-file annotations live in the WebView profile.
const config={warm:true,gapless:true,glass:true,albumBackdrop:true,pairLines:true,fade:0,keepAlbum:true,showSub:true,immersive:true,breaks:true,...getPref('listening',{})};
const historyById=getPref('listens',{}), annotations=getPref('annotations',{});
let lastBreak=false,idleHandle=0,sleepAt=0,smartTab='recent',notesTimer,historyTimer;
function revision(t){
 return t.manual?'manual-'+t.manual.name+'-'+t.manual.size+'-'+t.manual.lastModified:t.revision||t.id;
}
function noteFor(t){
 const r=annotations[t?.id];return t&&r&&r.rev===revision(t)?r:null;
}
function currentNote(){
 if(!nowTrack)return {};
 return noteFor(nowTrack)||(annotations[nowTrack.id]={rev:revision(nowTrack)});
}
function savedOffset(){return noteFor(nowTrack)?.offset||0}
function stash(){clearTimeout(notesTimer);storePref('annotations',annotations)}
function rememberOffset(){
 if(!nowTrack)return;
 const n=currentNote();n.offset=delta;n.reviewed=false;stash();
}
function markState(){
 if(!nowTrack||!issues)return;
 const n=currentNote();
 if(dirty)n.reviewed=false;
 if(duration&&!dirty){
  n.has=!!doc.rows.length;n.errors=!!issues.messages.length;
  clearTimeout(notesTimer);notesTimer=setTimeout(stash,350);
 }
 $('review').disabled=!doc.rows.length||!duration||dirty;
 $('review').classList.toggle('verified',!!n.reviewed);
 $('review').innerHTML=icon('ok')+(n.reviewed?'검수 취소':'검수 완료');
 $('review').title=dirty?'먼저 수정된 LRC를 저장하세요.':n.reviewed?'검수 완료 표시 취소':'직접 들어 본 곡을 검수 완료로 표시';
}
function statusOf(t){
 const n=noteFor(t);
 if(live(t)&&dirty)return '수정 중';
 if(n?.reviewed)return '검수 완료';
 if(n?.errors)return '시간 확인';
 if(n?.has===false)return t.lyric?'시간 확인':'없음';
 return n?.has||hasDemo(t)||t.manual||t.lyric?'가사':t.embedded?'내장':'없음';
}
function refreshSmart(){
 if(mode==='library'&&page==='smart'&&!$('smartPanel').hidden){
   const top=$('shelf').scrollTop;fill();$('shelf').scrollTop=top;
 }
}
let sampleTrack=null,samplePos=0,sampleWhen=0,playedInRun=0,runCounted=false;
function stats(t){return historyById[t.id]||{ms:0,plays:0,last:0}}
function flushHistory(){if(historyTimer){clearTimeout(historyTimer);historyTimer=0;storePref('listens',historyById);storePref('daily26',daily26)}}
function listeningTick(finalSample=false){
 const when=performance.now(),pos=audio.currentTime,elapsed=when-sampleWhen;
 if(nowTrack&&sampleTrack===nowTrack.id&&duration&&(finalSample||!audio.paused)&&!audio.seeking&&mode!=='edit'&&loop<0&&abA===null&&!listen27&&!beat&&!$('syncMaker').open&&sampleWhen>0&&elapsed>0){
  const moved=(pos-samplePos)*1000/audio.playbackRate;
  if(moved>0&&Math.abs(moved-elapsed)<Math.max(160,elapsed*.15)){
   const n=historyById[nowTrack.id]??=stats(nowTrack);
   const ms=Math.round(Math.min(moved,elapsed)),first=!n.last;
   playedInRun+=ms;n.ms+=ms;n.last=Date.now();
   const counted=!runCounted&&playedInRun>=Math.min(30000,duration*.5);
   recordDay(nowTrack.id,ms,counted);
   if(counted){n.plays++;runCounted=true;refreshSmart()}
   else if(first||ruleId&&Math.floor((n.ms-ms)/60000)!==Math.floor(n.ms/60000))refreshSmart();
   if(!historyTimer)historyTimer=setTimeout(flushHistory,3500);
  }
 }
 sampleTrack=nowTrack?.id;sampleWhen=when;samplePos=pos;
}
function spanTime(ms){
 const sec=Math.floor(ms/1000);
 return sec<60?sec+'초':sec<3600?Math.floor(sec/60)+'분':Math.floor(sec/3600)+'시간 '+Math.floor(sec%3600/60)+'분';
}
function statsLabel(t){
 const h=stats(t);
 return t.artist+(h.last?'  ·  '+h.plays+'회  ·  '+spanTime(h.ms):'');
}
function smartSongs(data){
 const total=data.reduce((n,t)=>n+stats(t).ms,0);
 const played=data.filter(t=>stats(t).last);
 const done=data.filter(t=>statusOf(t)==='검수 완료');
 const sums=[['감상 시간',spanTime(total)],['들어 본 곡',played.length+'곡'],['검수 완료',done.length+'곡']];
 $('summary').replaceChildren(...sums.map(([a,b])=>{const d=make('div','','');d.append(make('span','',a),make('strong','',b));return d}));
 const matching=resolveSmart(data);if(matching)return matching;
 const day=86400000;
 const tabs={
  recent:['최근 재생',()=>played.sort((a,b)=>stats(b).last-stats(a).last)],
  top:['자주 듣는 곡',()=>played.filter(t=>stats(t).plays).sort((a,b)=>stats(b).plays-stats(a).plays||stats(b).ms-stats(a).ms)],
  added:['최근 추가',()=>data.filter(t=>hasDemo(t)||Date.now()-t.date<30*day).sort((a,b)=>b.date-a.date)],
  fresh:['아직 안 들은 곡',()=>data.filter(t=>!stats(t).last)],
  old:['한동안 안 들은 곡',()=>played.filter(t=>Date.now()-stats(t).last>60*day)],
  missing:['가사 없음',()=>data.filter(t=>statusOf(t)==='없음')],
  check:['시간 확인',()=>data.filter(t=>statusOf(t)==='시간 확인')],
  todo:['검수 대기',()=>data.filter(t=>!['없음','검수 완료'].includes(statusOf(t)))],
  done:['검수 완료',()=>done],
  drafts:['가사 임시본',()=>{
    const keys=new Set(Object.keys(localStorage).filter(k=>k.startsWith('tapDraft.v1.')));
    return data.filter(t=>keys.has(mkKey(t.id)));
  }]
 };
 const menu=$('smartSelect');
 if(!menu.length)for(const [key,[name]] of Object.entries(tabs))menu.add(new Option(name,key));
 menu.value=smartTab;
 menu.onchange=()=>{smartTab=menu.value;fill();$('shelf').scrollTop=0};
 $('filters').replaceChildren(...Object.entries(tabs).map(([k,[title]])=>{
  const b=elementButton(k===smartTab?'picked':'',title,()=>{smartTab=k;fill();$('shelf').scrollTop=0});
  b.setAttribute('aria-pressed',smartTab===k);return b;
 }));
 const result=tabs[smartTab][1]();
 const hint=({drafts:'곡을 선택한 뒤 Ctrl + T를 눌러 시간 찍기를 이어가세요.',added:'지난 30일 동안 보관함에 등록한 곡',old:'60일 넘게 듣지 않은 곡',missing:'외부 가사와 내장 가사 태그가 없는 곡',check:'열어 본 가사에서 발견한 시간 문제',todo:'가사를 듣고 싱크 편집에서 완료로 표시하세요.',done:'직접 검수를 마친 곡'})[smartTab]||'30초 또는 곡의 절반을 들으면 1회로 집계합니다. 편집과 구간 반복은 제외합니다.';
 show('smartHint',result.length+'곡　'+hint);
 return result;
}
function wakeControls(){
 clearTimeout(idleHandle);document.body.classList.remove('quiet');
 if(config.immersive&&mode==='focus'&&!audio.paused&&!dirty&&loop<0&&!document.querySelector('dialog[open]'))
  idleHandle=setTimeout(()=>{if(mode==='focus'&&!audio.paused&&!dirty&&loop<0&&!document.querySelector('dialog[open]'))document.body.classList.add('quiet')},4800);
}
function sleepTick(){
 if(sleepAt&&Date.now()>=sleepAt){sleepAt=0;finishFade();audio.pause();toast('취침 타이머가 재생을 멈췄습니다.')}
 const left=sleepAt?Math.max(0,Math.ceil((sleepAt-Date.now())/1000)):0;
 $('playOpts').classList.toggle('toggled',!!left);
 const label=left?Math.floor(left/60)+':'+pad(left%60)+' 남음':'꺼짐';
 show('remaining',label);$('playOpts').title='재생 설정 · 취침 타이머 '+label;
}
function showListenPage(lyrics){
 $('audioTab').setAttribute('aria-pressed',!lyrics);
 $('lyricsTab').setAttribute('aria-pressed',lyrics);
 $('versePrefs').hidden=!lyrics;$('transitions').hidden=$('sleepPrefs').hidden=lyrics;
}
function initListening(){
 on('audioTab',()=>showListenPage(false));on('lyricsTab',()=>showListenPage(true));
 document.addEventListener('keydown',e=>{
  if(e.code!=='KeyI'||e.ctrlKey||e.altKey||e.metaKey||e.repeat||mode!=='focus'||
     document.querySelector('dialog[open]')||e.target.matches('input,select,textarea'))return;
  e.preventDefault();e.stopImmediatePropagation();clearTimeout(idleHandle);
  document.body.classList.toggle('quiet');
 },true);
 on('review',()=>{
  const n=currentNote();
  if(!n.reviewed&&issues.messages.length&&!confirm('시간 경고가 남아 있습니다. 확인을 마친 곡으로 표시할까요?'))return;
  n.reviewed=!n.reviewed;markState();stash();fill();toast(n.reviewed?'검수 완료로 표시했습니다.':'검수 표시를 해제했습니다.');
 });
 function prefsChanged(){
  for(const k of Object.keys(config)){
   const el=$(k);if(!el)continue;
   if(k==='fade')el.value=config.fade;else el.checked=config[k];
  }
  document.body.classList.toggle('albumBackdrop',config.albumBackdrop);
  document.body.classList.toggle('frostedPlayer',config.glass);
  $('gapless').disabled=$('fade').disabled=!config.warm;$('keepAlbum').disabled=!config.warm||!config.fade;
  $('subToggle').setAttribute('aria-pressed',config.showSub);
  $('subToggle').title=config.showSub?'번역 숨기기':'번역 보기';
  storePref('listening',config);wakeControls();render(true);
 }
 for(const k of Object.keys(config))if($(k))$(k).onchange=()=>{
   if(k==='pairLines')cachedDoc=null;
   config[k]=k==='fade'?+$(k).value:$(k).checked;
   if(['warm','gapless','fade','keepAlbum'].includes(k))dropWarm();
   prefsChanged();
 };
 on('subToggle',()=>{config.showSub=!config.showSub;prefsChanged()});
 for(const id of ['soundPrefs','playOpts'])on(id,()=>{showListenPage(false);sleepTick();$('listening').showModal()});
 for(const m of [0,15,30,45,60])$('sleeps').append(elementButton('',m?m+'분':'해제',()=>{sleepAt=m?Date.now()+m*60000:0;sleepTick()}));
 for(const event of ['pointermove','pointerdown','keydown','focusin'])document.addEventListener(event,wakeControls,{passive:true});
 for(const d of all('dialog'))d.addEventListener('close',wakeControls);
 window.addEventListener('pagehide',()=>{stash();flushHistory()});
 setInterval(()=>{sleepTick();listeningTick();if(page==='smart'&&mode==='library'&&!audio.paused&&!$('smartPanel').hidden)$('summary').querySelector('strong').textContent=spanTime(songs.reduce((n,t)=>n+stats(t).ms,0))},1000);
 prefsChanged();sleepTick();
}

function breakAt(i,t){
 if(!config.breaks||!doc.rows.length)return false;
 const a=doc.rows[i],b=doc.rows[i+1];
 if(!a)return doc.rows[0].start>5500;
 if(!b)return false;
 if(a.end!==null)return t>=a.end&&b.start-a.end>4000;
 if(!a.text)return b.start-a.start>4000;
 if(b.start-a.start<10000)return false;
 const tags=Array.from(a.text.matchAll(wordPattern),m=>parseTime(m[1])).filter(Number.isFinite);
 return t>=Math.max(a.start+5500,(tags.at(-1)||0)+1300);
}
// Pair only exact timestamps for display. The editable document retains every source row.
function previewText(s){return plain(unrole33(s)).split(/\s+\|\|\s+/)[0]}
let cachedDoc,displayRows;
function displayLines(){
 if(cachedDoc===doc)return displayRows;
 cachedDoc=doc;displayRows=[];
 doc.rows.forEach((r,i)=>{
  const role=role33(r.text),parts=unrole33(r.text).split(/\s+\|\|(?:\s+|$)/),prev=displayRows.at(-1);
  if(role&&prev?.role&&!prev.partner&&prev.start===r.start&&role!==prev.role&&role!=='AB'&&prev.role!=='AB'){
   prev.partner={role,text:parts[0],reading:parts.length>2?parts[1]:'',translation:parts.at(-1)===parts[0]?'':parts.at(-1)};prev.last=i;
  }else if(!role&&!prev?.role&&config.pairLines&&!doc.sub&&prev&&prev.start===r.start&&!prev.translation&&parts.length===1&&prev.text&&r.text&&
   /[가-힣]/.test(prev.text)!==/[가-힣]/.test(r.text)){
    if(/[가-힣]/.test(prev.text)){prev.translation=prev.text;prev.text=r.text}
    else prev.translation=r.text;
    prev.last=i;prev.pair=true;
  }else displayRows.push({role,start:r.start,text:parts[0],reading:parts.length>2?parts[1]:'',translation:parts.slice(parts.length>2?2:1).join(' '),first:i,last:i});
 });
 return displayRows;
}
function appendWords(el,s){
 let pos=0,time=null,lastWord=null;
 function piece(str){
  if(!str)return;
  const node=make('span','',str);el.append(node);
  if(time!==null){lastWord={node,time,end:Infinity};spans.push(lastWord)}
 }
 for(const m of s.matchAll(wordPattern)){
  const t=parseTime(m[1]);if(!Number.isFinite(t))continue;
  piece(s.slice(pos,m.index));
  if(lastWord)lastWord.end=t;
  time=t;pos=m.index+m[0].length;
 }
 piece(s.slice(pos));
}
function htmlVerse(i,gap){
 const rows=displayLines(),index=rows.findIndex(r=>r.first<=i&&r.last>=i);
 $('subToggle').hidden=!rows.some(r=>r.translation||r.reading);
 for(const box of all('.verse')){
  const oldLine=box.querySelector('.active');const priorTop=oldLine?.getBoundingClientRect().top;
  box.replaceChildren();
  if(!rows.length){box.append(elementButton('noLyric','가사 열기',()=>$('lyricsInput').click(),'file'));continue}
  const compact=box.classList.contains('miniVerse'),count=compact?1:2;
  for(let k=-count;k<=count;k++){
   const blank=k===0&&(lastBreak||gap||index<0);
   const n=index+k+((lastBreak||gap)&&k<0?1:0);
   const r=rows[n],val=blank?'♪':r?plain(r.text)||'♪':'';
   const el=elementButton('lyric'+(!k?' active':Math.abs(k)===2?' faint':''),val,()=>jump(r.first));
   if(!k&&lastBreak){
    el.classList.add('interlude');el.replaceChildren();
    for(let j=0;j<3;j++)el.append(make('i','',''));
    el.append(make('span','breakCount',''));
    el.setAttribute('aria-label',index<0?'전주':'간주');
   }else if(!blank&&r){
    if(r.role)el.dataset.part33=r.role;
    if(!k&&r.text){el.replaceChildren();appendWords(el,r.text)}
    if(r.reading&&config.showSub&&!k){const line=make('span','translation reading30','');appendWords(line,r.reading);el.append(line)}
    if(r.translation&&config.showSub&&(!k||!compact)){
     const sub=make('span','translation',plain(r.translation));el.append(sub);
     if(!k){sub.replaceChildren();appendWords(sub,r.translation)}
    }
    if(r.partner){
     const partner=make('span','partner33','');partner.dataset.part33=r.partner.role;
     if(k)partner.textContent=plain(r.partner.text);else appendWords(partner,r.partner.text);
     if(!k&&config.showSub)for(const s of [r.partner.reading,r.partner.translation])if(s)partner.append(make('span','translation',plain(s)));
     el.append(partner);
    }
   }
   el.disabled=blank||!r||!val;el.title=val;
   if(val.length>18){el.style.fontSize='0.76em';el.classList.add('long')}
   if(val.length>36)el.style.fontSize='0.62em';
   box.append(el);
  }
  if(oldLine&&priorTop!==undefined&&i!==at&&Math.abs(i-at)===1&&motionAllowed28()){
    const incoming=box.querySelector('.active');
    const dist=Math.max(18,Math.min(80,incoming.offsetHeight*.8))*(i>at?1:-1);
    for(const line of box.children)line.animate([{transform:'translateY('+dist+'px)'},{transform:'translateY(0)'}],{duration:360,easing:'cubic-bezier(.2,.75,.24,1)'});
  }
 }
}
let previousCountdown='';
function paintCountdown(ms,force){
 const next=doc.rows[at+1];if(!next)return;
 const seconds=Math.max(1,Math.ceil((next.start+doc.adjust+delta-ms)/1000));
 const text=(at<0?'전주':'간주')+' · '+seconds+'초';
 if(!force&&previousCountdown===text)return;
 previousCountdown=text;
 for(const el of all('.breakCount')){
   el.textContent=text;el.parentElement.setAttribute('aria-label',text);
 }
}
