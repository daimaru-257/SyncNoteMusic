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
 const keys=[...new Set(ids(items))];
 const box=sheet('플레이리스트에 추가 · '+keys.length+'곡');
 action(box,'새 목록 만들기','add',()=>createList(null,keys));
 for(const l of lists){
  const present=new Set(l.ids),count=keys.reduce((n,k)=>n+Number(!present.has(k)),0);
  const b=action(box,l.name+'  ·  '+(count?count+'곡 추가':'이미 담김'),'list',()=>{
   const next=[...new Set([...l.ids,...keys])];
   if(!patchList(l,{ids:next}))return;
   closeSheet();toast(count+'곡을 담았습니다.')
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
 const year=items.reduce((date,t)=>Math.max(date,releaseNumber(t.releaseDate)||0),0);
 const meta=[...new Set(items.map(t=>t.genre).filter(Boolean))].slice(0,2).join(' / ');
 const formats=[...new Set(items.map(t=>formatOf(t).toUpperCase()).filter(Boolean))].slice(0,3);
 const tags=hero.querySelector('.albumTags');
 tags.textContent=[meta,year?String(year).slice(0,4):'',...formats].filter(Boolean).join('  ·  ')||('가사 '+items.filter(link).length+' / '+items.length+'곡');
 tags.prepend(svg('wave'));
 const add=iconBtn('add','앨범을 플레이리스트에 추가',()=>collectionList(orderedAlbum(detailTracks(ref,'album'),ref)));
 mix.replaceChildren(svg('shuffle'));mix.setAttribute('aria-label','임의 재생');
 actions.replaceChildren(mix,play,add);actions.classList.add('recordActions')
}
function recordFooter(root,ref,hero){
 const foot=node('footer','recordFooter');
 foot.append(hero.querySelector('small'),btn('크레딧과 음질',()=>creditsPanel(ref),'wave'));
 root.append(foot);
 const other=new Map(),current=albumKey(ref);
 for(const t of detailTracks(ref,'artist')){
  const key=albumKey(t);
  if(key!==current&&!other.has(key))other.set(key,t);
  if(other.size===6)break
 }
 if(!ref.artist||!other.size)return;
 const heading=node('h2'),link=btn(ref.artist+'의 다른 앨범',()=>openDetail(ref,'artist'));
 link.append(svg('right'));heading.append(link);
 const grid=node('div','recordGrid');
 for(const t of other.values()){
  const b=btn('',()=>openDetail(t,'album'));b.append(coverPic(t),node('b','truncate',t.album||'앨범 정보 없음'));
  b.holdMenu=()=>collectionMenu(t,'album');grid.append(b)
 }
 root.append(heading,grid)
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
