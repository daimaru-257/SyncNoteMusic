const bridge=window.chrome.webview,send=s=>window.chrome.webview.postMessage(s),all=q=>Array.from(document.querySelectorAll(q));
const getPref=(k,v)=>{try{return JSON.parse(localStorage.getItem(k))??v}catch{return v}};
function storePref(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{toast('설정을 저장할 수 없습니다.')}}
const demos=['여름의 끝','잔향','파동','숲의 기억','새벽 두 시','일요일'].map((title,i)=>({
 title,album:title,artist:['서하','윤슬','도윤','온유림','한결','하루'][i],folder:'SyncNote',folderName:'데모 연주곡',date:9-i,id:'demo'+i,demo:i,format:'wav',number:1
}));
let localSongs=[],songs=[],nowTrack=null,pendingLrc='',pendingKey='',queue=[],theme=getPref('theme','light'),page='albums',subPage=null,grid=true,showDemo=true,mode='library',lastMode='library',pendingPlay=false,scanning=false,isFull=false,rootPaths=[],fileCount=0,listing=[],deck=[],step=0,picking=false;
let likes=new Set(getPref('likes',[])),playlists=getPref('playlists',[]),shuffle=getPref('shuffle',false),repeatMode=getPref('repeat',0);
const covers=['#bf5752','#7eadd1','#1a3db5','#497650','#675654','#f69a35'];
const categories={albums:'앨범',songs:'노래',folders:'폴더',artists:'아티스트',favs:'좋아요',smart:'스마트 목록'};
const mainViews=['library','now','focus','edit'];
const label=s=>s.artist+' · '+s.title;
const shortTime=ms=>Math.floor(ms/60000)+':'+pad(Math.floor(ms/1000)%60);
const live=t=>t&&nowTrack&&t.id===nowTrack.id;
const findById=id=>songs.find(s=>s.id===id);
const hasDemo=t=>t&&t.demo!==undefined;
const songTitle=t=>t?t.title:'음원을 추가해 주세요';
function elementButton(cls,txt,fn,shape,hint){
 const b=make('button',cls,txt);
 if(shape)b.insertAdjacentHTML('afterbegin',icon(shape));
 if(hint){b.title=hint;b.setAttribute('aria-label',hint)}
 b.onclick=fn;return b;
}
function palette(t){
 if(!t)return '#aa737c';
 if(hasDemo(t))return covers[t.demo];
 let n=17;for(const c of t.album+t.artist)n=(n*31+c.charCodeAt(0))%360;
 return 'hsl('+n+' 44% 52%)';
}
function art(el,t){
 if(!el)return;
 el.classList.toggle('stock',!!hasDemo(t));
 el.classList.toggle('unknown',!hasDemo(t)&&!t?.cover);
 el.style.setProperty('--tone',palette(t));
 el.style.backgroundImage='';
 if(hasDemo(t))el.style.backgroundPosition=(t.demo%3)*50+'% '+(t.demo>2?100:0)+'%';
 else{
    el.style.backgroundPosition='center';
    if(t?.cover)el.style.backgroundImage='url("/art/'+t.id+'?rev='+encodeURIComponent((t.revision||'').split('-')[0])+'")';
 }
}
function tint(t){
 const set=c=>document.documentElement.style.setProperty('--tone',c);
 set(palette(t));
 if(!t?.cover)return;
 const img=new Image();img.onload=()=>{
  if(!live(t))return;
  try{
   const c=document.createElement('canvas');c.width=c.height=16;
   const g=c.getContext('2d');g.drawImage(img,0,0,16,16);
   const d=g.getImageData(0,0,16,16).data;let r=0,b=0,gc=0,w=0;
   for(let i=0;i<d.length;i+=4){const k=1+Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2]);r+=k*d[i];gc+=k*d[i+1];b+=k*d[i+2];w+=k}
   set('rgb('+[r,gc,b].map(v=>Math.round(v/w)).join(',')+')');
  }catch{}
 };
 img.src='/art/'+t.id;
}
function setTrack(){
 const t=nowTrack;
 show('title',songTitle(t));show('artist',t?.artist||'');$('demo').hidden=!isDemo;
 $('artist').title=lyricName;$('title').title=trackName;
 all('.songName').forEach(x=>{x.textContent=songTitle(t);x.title=x.textContent});
 all('.artistName').forEach(x=>x.textContent=t?.artist||'');
 const bg=document.querySelector('.backArt:not(.leaving)');
 if(bg.dataset.track&&bg.dataset.track!==t?.id&&['now','focus'].includes(mode)&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   document.querySelector('.backArt.leaving')?.remove();
   const old=bg.cloneNode(false);old.classList.add('leaving');bg.after(old);
   old.animate([{opacity:.92},{opacity:0}],{duration:650,easing:'ease-out'}).onfinish=()=>old.remove();
 }
 bg.dataset.track=t?.id||'';
 all('.bigArt,.backArt:not(.leaving),.art').forEach(x=>art(x,t));tint(t);hearts();
 if('mediaSession' in navigator&&t)navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,album:t.album});
 document.title='SyncNote Music  ·  '+songTitle(t);
}
function hearts(){
 all('[data-heart]').forEach(x=>{
   const yes=likes.has(x.dataset.heart||nowTrack?.id);
   x.classList.toggle('liked',yes);x.title=yes?'좋아요 취소':'좋아요';x.setAttribute('aria-pressed',yes);
 });
}
function heart(t){
 if(!t)return;
 if(likes.has(t.id))likes.delete(t.id);else likes.add(t.id);
 storePref('likes',[...likes]);hearts();if(page==='favs'||page==='smart')fill();
}
function applyTheme(v){
 theme=v;document.body.dataset.skin=v;storePref('theme',v);
 all('[data-theme]').forEach(el=>el.classList.toggle('chosen',el.dataset.theme===v));
}
function switchTo(next){
 if(!mainViews.includes(next))return;
 if(mode==='edit'&&document.body.classList.contains('big'))$('expand').click();
 if(next==='edit'&&mode!=='edit')lastMode=mode;
 if(isFull&&next!=='focus')send('fullscreen');
 if(mode==='edit'&&next!=='edit')clearRange();
 mode=next;if(activeGraph||eqPref.enabled||outputActive())syncEQ(false);document.body.dataset.screen=next;document.body.classList.remove('openSide');
 wakeControls();
 if(next==='edit'){finishFade();dropWarm()}
 if(next==='library'&&(page==='smart'||!grid))fill();
 if(next==='edit')requestAnimationFrame(()=>{sizeWave();render(true)});
 else {render(true);requestAnimationFrame(drawFocus)}
}
function drawFocus(){
 const cv=$('focusWave');if(!cv.clientWidth)return;
 const r=devicePixelRatio||1,w=cv.width=Math.round(cv.clientWidth*r),h=cv.height=Math.round(cv.clientHeight*r);
 const g=cv.getContext('2d'),n=Math.max(1,Math.floor(w/(4*r)));
 const p=duration?msNow()/duration:0;
 if(!peaks){g.fillStyle='#58737c';g.fillRect(0,h/2-2,w,4);g.fillStyle='#73f7e0';g.fillRect(0,h/2-2,w*p,4);return}
 for(let i=0;i<n;i++){
  let sum=0,c=0;
  for(let j=Math.floor(peaks.length*i/n);j<peaks.length*(i+1)/n;j++){sum+=peaks[j];c++}
  const v=Math.min(h,Math.max(3*r,h*Math.pow(sum/c,.72)*1.48));
  g.fillStyle=i/n<p?'#77f5dc':'#9bafb4ab';g.beginPath();g.roundRect(i*w/n,(h-v)/2,w/n*.61,v,2*r);g.fill();
 }
}
let prevWaveTick=-1;
function paintDock(ms,p,force){
 if(lastBreak)paintCountdown(ms,force);
 if($('syncMaker').open&&$('syncMaker').dataset.phase==='tap')makerClock();
 const pn=Math.round(p*10000);
 if($('position').value!=pn)$('position').value=pn;
 $('position').style.setProperty('--pct',p*100+'%');
 $('needle').style.left=p*100+'%';
 if(force||prevWaveTick!==Math.floor(p*1250)){
  if(mode==='focus')drawFocus();
  prevWaveTick=Math.floor(p*1250);
 }
 const l=shortTime(ms),r=shortTime(duration);
 if($('elapsed').textContent!==l)show('elapsed',l);
 if($('length').textContent!==r)show('length',r);
 const shifted=(delta>0?'+':'')+(delta/1000).toFixed(delta%10?3:2)+'초';
 if($('delta').textContent!==shifted)show('delta',shifted);
 if($('fLoop').disabled!==$('loop').disabled)$('fLoop').disabled=$('loop').disabled;
 if($('minus').disabled!==!doc.rows.length)$('minus').disabled=$('plus').disabled=!doc.rows.length;
 $('fLoop').classList.toggle('toggled',loop!==-1);
 $('quickSave').hidden=!dirty&&!delta;
 document.body.classList.toggle('changed',dirty);
}
function confirmReplace(){return !dirty||confirm('이 곡의 수정 사항을 저장하지 않고 다른 곡이나 가사를 여시겠어요?')}
async function asFile(path,name){
 const response=await fetch(path,{cache:'no-store'});if(!response.ok)throw Error('파일을 찾지 못했습니다. 보관함을 새로 고쳐 주세요.');
 const blob=await response.blob();return new File([blob],name,{type:blob.type});
}
async function readLyricText(file){
 if(file.size>5242880)throw Error('5MB 이하의 가사 파일을 선택해 주세요.');
 const buffer=await file.arrayBuffer(),a=new Uint8Array(buffer);
 const code=a[0]===255&&a[1]===254?'utf-16le':a[0]===254&&a[1]===255?'utf-16be':'utf-8';
 let s;try{s=new TextDecoder(code,{fatal:true}).decode(buffer)}catch{s=new TextDecoder('euc-kr').decode(buffer)}
 return s;
}
async function decodeLyrics(file){
 const parsed=read30(await readLyricText(file),file.name);if(!parsed.rows.length)throw Error('시간이 있는 가사를 찾지 못했습니다. [00:01.00]가사 형식을 확인하세요.');
 return parsed;
}
async function openLyrics(file){
 if(!file)return;
 const id=nowTrack?.id;
 try{const text=await readLyricText(file);if(id!==nowTrack?.id)return;
 const data=read30(text,file.name);
 if(!data.rows.length){
   if(/\.(txt|lrc)$/i.test(file.name)&&text.trim()&&!data.sub){openMaker(text);return}
   throw Error('가사 파일의 시간과 내용을 확인해 주세요.');
 }
 if(!confirmReplace())return;
 if(nowTrack)nowTrack.manual=file;replaceLyrics(data,file.name);fill();toast('이 곡에 가사를 적용했습니다. LRC 저장으로 연결을 유지할 수 있습니다.');}
 catch(e){toast(e.message)}
}
function demoLyrics(i){
 if(i===0)return demoText;
 const lines=[
 [],['하얀 꽃이 피어난 자리 || Where white flowers bloomed','햇살이 잠시 머물고 || The sunlight lingers','여린 향기가 번져가 || A delicate scent drifts by','어제의 나를 안아 줘 || Hold the person I was yesterday','너의 잔향을 따라서 || Following the trace you left'],
 ['너와 나의 주파수','끝없이 이어진 선','고요한 밤을 흔들어','푸른빛으로 물들어','서로의 파동이 되어'],
 ['길을 잃은 오후의 숲','작은 바람 한 줄기','발끝에 쌓이는 기억','잎사귀 사이로 웃던','오래된 봄의 목소리'],
 ['시계가 두 시를 가리켜','껐다 켠 창가의 작은 불','잠들지 못한 나의 마음','한 줄의 노래로 남겨','이 밤을 건너갈 거야'],
 ['천천히 눈을 떠봐','향긋한 차 한 잔과','노란 햇살이 가득해','우리의 느린 일요일','이대로 조금만 더']
 ][i];
 return '[ti:'+demos[i].title+']\n[ar:'+demos[i].artist+']\n'+Array.from({length:20},(_,k)=>'['+clock(1000+k*4000)+']'+lines[k%lines.length]).join('\n');
}
async function choose(t,autoplay=true,initial=0,force=false){
 if(!t||stage31||$('lab30').open||beat||$('syncMaker').open||(!force&&!confirmReplace()))return false;
 const job=++serial;audio.pause();finishFade();dropWarm();pendingPlay=false;
 try{
   const pack=await loadTrack(t);
   if(job!==serial)return false;
   const slot=await preparePack(pack,()=>job===serial);
   if(job!==serial){releasePlayer(slot.el,slot.src);return false}
   installSlot(slot,initial);
   if(autoplay)audio.play().catch(e=>{if(job===serial&&e.name!=='AbortError')toast('재생 버튼을 눌러 주세요.')});
   return true;
 }catch(e){toast(e.message);return false}
}
function updatePlay(){
 if(nowTrack){paintDesk28(true);saveSession28(false)}
 if($('syncMaker').open)makerClock();
 if(beat)beatClock();
 syncOpenQueue();
 const stopped=audio.paused;
 buttonIcon('mainPlay',stopped?'play':'pause',stopped?'재생 (Space)':'일시 정지 (Space)');
}
function updateVolume(){
 $('mainVol').value=$('volume').value;const muted=audio.muted||audio.volume===0;
 buttonIcon('mainMute',muted?'muted':'volume',muted?'음소거 해제':'음소거');
 $('mainVol').style.setProperty('--pct',$('volume').value+'%');storePref('volume',Number($('volume').value));
}
function changeQueue(items,first){
 orderHistory.length=0;
 dropWarm();
 queue=items.length?[...items]:songs.slice();
 deck=queue.slice();
 if(shuffle){
  for(let i=deck.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  if(first){deck=deck.filter(x=>x.id!==first.id);deck.unshift(first)}
 }
 step=Math.max(0,deck.findIndex(x=>x.id===first?.id));
 syncOpenQueue();
}
async function playItem(t,items){
 if(live(t)){changeQueue(items,t);toggle();return}
 if(await choose(t))changeQueue(items,t);
}
async function skip(by,ended=false){
 if(stage31||beat||$('syncMaker').open)return;
 if(!deck.length)return;
 if(ended&&!canAdvance()){render(true);return}
 if(ended&&repeatMode===2){seek(0);start();return}
 let i=step+by;
 if(i>=deck.length&&ended&&repeatMode===0){render(true);return}
 i=(i+deck.length)%deck.length;
 if(live(deck[i])){seek(0);start();return}
 if(ended&&dirty){toast('이 곡의 가사를 저장한 뒤 다음 곡을 재생하세요.');return}
 if(await choose(deck[i]))step=i;
}
function drawOrder(){
 dropWarm();
 $('shuffle').classList.toggle('toggled',shuffle);
 $('repeatAll').classList.toggle('toggled',repeatMode>0);
 $('repeatAll').classList.toggle('repeatOne',repeatMode===2);
 $('repeatAll').title=['반복 끔','전체 반복','한 곡 반복'][repeatMode];$('shuffle').title=shuffle?'임의 재생 켜짐':'임의 재생 끔';
 storePref('repeat',repeatMode);storePref('shuffle',shuffle);
}
function switchDemo(){
 if(!confirmReplace())return;
 useCollection(!showDemo);
}
function useCollection(demo,preferred=null,auto=false){
 showDemo=demo;songs=demo?demos:localSongs;
 const first=findById(preferred)||songs[0];if(!first)return;
 changeQueue(songs,first);showPage('albums');
 choose(first,auto,demo?17750:0,true);
}
function highlight(){
 for(const el of all('#shelf [data-ids]'))el.classList.toggle('activeSong',el.dataset.ids.split(' ').includes(nowTrack?.id));
}
function showPage(name,inside=null){
 if(name==='smart'&&smartTab==='recent'&&!songs.some(t=>stats(t).last))smartTab='added';
 page=name;subPage=inside;grid=!inside&&['albums','artists','folders'].includes(name);
 $('search').value='';$('order').value=inside?'number':typeof name==='number'?'manual':'latest';
 document.body.classList.remove('openSide');
 $('shelf').scrollTop=0;fill();
}
const albumKey=t=>JSON.stringify([t.album,t.albumArtist||t.artist]).toLocaleLowerCase();
function groupKey(t){return page==='artists'?t.artist:page==='folders'?t.folder:albumKey(t)}
function groupName(t){return page==='folders'?t.folderName:page==='artists'?t.artist:t.album}
function renderLists(){
 const user=$('userLists');user.replaceChildren();
 playlists.forEach((pl,i)=>{let b=elementButton(page===i?'picked':'',pl.name,()=>showPage(i),'queue',pl.name);user.append(b)});
 if(!playlists.length)user.append(elementButton('newPlaylist','새 목록 만들기',()=>editPlaylist(),'plus'));
}
function fill(){
 let q=$('search').value.trim().toLocaleLowerCase();
 const pl=typeof page==='number'?playlists[page]:null;
 const grouped=!q&&!subPage&&['albums','artists','folders'].includes(page);
 let data=songs.filter(t=>!hidden31.has(t.id));
 if(q)data=data.filter(t=>[t.title,t.album,t.artist,t.folderName,t.genre].join(' ').toLowerCase().includes(q));
 else if(subPage)data=data.filter(t=>groupKey(t)===subPage.key);
 else if(page==='favs')data=data.filter(t=>likes.has(t.id));
 else if(pl)data=pl.ids.map(findById).filter(Boolean);
 const smart=page==='smart'&&!q;
 $('smartPanel').hidden=!smart;$('order').hidden=smart;
 if(smart)data=smartSongs(data);
 const order=smart?'manual':$('order').value;
 const compare=(a,b)=>a.localeCompare(b,'ko',{numeric:true,sensitivity:'base'});
 if(order==='latest')data.sort((a,b)=>b.date-a.date);
 if(order==='number')data.sort((a,b)=>a.number-b.number||compare(a.title,b.title));
 if(order==='abc'||order==='artist')data.sort((a,b)=>compare(order==='artist'?a.artist:grouped?groupName(a):a.title,order==='artist'?b.artist:grouped?groupName(b):b.title));
 const groups=new Map();
 for(const t of data){
    const key=grouped?groupKey(t):t.id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(t);
 }
 listing=data;
 const title=q?'검색 결과':subPage?.name||pl?.name||categories[page];
 show('shelfName',title);$('shelfName').title=title;
 $('demoTag').hidden=!showDemo&&!scanning;show('demoTag',scanning?'읽는 중':'데모');
 $('upLevel').hidden=!subPage||!!q;$('groupEdit').hidden=!pl||!!q;
 $('groupPlay').disabled=!data.length;
 all('#buckets button').forEach(b=>b.classList.toggle('picked',b.dataset.page===page));
 $('gridView').classList.toggle('picked',grid);$('listView').classList.toggle('picked',!grid);renderLists();
 const shelf=$('shelf');shelf.className=grid?'cards':'tracks';shelf.replaceChildren();
 if(!data.length){
  const empty=make('div','shelfEmpty',q?'일치하는 음악이 없습니다.':smart?'조건에 맞는 곡이 없습니다.':page==='favs'?'하트를 눌러 좋아하는 곡을 모아 보세요.':'곡 옆의 ••• 버튼으로 음악을 추가하세요.');
  if(pl&&!q)empty.append(elementButton('','곡 선택',()=>pickSongs(pl),'plus'));
  shelf.append(empty);return;
 }
 const fragment=document.createDocumentFragment();
 for(const items of groups.values()){
    const repr=items.find(x=>x.cover)||items[0],t=items[0];
    const name=grouped?groupName(t):t.title;
    const desc=smart?statsLabel(t):grouped?(page==='albums'?(items.every(x=>x.artist===t.artist)?t.artist:'여러 아티스트'):items.length+'곡'):t.artist;
    const row=make('div','entry','');row.dataset.ids=items.map(x=>x.id).join(' ');
    const many=grouped&&(items.length>1||page!=='albums');
    const main=elementButton('entryMain','',()=>many?showPage(page,{key:groupKey(t),name}):playItem(t,data),null,name+' · '+desc);
    const img=make('span','cover','');art(img,repr);
    const bars=make('i','bars','');bars.innerHTML='<i></i><i></i><i></i><i></i>';img.append(bars);
    const text=make('span','caption','');text.append(make('strong','',name),make('span','',desc));
    main.append(img,text);row.append(main);
    if(!grid){
     row.append(make('span','extra',grouped?items.length+'곡':t.album));
     if(!grouped){
       const h=elementButton('favBtn','',()=>heart(t),'heart','좋아요');h.dataset.heart=t.id;row.append(h);
       const badge=statusOf(t);
       if(badge!=='없음'||smart)row.append(make('small','syncBadge '+(badge==='검수 완료'?'passed':badge==='시간 확인'?'flag':''),badge));
     }
    }
    row.append(elementButton('actionsMore','',()=>options(items,data,!q&&pl),'more','재생 및 목록 관리'));
    fragment.append(row);
 }
 shelf.append(fragment);highlight();hearts();
}
