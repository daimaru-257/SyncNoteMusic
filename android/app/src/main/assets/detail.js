'use strict';
function detailLayout(){return musicLayout()&&!splitView()}
function artistBrowse(){return inside?.facet==='artist'&&inside.key===undefined}
function collectionActions(box,t,kind){
 const items=detailTracks(t,kind),all=kind==='album'?orderedAlbum(items,t):sortLibrary(items,prefs.sort);
 if(!all.length)return;
 action(box,'플레이리스트에 추가…','add',()=>collectionList(all));
 for(const [label,how,ico] of [['다음에 재생','next','next'],['대기열에 추가','end','playlist']]){
  action(box,label,ico,()=>{closeSheet();enqueueMatches(all,how)})
 }
 if(inside?.detail===kind&&inside.ref===t.id){
  action(box,'이 화면에서 검색','search',()=>{closeSheet();$('find').click()});
  if(displayed.length)action(box,'여러 곡 선택','pick',()=>{closeSheet();$('multi').click()})
 }
}
function collectionList(items){
 const keys=playbackKeys(ids(items));
 const box=sheet('플레이리스트에 추가 · '+keys.length+'곡');
 action(box,'새 목록 만들기','add',()=>createList(null,keys));
 for(const l of lists){
  const count=appendListMembers(l.ids,keys).length-l.ids.length;
  const b=action(box,l.name+'  ·  '+(count?count+'곡 추가':'이미 담김'),'list',()=>{
   addMembers(l,keys)
  });
  b.disabled=!count
 }
}
function recordHeader(hero,ref,items){
 hero.querySelector('.detailPin').remove();
 const actions=hero.querySelector('.group'),[play,mix]=actions.children;
 if(hero.classList.contains('musician')){
  hero.classList.add('profile');
  const artist=btn(ref.artist||'아티스트 정보 없음',()=>artistInfo(ref),null,'profileName');
  artist.append(svg('right'));hero.querySelector('h2').replaceChildren(artist);
  hero.querySelector('.artistStar').remove();hero.querySelector('.artistInfo').remove();
  mix.lastChild.textContent='임의 재생';
  return
 }
 hero.querySelector('.detailMenu').remove();
 hero.querySelector('.artistLink svg')?.remove();
 const tags=hero.querySelector('.albumTags');
 const year=items.reduce((date,t)=>Math.max(date,releaseNumber(t.releaseDate)||0),0);
 const genres=[...new Set(items.map(t=>t.genre?.trim()).filter(Boolean))].slice(0,2).join(' / ');
 const meta=[genres,year?String(year).slice(0,4):''].filter(Boolean);
 const formats=[...new Set(items.map(sourceFormat))];
 // M4A and WAV are containers. Only mark known lossless sources.
 const lossless=items.length>0&&items.every(t=>isDemo(t)||formatOf(t)==='flac');
 const format=lossless?'무손실':formats.filter(f=>f!=='오디오').slice(0,3).join(' · ');
 tags.replaceChildren();
 if(meta.length)tags.append(document.createTextNode(meta.join(' · ')+(format?' ·':'')));
 if(lossless)tags.append(svg('wave'));
 if(format)tags.append(document.createTextNode(format));
 if(!tags.childNodes.length)tags.textContent='크레딧과 음질';
 tags.setAttribute('aria-label',[...meta,format,'대표 곡 크레딧과 음질'].filter(Boolean).join(', '));
 const add=iconBtn('add','앨범을 플레이리스트에 추가',()=>collectionList(orderedAlbum(detailTracks(ref,'album'),ref)));
 mix.replaceChildren(svg('shuffle','albumMix'));mix.setAttribute('aria-label','임의 재생');
 actions.replaceChildren(mix,play,add);actions.classList.add('recordActions')
}
function editionBase(title){
 // Treat only explicit edition suffixes as a match. Never change tags or merge files.
 const base=(title||'').normalize('NFKC').trim().toLowerCase();
 return base.replace(/(?:\s*(?:[([]|[-–—:])\s*(?:(?:19|20)\d\d\s+)?(?:deluxe|expanded|special|anniversary|limited|remaster(?:ed)?|bonus tracks?|디럭스|리마스터(?:링)?|스페셜|한정판|확장판)(?:\s+(?:edition|version|에디션|버전|판|(?:19|20)\d\d))?\s*[\])]?\s*)$/u,'').trim()||base
}
function relatedRecords(ref,source){
 const version=[],other=[],peers=[],albums=new Set([albumKey(ref)]),artists=new Set();
 const key=editionBase(ref.album),genre=normalizeTerm(ref.genre||'');
 for(const t of source){
  if(!inShelf(t)||t.missing||t.temporary||isDemo(t)!==isDemo(ref)||!t.artist)continue;
  if(t.artist===ref.artist){
   if(!t.album||albums.has(albumKey(t)))continue;
   albums.add(albumKey(t));
   const list=key&&editionBase(t.album)===key?version:other;
   if(list.length<6)list.push(t)
  }else if(genre&&peers.length<6&&normalizeTerm(t.genre||'')===genre&&!artists.has(artistKey(t))){
   artists.add(artistKey(t));peers.push(t)
  }
 }
 return {version,other,peers}
}
function recordFooter(root,ref,hero){
 const foot=node('footer','recordFooter');
 foot.append(hero.querySelector('small'),btn('크레딧과 음질',()=>creditsPanel(ref),'wave'));
 root.append(foot);
 const {version,other,peers}=relatedRecords(ref,tracks);
 function section(title,items,kind,open){
  if(!items.length)return;
  const heading=node('h2','relatedTitle');
  if(open){
   const link=btn(title,open);link.append(svg('right'));heading.append(link)
  }else heading.textContent=title;
  const grid=node('div','recordGrid'+(kind==='artist'?' relatedArtists':''));
  for(const t of items){
   const b=btn('',()=>openDetail(t,kind));b.append(coverPic(t),node('b','truncate',t[kind]));
   b.holdMenu=()=>collectionMenu(t,kind);grid.append(b)
  }
  root.append(heading,grid)
 }
 section('다른 버전',version,'album');
 section(ref.artist+'의 다른 앨범',other,'album',()=>openDetail(ref,'artist'));
 section('같은 장르의 아티스트',peers,'artist')
}
function queueChoices(row,t,index){
 if(t.duration)row.append(node('time','upTime',short(t.duration)));
 const more=iconBtn('dots',t.title+' 메뉴',()=>{
  trackMenu(t);
  if(index<0||t.id===id||!queue.includes(t.id))return;
  const remove=btn('대기열에서 제거',()=>{
   if(t.id!==id&&queue.includes(t.id))commitOrder(queue.filter(k=>k!==t.id));
   closeSheet()
  },'trash','action removeNext');
  $('content').querySelector('.songBadge').after(remove)
 });
 more.className='upMore';row.append(more)
}
function musicSleep(){
 const box=sheet('잠자기 타이머','musicSleep');
 const option=(label,selected,fn)=>{
  const b=action(box,label,'check',fn);b.setAttribute('aria-pressed',selected)
 };
 option('끔',!timerLeft&&!sleepAfter,()=>{
  if(sleepAfter)send('sleepAfter',{enabled:false});
  if(timerLeft)send('timer',{value:0});
  closeSheet()
 });
 if(timerLeft)box.append(node('small','timeLeft',Math.ceil(timerLeft/60000)+'분 남음'));
 for(const n of [15,30,45,60])option(n===60?'1시간 후':n+'분 후',false,()=>{
  send('timer',{value:n,fade:prefs.sleepFade??30});closeSheet();toast(n+'분 후 일시 정지')
 });
 option('현재 곡 종료 시',sleepAfter,()=>{
  if(sleepAfter)return closeSheet();
  const start=()=>{send('sleepAfter',{enabled:true});closeSheet();toast('현재 곡이 끝나면 멈춥니다.')};
  if(loopA>=0||timerLeft)confirmSheet('현재 구간 반복이나 시간 타이머를 해제하고 곡이 끝나면 멈출까요?',start);else start()
 });
 action(box,'다른 시간 및 페이드아웃','settings',sleepPanel)
}
