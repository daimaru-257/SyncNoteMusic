'use strict';
const $=id=>document.getElementById(id);
const send=(op,args={})=>window.Android.post(JSON.stringify({op,...args}));
const node=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
const click=(id,fn)=>$(id).onclick=fn;
function btn(name,fn,icon,cls=''){
 const el=node('button',cls,name);el.onclick=fn;if(icon)el.prepend(svg(icon));return el;
}
function iconBtn(icon,label,fn){const b=btn('',fn,icon);b.setAttribute('aria-label',label);return b}
function icon(el,name,alt){
 if(el.dataset.icon!==name){el.replaceChildren(svg(name));el.dataset.icon=name}
 if(alt)el.setAttribute('aria-label',alt);
}
for(const b of document.querySelectorAll('[data-i]'))b.prepend(svg(b.dataset.i));
const short=t=>Math.floor(t/60000)+':'+pad(Math.floor(t/1000)%60);
const pref=(key,base)=>{try{return JSON.parse(localStorage.getItem(key))??base}catch{return base}};
function store(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{toast('저장 공간이 부족합니다. LRC 파일로 내보내세요.');return false}}
const transientDrafts=new Map();
function saveDraft(key,value){
 if(store(key,value))transientDrafts.delete(key);
 else transientDrafts.set(key,value);
}
function readDraft(key){return transientDrafts.get(key)??pref(key,null)}
function forget(key){transientDrafts.delete(key);localStorage.removeItem(key)}
let timer;
function toast(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2800)}
const prefs={dark:false,fontsize:24,screen:false,sort:0,...pref('prefs',{})};
const likes=new Set(pref('likes',[])),lists=pref('lists',[]),marks=pref('marks',{});
let tracks=[],byID=new Map(),collection=[],displayed=[],tab=0,inside=null,showDemos=pref('demo',false),shuffled=false,linear=[];
let id='',song=null,playing=false,time=0,lengthMs=0,queue=[],repeat=0,speed=1,loopA=-1,loopB=-1,timerLeft=0,seeking=false;
let doc=parseLyrics(''),delta=0,undo=[],loaded=false,active=-2,hold=0,view='library',mode='cover',sheetType='',lastFocus;
const titleOf=t=>t.artist+' · '+t.title;
const lookup=key=>byID.get(key);
const ids=items=>items.map(t=>t.id);
const queueTracks=()=>queue.map(lookup).filter(Boolean);
const isDemo=t=>Number.isInteger(t.demo);
const link=t=>t.lyrics||!!pref('edit.'+t.id,null)?.raw;
function art(el,t){
 el.className='art';el.replaceChildren();el.removeAttribute('style');
 if(isDemo(t)){el.classList.add('stock');el.style.backgroundPosition=(t.demo%3)*50+'% '+(t.demo>2?100:0)+'%'}
 else if(t.cover)el.style.backgroundImage='url("art/'+t.id+'")';
 else{el.classList.add('blank');const hue=parseInt(t.id.slice(0,4),16)%360;el.style.backgroundImage='linear-gradient(140deg,hsl('+hue+' 45% 69%),hsl('+(hue+35)+' 46% 30%))';el.append(svg('note'))}
}
function chooseView(name){
 view=name;$('library').hidden=name!=='library';$('player').hidden=name!=='player';
 send('screen',{value:prefs.screen&&name==='player'});
 if(name==='player'){hold=0;requestAnimationFrame(()=>paint(true))}
}
function changeMode(v){
 mode=v;$('player').classList.toggle('lyric',v==='lyric');$('lines').hidden=v!=='lyric';$('follow').hidden=true;
 for(const m of ['cover','lyric'])$(m+'Mode').classList.toggle('on',v===m);
 hold=0;requestAnimationFrame(()=>paint(true));
}
function closeSheet(){pendingStamp=null;if($('shade').hidden)return;$('shade').hidden=true;sheetType='';$('content').replaceChildren();lastFocus?.focus?.({preventScroll:true})}
function sheet(name,type='menu'){
 if($('shade').hidden)lastFocus=document.activeElement;
 $('shade').hidden=false;sheetType=type;$('sheetTitle').textContent=name;
 const box=$('content');box.replaceChildren();box.scrollTop=0;$('close').focus({preventScroll:true});return box;
}
function action(box,name,ico,fn){const b=btn(name,fn,ico,'action');box.append(b);return b}
function group(box){const g=node('div','group');box.append(g);return g}
function confirmSheet(text,fn){const box=sheet('확인');box.append(node('p','',text));const g=group(box);g.append(btn('취소',closeSheet),btn('확인',()=>{closeSheet();fn()},null,'accent'))}
window.goBack=()=>{
 if(sheetType){closeSheet();return true}
 if(view==='player'){if(mode==='lyric')changeMode('cover');else chooseView('library');return true}
 if(!$('searchbox').hidden){$('clear').click();return true}
 if(inside){inside=null;renderLibrary();return true}
 if(tab!==0){goTab(0);return true}
 return false;
};
function shuffledCopy(items,first){
 const a=items.filter(k=>k!==first);
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return first?[first,...a]:a;
}
function startTrack(t,items,mix=false){
 if(!t)return;
 closeSheet();linear=ids(items);shuffled=mix;
 const q=mix?shuffledCopy(linear,t.id):linear;
 send('open',{id:t.id,queue:q});chooseView('player');changeMode('cover');
}
function toggle(){if(id)send(playing?'pause':'play')}
function seek(ms){time=clamp(Math.round(ms),0,lengthMs||Number.MAX_SAFE_INTEGER);send('seek',{value:time});paint(true)}
function favorite(t){
 if(likes.has(t.id))likes.delete(t.id);else likes.add(t.id);
 store('likes',[...likes]);paintHeart();renderLibrary(true);
}
function paintHeart(){const on=likes.has(id);$('heart').classList.toggle('on',on);$('heart').setAttribute('aria-pressed',on)}
function desc(name,sub){const el=node('span','desc');el.append(node('b','',name),node('small','',sub));return el}
function row(t,items){
 const el=node('div','row');el.dataset.id=t.id;el.classList.toggle('current',t.id===id);
 const play=btn('',()=>startTrack(t,items),null,'track'),pic=node('i');art(pic,t);play.append(pic,desc(t.title,t.artist+(link(t)?'  ·  가사':'')));
 const like=iconBtn('heart','좋아요',()=>favorite(t));like.classList.toggle('on',likes.has(t.id));like.setAttribute('aria-pressed',likes.has(t.id));
 el.append(play,like,iconBtn('more',t.title+' 더 보기',()=>trackMenu(t)));return el;
}
function goTab(i){tab=i;inside=null;$('query').value='';renderLibrary()}
function renderLibrary(keep=false){
 const root=$('shelf'),top=keep?root.scrollTop:0;root.replaceChildren();root.className='';
 const expanded=keep?root.dataset.limit:0;
 const personal=tracks.filter(t=>!isDemo(t)),demo=showDemos||!personal.length;
 collection=tracks.filter(t=>isDemo(t)===demo);
 [...$('tabs').children].forEach((b,i)=>{b.classList.toggle('on',tab===i);b.setAttribute('aria-pressed',tab===i)});
 const q=$('query').value.trim().toLowerCase();
 let items=collection.filter(t=>!q||[t.title,t.artist,t.album].join(' ').toLowerCase().includes(q));
 if(prefs.sort===1)items.sort((a,b)=>a.title.localeCompare(b.title,'ko'));
 if(prefs.sort===2)items.sort((a,b)=>a.artist.localeCompare(b.artist,'ko'));
 if(tab===2)items=items.filter(t=>likes.has(t.id));
 if(tab===1&&inside)items=items.filter(t=>albumKey(t)===inside.key);
 if(tab===3&&inside)items=inside.ids.map(lookup).filter(t=>t&&(!q||[t.title,t.artist,t.album].join(' ').toLowerCase().includes(q)));
 displayed=items;$('up').hidden=!inside;
 $('heading').textContent=inside?inside.name:(demo?'데모 · ':'')+items.length+'곡';
 for(const k of ['mix','all','sort'])$(k).hidden=!items.length||tab===3&&!inside||k==='sort'&&tab===3;
 if(tab===0&&demo&&!q){
  const promo=node('div','promo');promo.append(desc('데모 음악을 듣고 있어요','기기에 저장한 음악으로 시작해 보세요.'),btn(personal.length?'내 음악':'음악 추가',personal.length?()=>switchLibrary(false):addMenu));root.append(promo);
 }
 if(tab===1&&!inside){
  const albums=new Map();for(const t of items){const k=albumKey(t);if(!albums.has(k))albums.set(k,[]);albums.get(k).push(t)}
  $('heading').textContent=albums.size+'개 앨범';root.className='grid';
  for(const [key,rows] of albums){const t=rows[0],b=btn('',()=>{inside={name:t.album,key};renderLibrary()});const pic=node('i');art(pic,t);b.append(pic,desc(t.album,t.artist+' · '+rows.length+'곡'));root.append(b)}
 }else if(tab===3&&!inside){
  $('heading').textContent='플레이리스트';action(root,'새 플레이리스트','add',()=>createList(null));
  for(const list of lists){
   const e=node('div','row'),b=btn('',()=>{inside=list;renderLibrary()},'list','track');
   b.append(desc(list.name,list.ids.filter(lookup).length+'곡'));e.append(b,iconBtn('trash','목록 삭제',()=>confirmSheet('이 플레이리스트를 삭제할까요?',()=>{lists.splice(lists.indexOf(list),1);store('lists',lists);renderLibrary()})));root.append(e);
  }
  if(!lists.length)root.append(node('p','empty','곡 옆의 더 보기에서 원하는 음악을 목록에 담을 수 있습니다.'));
  return;
 }else{
  const draw=(start)=>{
   const frag=document.createDocumentFragment(),end=Math.min(items.length,Math.max(Number(expanded)||0,start+120));root.dataset.limit=String(end);
   for(let i=start;i<end;i++)frag.append(row(items[i],items));
   if(end<items.length){const more=btn('더 보기  ·  '+end+' / '+items.length,()=>{more.remove();draw(end)},'down','action');frag.append(more)}
   root.append(frag)
  };draw(0);
 }
 if(!items.length)root.append(node('p','empty',q?'검색 결과가 없습니다.':tab===2?'하트를 눌러 좋아하는 곡을 모아 보세요.':'이 목록에 음악을 추가해 주세요.'));
 root.scrollTop=top;
}
const albumKey=t=>JSON.stringify([t.album,t.artist]);
function switchLibrary(demo){showDemos=demo;store('demo',demo);closeSheet();goTab(0)}
function createList(t){
 const box=sheet('새 플레이리스트'),n=node('input');n.placeholder='목록 이름';n.maxLength=55;box.append(n);
 action(box,'저장','check',()=>{if(!n.value.trim())return;lists.push({name:n.value.trim(),ids:t?[t.id]:[]});store('lists',lists);closeSheet();renderLibrary(true);toast('목록을 저장했습니다.')});n.focus()
}
function toList(t){
 const box=sheet('플레이리스트에 추가');action(box,'새 목록 만들기','add',()=>createList(t));
 for(const l of lists)action(box,l.name,'list',()=>{if(!l.ids.includes(t.id))l.ids.push(t.id);store('lists',lists);closeSheet();toast('목록에 담았습니다.')});
}
function putQueue(keys){
 queue=keys;linear=keys.slice();shuffled=false;send('queue',{queue:keys});$('shuffle').classList.remove('on');
}
function trackMenu(t){
 const box=sheet(t.title);
 if(t.id!==id){
  for(const [name,end] of [['다음에 재생',false],['대기열에 추가',true]])action(box,name,'list',()=>{
   const q=queue.filter(k=>k!==t.id);q.splice(end?q.length:q.indexOf(id)+1,0,t.id);putQueue(q);closeSheet();toast('대기열을 수정했습니다.');
  });
 }
 action(box,'플레이리스트에 추가','add',()=>toList(t));
 if(tab===3&&inside?.ids?.includes(t.id))action(box,'이 목록에서 빼기','trash',()=>{inside.ids=inside.ids.filter(k=>k!==t.id);store('lists',lists);closeSheet();renderLibrary()});
 action(box,'가사 파일 연결','words',()=>pickLyrics(t));
 if(!isDemo(t)&&t.id!==id)action(box,'보관함에서 제외','trash',()=>confirmSheet('앱의 연결 가사와 수정본을 지웁니다. 원본 파일은 유지됩니다.',()=>{clearDrafts(t.id);send('remove',{id:t.id})}));
}
function openQueue(){
 const box=sheet('재생 대기열 · '+queue.length+'곡','queue');
 queue.forEach((k,i)=>{
  const t=lookup(k);if(!t)return;
  const r=node('div','row'+(k===id?' current':''));
  const b=btn('',()=>{closeSheet();send('open',{id:k})},null,'track');b.append(desc(t.title,t.artist));r.append(b);
  for(const step of [-1,1]){const move=iconBtn(step===1?'down':'up',step===1?'아래로':'위로',()=>{
   const next=queue.slice();next.splice(i,1);next.splice(i+step,0,k);const top=box.scrollTop;putQueue(next);openQueue();box.scrollTop=top;
  });move.disabled=i+step<0||i+step>=queue.length;r.append(move)}
  if(k!==id)r.append(iconBtn('close','대기열에서 빼기',()=>{putQueue(queue.filter(x=>x!==k));openQueue()}));box.append(r);
 });
}
function addMenu(){
 const box=sheet('음악 추가');
 action(box,'음악 폴더 열기','folder',()=>{closeSheet();send('folder')});
 action(box,'음원 파일 선택 · 여러 곡 가능','note',()=>{closeSheet();send('audio')});
 if(song)action(box,'현재 곡에 가사 연결','words',()=>pickLyrics(song));
 box.append(node('p','','폴더를 열면 하위 폴더의 음악과 음원 이름이 같은 LRC, SRT, VTT 파일을 찾습니다. 파일을 여러 개 선택한 경우에는 가사를 따로 연결하세요.'));
}
function settings(){
 const box=sheet('설정');
 for(const [key,name] of [['dark','어두운 보관함'],['screen','재생 화면 켜 두기']]){
  action(box,name+'  ·  '+(prefs[key]?'켬':'끔'),prefs[key]?'check':'settings',()=>{prefs[key]=!prefs[key];applyPrefs();settings()});
 }
 box.append(node('h3','','가사 크기'));const sizes=group(box);
 for(const n of [20,24,28,32])sizes.append(btn(n+'',()=>{prefs.fontsize=n;applyPrefs();settings()},null,n===prefs.fontsize?'on':''));
 if(tracks.some(t=>!isDemo(t)))action(box,showDemos?'내 보관함 열기':'데모 보관함 열기','note',()=>switchLibrary(!showDemos));
 action(box,'음악 추가','add',addMenu);
 action(box,'재생 종료 및 알림 닫기','close',()=>{send('stop');closeSheet()});
 box.append(node('p','','SyncNote Music  ·  Android 1.0.2\n기기에서 선택한 파일을 재생합니다. 앱을 삭제하면 앱 안의 편집본과 목록이 사라지므로 필요한 가사는 LRC로 저장하세요.'));
}
function applyPrefs(){
 document.body.classList.toggle('dark',prefs.dark);document.documentElement.style.setProperty('--font',prefs.fontsize+'px');store('prefs',prefs);send('screen',{value:prefs.screen&&view==='player'});
}
function clearDrafts(track){
 const prefix='line.'+track+'.';
 for(const key of [...Object.keys(localStorage),...transientDrafts.keys()])if(key.startsWith(prefix))forget(key);
 for(const k of ['edit.','tap.','draft.'])forget(k+track)
}
function pickLyrics(t){
 const run=()=>{closeSheet();send('sub',{id:t.id})};
 if(link(t))confirmSheet('새 파일을 선택하면 앱에 저장한 이 곡의 가사와 보정값을 교체합니다. 필요한 편집본을 먼저 내보내세요.',run);else run();
}
function renderLines(){
 const root=$('lines');root.replaceChildren();
 if(!doc.rows.length){
  root.append(btn('가사 파일 연결',()=>pickLyrics(song),'add'),btn('가사 직접 입력',rawEditor,'pen'));return;
 }
 const frag=document.createDocumentFragment();
 doc.rows.forEach((r,i)=>{
  const b=btn('',()=>{hold=0;seek(r.start+doc.adjust+delta)});b.dataset.index=i;
  const parts=r.text.split('||'),lyric=parts.shift();
  const tokens=Array.from(lyric.matchAll(/<(\d{1,5}:\d{1,2}(?:[.,:]\d{1,3})?)>/g)).filter(m=>isFinite(parseTime(m[1])));
  if(tokens.length){
   b.append(lyric.slice(0,tokens[0].index));
   tokens.forEach((m,n)=>{const chunk=node('span','',lyric.slice(m.index+m[0].length,tokens[n+1]?.index));chunk.dataset.start=parseTime(m[1]);b.append(chunk)});
  }else b.textContent=plain(lyric).trim()||'♪';
  if(parts.length)b.append(node('small','',plain(parts.join(' · '))));
  frag.append(b);
 });root.append(frag);active=-2;
}
function loadLyrics(text,offset){
 doc=parseLyrics(text);delta=offset||0;loaded=true;active=-2;renderLines();paint(true);
}
function commitEdit(raw,offset){
 if(!store('edit.'+id,{raw,delta:offset})){
  toast('저장 공간이 부족해 적용하지 못했습니다. 입력한 내용을 보관해 주세요.');return false;
 }
 loadLyrics(raw,offset);song.lyrics=true;renderLibrary(true);return true
}
function saveUndo(){undo.push({raw:doc.raw,delta});if(undo.length>24)undo.shift()}
function restoreEdit(){
 if(!undo.length)return;const r=undo[undo.length-1];if(commitEdit(r.raw,r.delta)){undo.pop();openEditor()}
}
function setEdit(raw,offset){
 const old={raw:doc.raw,delta};
 if(!commitEdit(raw,offset))return false;
 undo.push(old);if(undo.length>24)undo.shift();return true;
}
function signed(t){return (t>0?'+':'')+t+' ms'}
function nudge(ms){
 if(!doc.rows.length)return;
 if(Math.abs(delta+ms)>3600000)return toast('1시간 이내로 조정해 주세요.');
 if(setEdit(doc.raw,delta+ms))openEditor()
}
function paint(force=false){
 if(!id)return;
 if(!seeking){const pct=lengthMs?clamp(time/lengthMs,0,1):0;$('seek').value=Math.round(pct*10000);$('seek').style.setProperty('--pct',pct*100+'%');$('miniProgress').style.width=pct*100+'%';$('elapsed').textContent=short(time)}
 const now=time-doc.adjust-delta;
 let i=activeIndex(doc.rows,now);
 if(i>=0&&doc.rows[i].end!==null&&doc.rows[i].end<=now)i=-1;
 const current=doc.rows[i],root=$('lines');
 const label=current?plain(current.text.split('||')[0]).trim():'';
 if(force||active!==i){
  root.children[active]?.classList.remove('active');
  active=i;
  $('caption').textContent=!loaded?'가사를 읽고 있습니다…':!doc.rows.length?'가사를 연결해 보세요':label||'♪';
  $('miniLine').textContent=label||song.artist;
  const line=root.children[i];line?.classList.add('active');
  if(sheetType==='edit')markLine();
  if(!hold&&line&&mode==='lyric'&&view==='player'){
   const y=root.scrollTop+line.getBoundingClientRect().top-root.getBoundingClientRect().top-root.clientHeight*.36;
   root.scrollTo({top:Math.max(0,y),behavior:force?'auto':'smooth'});
  }
 }
 if(active>=0&&mode==='lyric')for(const span of root.children[active]?.querySelectorAll('[data-start]')||[])span.classList.toggle('sung',now>=Number(span.dataset.start));
 if(sheetType==='edit'&&$('editorTime'))$('editorTime').textContent=clock(time,true);
 if(hold&&Date.now()>hold){hold=0;$('follow').hidden=true;paint(true)}
}
function markLine(){
 const root=$('editRows');if(!root)return;
 root.querySelector('.active')?.classList.remove('active');
 root.children[active]?.classList.add('active');
}
function rawEditor(){
 const key='draft.'+id,raw=doc.raw,box=sheet('가사 원문 편집','raw'),field=node('textarea');
 const draft=readDraft(key);field.value=typeof draft==='string'?draft:raw;
 field.oninput=()=>saveDraft(key,field.value);
 if(typeof draft==='string'&&draft!==raw)action(box,'임시 원문 삭제 · 이전 가사로 복귀','undo',()=>{forget(key);rawEditor()});
 field.placeholder='[00:01.00]첫 번째 가사\n[00:05.00]두 번째 가사';field.setAttribute('aria-label','가사 원문');field.spellcheck=false;
 box.append(field,node('p','','시간 태그 없이 한 줄씩 입력한 경우 아래의 시간 찍기를 이용하세요. 보정값은 유지됩니다.'));
 const g=group(box);
 g.append(btn('시간 찍기',()=>tapEditor(field.value)),btn('적용',()=>{
  if(!parseLyrics(field.value).rows.length)return toast('시간을 입력하거나 시간 찍기를 이용하세요.');
  if(setEdit(field.value,delta)){forget(key);openEditor()}
 },'check','accent'));
}
let pendingStamp=null,stampSequence=0;
function tapEditor(raw){
 pendingStamp=null;
 const parsed=parseLyrics(raw),lines=timingLines(parsed);
 if(!lines.length)return toast('먼저 가사를 입력하세요.');
 const box=sheet('가사 시간 찍기','tap'),key='tap.'+id,draft=readDraft(key);
 const stamps=draft?.raw===raw&&(draft.count??(parsed.rows.length||lines.length))===lines.length?draft.stamps:[];
 const count=node('p'),line=node('h2'),context=node('p');
 const draw=()=>{
  saveDraft(key,{raw,stamps,count:lines.length});
  count.textContent=stamps.length+' / '+lines.length;
  line.textContent=lines[stamps.length]??'모든 줄을 찍었습니다.';
  context.textContent=lines[stamps.length+1]||''
 };
 box.append(count,line,context);
 const controls=group(box);
 controls.append(btn('재생 / 정지',toggle),btn('5초 뒤로',()=>seek(time-5000)));
 const g=group(box);
 g.append(btn('되돌리기',()=>{pendingStamp=null;stamps.pop();draw()}),btn('현재 시간 찍기',()=>{
  if(stamps.length===lines.length||pendingStamp)return;
  const token=++stampSequence;
  pendingStamp={token,id,accept(ms){
   if(stamps.length&&stamps[stamps.length-1]>=ms)return toast('앞줄보다 늦은 시각을 선택하세요.');
   stamps.push(ms);draw()
  }};
  send('stamp',{id,token});
 },'clock','accent'));
 action(box,'모두 찍고 편집본에 적용','check',()=>{
  if(stamps.length!==lines.length)return toast('남은 가사의 시간을 찍어 주세요.');
  if(setEdit(applyTaps(parsed,lines,stamps),0)){
   forget('draft.'+id);forget(key);openEditor()
  }
 });draw()
}
function lineKey(i){return 'line.'+id+'.'+i}
function editLine(i){
 const row=doc.rows[i],box=sheet((i+1)+'번째 줄','line'),field=node('textarea'),stamp=node('input');
 const key=lineKey(i),draft=readDraft(key);
 const valid=draft&&draft.start===row.start&&draft.original===row.text;
 field.value=valid?draft.text:row.text;field.style.height='105px';field.setAttribute('aria-label','가사');
 stamp.value=valid?draft.stamp:clock(row.start+doc.adjust+delta,true);stamp.setAttribute('aria-label','가사 시작 시각');
 const remember=()=>saveDraft(key,{start:row.start,original:row.text,stamp:stamp.value,text:field.value});
 field.oninput=stamp.oninput=remember;
 if(valid)action(box,'임시 수정 취소 · 저장된 줄로 복귀','undo',()=>{forget(key);editLine(i)});
 box.append(node('h3','','시작 시각 · 분:초.밀리초'),stamp);
 const g=group(box);for(const n of [-100,0,100])g.append(btn(n?signed(n):'현재 시각',()=>{
  stamp.value=clock(n?Math.max(0,(parseTime(stamp.value)||0)+n):time,true);remember()
 }));
 if(doc.sub)box.append(node('p','','종료 시각 '+clock(row.end+doc.adjust+delta,true)+' 이전으로 지정하세요.'));
 box.append(node('h3','','가사 · 번역은 || 뒤에 입력하세요'),field);
 action(box,'이 줄에 적용','check',()=>{
  const target=parseTime(stamp.value);
  if(!Number.isFinite(target))return toast('올바른 시각을 입력하세요.');
  const shifted=target-doc.adjust-delta;
  if(shifted<0)return toast('전체 보정값을 먼저 줄여 주세요.');
  try{
   const next=editRow(doc,i,shifted,doc.sub?field.value:field.value.replace(/\n/g,' '));
   if(setEdit(next.raw,delta)){forget(key);seek(target);openEditor()}
  }catch(e){toast(e.message)}
 });
}
function exportFile(){
 if(!doc.rows.length)return toast('시간 정보가 있는 가사가 필요합니다.');
 const fn=()=>{closeSheet();send('save',{id,text:exportLyrics(doc,delta)})};
 if(doc.notes.length||doc.rows.some(r=>r.start+doc.adjust+delta<0))confirmSheet('시간을 읽지 못한 줄은 제외되고 음수 시각은 0으로 바뀝니다. 내보낼까요?',fn);
 else fn();
}
function openEditor(){
 if(!loaded)return toast('가사를 불러오는 중입니다.');
 const top=sheetType==='edit'?$('content').scrollTop:0;
 const box=sheet('싱크 편집','edit');
 if(!doc.rows.length){
  if(undo.length)action(box,'이전 가사 복원','undo',restoreEdit);
  action(box,'가사 파일 연결','folder',()=>pickLyrics(song));action(box,'가사 입력 · 시간 찍기','pen',rawEditor);
  box.append(node('p','','이 곡에 시간 정보가 있는 가사가 없습니다.'));return;
 }
 const head=node('div','editorControls'),toolbar=group(head);
 const pos=btn(clock(time,true),()=>{const e=$('editRows').children[active];if(e)box.scrollTop+=e.getBoundingClientRect().top-head.getBoundingClientRect().bottom-12});pos.id='editorTime';
 const p=btn(playing?'정지':'재생',toggle,playing?'pause':'play');p.id='editorPlay';
 toolbar.append(p,pos,btn('저장',exportFile,'save','accent'));
 const adjust=group(head);
 adjust.append(btn('−0.1초',()=>nudge(-100)),node('b','',signed(delta)),btn('+0.1초',()=>nudge(100)));
 const fine=group(head);fine.append(btn('−10 ms',()=>nudge(-10)),btn('초기화',()=>nudge(-delta)),btn('+10 ms',()=>nudge(10)));
 const tools=group(head),back=btn('취소',restoreEdit,'undo');back.disabled=!undo.length;
 const report=diagnose(doc,delta,lengthMs);
 tools.append(back,btn('원문',rawEditor),btn('검사 '+report.messages.length,()=>{
  const dialog=sheet('싱크 검사');for(const m of report.messages.length?report.messages:['확인 가능한 시간 오류가 없습니다.'])dialog.append(node('p','',m));
  action(dialog,'편집기로 돌아가기','left',openEditor);
 }));
 box.append(head,node('p','','시간을 누르면 해당 위치로 이동합니다. 가사를 눌러 한 줄씩 수정하세요. 변경 사항은 앱 안에 저장됩니다.'));
 const root=node('div');root.id='editRows';
 doc.rows.forEach((r,i)=>{
  const el=node('div','row'),ts=r.start+delta+doc.adjust;
  const unsaved=readDraft(lineKey(i));
  if(unsaved&&unsaved.start===r.start&&unsaved.original===r.text)el.title='임시 수정';
  el.append(btn(clock(ts,true),()=>seek(ts),null,'stamp'),btn((el.title?'✎ ':'')+(report.bad.has(i)?'⚠ ':'')+(plain(r.text)||'♪'),()=>editLine(i),null,'line'));root.append(el)
 });box.append(root);markLine();box.scrollTop=top
}
function options(){
 const box=sheet(song.title);
 action(box,'가사 파일 연결','words',()=>pickLyrics(song));
 action(box,'싱크 편집','pen',openEditor);
 action(box,'플레이리스트에 추가','add',()=>toList(song));
 action(box,'구간 반복 · 북마크','repeat',bookmarks);
 action(box,'취침 타이머'+(timerLeft?' · '+Math.ceil(timerLeft/60000)+'분 남음':''),'clock',()=>{
  const b=sheet('취침 타이머');for(const n of [0,10,20,30,45,60,90])action(b,n?n+'분 후 일시 정지':'타이머 해제','clock',()=>{send('timer',{value:n});closeSheet()});
 });
 action(box,'설정','settings',settings)
}
let point=-1;
function bookmarks(){
 const box=sheet('구간 반복 · 북마크'),g=group(box);
 g.append(btn(point<0?'A 시작':'A '+short(point),()=>{point=time;bookmarks()}),btn('B 끝',()=>{
  if(point<0||time-point<300)return toast('시작점에서 0.3초 이상 떨어진 끝점을 선택하세요.');
  send('loop',{a:point,b:time});point=-1;closeSheet()
 }),btn('해제',()=>{point=-1;send('loop');closeSheet()}));
 const list=marks[id]||(marks[id]=[]);
 action(box,short(time)+' 북마크 추가','add',()=>{list.push(time);list.sort((a,b)=>a-b);store('marks',marks);bookmarks()});
 list.forEach((ms,i)=>{const r=node('div','row');r.append(btn(clock(ms,true),()=>{closeSheet();seek(ms)},'play','track'),iconBtn('trash','삭제',()=>{list.splice(i,1);store('marks',marks);bookmarks()}));box.append(r)});
}
function state(s){
 const changed=s.id!==id;
 if(s.queue)queue=s.queue.filter(k=>byID.has(k));
 if(!s.id||!lookup(s.id))return;
 id=s.id;song=lookup(id);time=s.at;lengthMs=s.duration||song.duration||0;
 repeat=s.repeat;speed=s.speed;loopA=s.a;loopB=s.b;timerLeft=s.timer;
 const toggleChange=playing!==s.playing;playing=s.playing;
 if(changed){
  undo=[];point=-1;hold=0;active=-2;loaded=false;doc=parseLyrics('');delta=0;
  if(sheetType==='queue'){
    const top=$('content').scrollTop;openQueue();$('content').scrollTop=top;
  }
  if(sheetType&&sheetType!=='queue'){closeSheet();toast('재생곡이 변경되었습니다.')}
  $('mini').hidden=false;$('title').textContent=$('miniName').textContent=song.title;$('artist').textContent=song.artist;
  for(const k of ['cover','blur','miniArt'])art($(k),song);
  paintHeart();renderLines();
  for(const r of document.querySelectorAll('#shelf [data-id]'))r.classList.toggle('current',r.dataset.id===id);
  send('read',{id});
 }
 if(changed||toggleChange||s.queue){
  for(const k of ['play','miniPlay'])icon($(k),playing?'pause':'play',playing?'일시 정지':'재생');
  if($('editorPlay'))$('editorPlay').replaceChildren(svg(playing?'pause':'play'),playing?'정지':'재생');
  $('repeat').classList.toggle('on',repeat>0);icon($('repeat'),repeat===2?'one':'repeat',['반복 끔','전체 반복','한 곡 반복'][repeat]);
  $('shuffle').classList.toggle('on',shuffled);
  $('speed').textContent=Number(speed.toFixed(2))+'×';
 }
 $('loopText').textContent=loopA>=0?'A '+short(loopA)+'  –  B '+short(loopB):timerLeft?'취침 '+Math.ceil(timerLeft/60000)+'분':'';
 $('duration').textContent=short(lengthMs);paint(changed);
}
window.receive=(type,msg)=>{
 if(type==='stamp'){
  if(pendingStamp&&pendingStamp.token===msg.token){
   const req=pendingStamp;pendingStamp=null;
   if(sheetType==='tap'&&id===req.id&&msg.id===id&&Number.isFinite(msg.at))req.accept(msg.at)
  }
  return;
 }
 if(type==='state'){state(msg);return}
 if(type==='catalog'){
  const oldRevision=song?.revision;
  tracks=msg.tracks;byID=new Map(tracks.map(t=>[t.id,t]));
  if(msg.next){shuffled=false;showDemos=false;store('demo',false);inside=null;tab=0;$('query').value=''}
  renderLibrary();state(msg.state);
  if(oldRevision!==undefined&&oldRevision!==song?.revision&&song&&!isDemo(song)){
   if(pref('edit.'+id,null))toast('새 가사 파일을 확인했습니다. 앱에서 편집한 내용을 유지합니다.');
   else send('read',{id})
  }
  if(msg.play&&lookup(msg.next))startTrack(lookup(msg.next),collection);
  else if(!msg.state.id||!lookup(msg.state.id)||msg.next&&isDemo(lookup(msg.state.id))&&!playing){
   const first=lookup(msg.next)||collection[0];if(first){linear=ids(collection);send('select',{id:first.id,queue:linear})}
  }
  return;
 }
 if(type==='lyrics'){
  if(msg.replace){
   clearDrafts(msg.id);const t=lookup(msg.id);if(t)t.lyrics=true;
   toast('가사를 연결했습니다.');renderLibrary(true);
  }
  if(msg.id!==id)return;
  const saved=pref('edit.'+id,null);
  if(msg.replace&&loaded)saveUndo();
  loadLyrics(saved?.raw??msg.text,saved?.delta??0);
  if(!doc.rows.length&&msg.text.trim()&&msg.replace)rawEditor();
  return;
 }
 if(type==='busy'){$('busy').hidden=!msg;$('busy').textContent=msg;return}
 if(type==='message'||type==='error')toast(msg);
};
$('shade').onclick=e=>{if(e.target===$('shade'))closeSheet()};
click('close',closeSheet);
for(const k of ['play','miniPlay'])click(k,toggle);
for(const k of ['next','miniNext'])click(k,()=>send('next'));
click('prev',()=>send('prev'));
click('speed',()=>{const b=sheet('재생 속도');for(const n of [.5,.75,.9,1,1.1,1.25,1.5,2])action(b,n+'×',Math.abs(n-speed)<.01?'check':'clock',()=>{send('speed',{value:n});closeSheet()})});
click('settings',settings);click('more',options);click('add',addMenu);
click('queue',openQueue);click('edit',openEditor);click('heart',()=>favorite(song));
click('repeat',()=>{const value=(repeat+1)%3;send('repeat',{value});toast(['반복 끔','전체 반복','한 곡 반복'][value])});
click('shuffle',()=>{
 if(!shuffled){linear=queue.slice();queue=shuffledCopy(queue,id)}else queue=linear.filter(lookup);
 shuffled=!shuffled;send('queue',{queue});$('shuffle').classList.toggle('on',shuffled);
});
click('find',()=>{$('searchbox').hidden=false;$('query').focus()});
click('clear',()=>{$('query').value='';$('searchbox').hidden=true;renderLibrary()});
$('query').oninput=()=>renderLibrary();
[...$('tabs').children].forEach((b,i)=>b.onclick=()=>goTab(i));
click('up',()=>{inside=null;renderLibrary()});
click('sort',()=>{const b=sheet('정렬');['추가한 순서','곡 이름순','아티스트순'].forEach((text,n)=>action(b,text,prefs.sort===n?'check':'sort',()=>{prefs.sort=n;applyPrefs();closeSheet();renderLibrary()}))});
click('all',()=>startTrack(displayed[0],displayed));
click('mix',()=>startTrack(displayed[Math.floor(Math.random()*displayed.length)],displayed,true));
click('miniOpen',()=>chooseView('player'));click('back',()=>chooseView('library'));
for(const k of ['cover','caption','lyricMode'])click(k,()=>changeMode('lyric'));
click('coverMode',()=>changeMode('cover'));
$('lines').addEventListener('touchmove',()=>{hold=Date.now()+5000;$('follow').hidden=false},{passive:true});
click('follow',()=>{hold=0;$('follow').hidden=true;paint(true)});
$('seek').oninput=e=>{seeking=true;$('elapsed').textContent=short(lengthMs*e.target.value/10000);e.target.style.setProperty('--pct',e.target.value/100+'%')};
$('seek').onchange=e=>{seeking=false;hold=0;seek(lengthMs*e.target.value/10000)};
$('seek').onpointercancel=()=>{seeking=false};
window.addEventListener('resize',()=>{if(view==='player'&&mode==='lyric')requestAnimationFrame(()=>paint(true))});
applyPrefs();changeMode('cover');send('ready');
